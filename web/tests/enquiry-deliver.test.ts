import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { BASE_BACKOFF_MS, LEASE_MS, MAX_ATTEMPTS, SWEEP_LIMIT, backoffMs, deliverEnquiry, deliverOne, sweep } from "@/enquiries/deliver";
import { createEnquiryRow, payloadInstance, resetData } from "./payload-helpers";

const MIN = 60 * 1000;
const fail = vi.fn(async () => {
  throw new Error("Resend is down");
});
const ok = () => vi.fn(async () => "sent" as const);

/** Reads the row as stored. */
async function row(id: number): Promise<any> {
  return (await payloadInstance()).findByID({ collection: "enquiries", id, depth: 0 });
}

beforeEach(async () => {
  await resetData();
  fail.mockClear();
});
afterAll(async () => (await payloadInstance()).destroy());

describe("delivery (AC-6, AC-7)", () => {
  it("a failing sender marks both emails failed, with the error, one attempt and a retry time", async () => {
    const { id } = await createEnquiryRow();
    const now = new Date();
    await deliverEnquiry(await payloadInstance(), id, { send: fail, now });
    const r = await row(id);
    expect(r).toMatchObject({ noticeState: "failed", confirmationState: "failed", noticeAttempts: 1, confirmationAttempts: 1, noticeError: "Resend is down" });
    expect(new Date(r.noticeNextAttemptAt).getTime()).toBe(now.getTime() + BASE_BACKOFF_MS);
  });

  it("stores at most 500 characters of the error", async () => {
    const { id } = await createEnquiryRow();
    const long = vi.fn(async () => {
      throw new Error("x".repeat(900));
    });
    await deliverOne(await payloadInstance(), id, "notice", { send: long });
    expect((await row(id)).noticeError).toHaveLength(500);
  });

  it("a later success marks the email sent and clears the error and the time", async () => {
    const payload = await payloadInstance();
    const { id } = await createEnquiryRow();
    const now = new Date();
    await deliverEnquiry(payload, id, { send: fail, now });
    const send = ok();
    await sweep(payload, { send, now: new Date(now.getTime() + BASE_BACKOFF_MS + MIN) });
    const r = await row(id);
    expect(r).toMatchObject({ noticeState: "sent", confirmationState: "sent", noticeError: null, noticeAttempts: 2 });
    expect(r.noticeNextAttemptAt).toBeNull();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("waits for the retry time: a sweep before it sends nothing", async () => {
    const payload = await payloadInstance();
    const { id } = await createEnquiryRow();
    const now = new Date();
    await deliverEnquiry(payload, id, { send: fail, now });
    const send = ok();
    const counts = await sweep(payload, { send, now: new Date(now.getTime() + 5 * MIN) });
    expect(send).not.toHaveBeenCalled();
    expect(counts).toEqual({ tried: 0, sent: 0, failed: 0 });
  });

  it("the wait doubles from 10 minutes up to 24 hours", () => {
    expect([1, 2, 3, 4].map(backoffMs)).toEqual([10, 20, 40, 80].map((m) => m * MIN));
    expect(backoffMs(9)).toBe(24 * 60 * MIN);
    expect(backoffMs(40)).toBe(24 * 60 * MIN);
  });

  it("two sweeps at once send each email once", async () => {
    const payload = await payloadInstance();
    await createEnquiryRow();
    const send = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 100));
      return "sent" as const;
    });
    const [a, b] = await Promise.all([sweep(payload, { send }), sweep(payload, { send })]);
    expect(send).toHaveBeenCalledTimes(2); // one notice, one confirmation
    expect(a.tried + b.tried).toBe(2);
  });

  it("an email whose lease has not ended is left alone; one whose lease expired is retried", async () => {
    const payload = await payloadInstance();
    const { id } = await createEnquiryRow();
    const now = new Date();
    // A worker claims the notice and dies without writing a result.
    const dead = vi.fn(() => new Promise<never>(() => undefined));
    void deliverOne(payload, id, "notice", { send: dead, now });
    await vi.waitFor(async () => expect((await row(id)).noticeState).toBe("sending"));
    const send = ok();
    await sweep(payload, { send, now: new Date(now.getTime() + LEASE_MS - MIN) });
    expect((await row(id)).noticeState).toBe("sending");
    await sweep(payload, { send, now: new Date(now.getTime() + LEASE_MS + MIN) });
    expect((await row(id)).noticeState).toBe("sent");
    expect((await row(id)).noticeAttempts).toBe(2);
  });

  it("a worker that lost its lease cannot overwrite the newer result", async () => {
    const payload = await payloadInstance();
    const { id } = await createEnquiryRow();
    const now = new Date();
    let release: () => void = () => undefined;
    const slow = vi.fn(() => new Promise<never>((_, reject) => (release = () => reject(new Error("late failure")))));
    const first = deliverOne(payload, id, "notice", { send: slow, now });
    await vi.waitFor(async () => expect((await row(id)).noticeState).toBe("sending"));
    await deliverOne(payload, id, "notice", { send: ok(), now: new Date(now.getTime() + LEASE_MS + MIN) });
    expect((await row(id)).noticeState).toBe("sent");
    release();
    await first;
    expect(await row(id)).toMatchObject({ noticeState: "sent", noticeError: null });
  });

  it("stops after 10 attempts: the row stays failed and is never sent again", async () => {
    const payload = await payloadInstance();
    const { id } = await createEnquiryRow({ noticeAttempts: MAX_ATTEMPTS - 1, noticeState: "failed", noticeNextAttemptAt: new Date(0).toISOString() });
    await deliverOne(payload, id, "notice", { send: fail });
    const r = await row(id);
    expect(r).toMatchObject({ noticeState: "failed", noticeAttempts: MAX_ATTEMPTS });
    expect(r.noticeNextAttemptAt).toBeNull();
    const send = ok();
    await deliverOne(payload, id, "notice", { send, now: new Date(Date.now() + 100 * 24 * 60 * MIN) });
    expect(send).not.toHaveBeenCalled();
  });

  it("without a Resend key the default sender records logged, not sent", async () => {
    const payload = await payloadInstance();
    const { id } = await createEnquiryRow();
    const counts = await sweep(payload);
    expect(counts).toEqual({ tried: 2, sent: 2, failed: 0 });
    expect(await row(id)).toMatchObject({ noticeState: "logged", confirmationState: "logged" });
  });

  it("a sweep handles at most 20 rows and returns counts only", async () => {
    const payload = await payloadInstance();
    for (let i = 0; i < SWEEP_LIMIT + 2; i++) await createEnquiryRow();
    const counts = await sweep(payload, { send: ok() });
    expect(Object.keys(counts).sort()).toEqual(["failed", "sent", "tried"]);
    expect(counts.tried).toBe(SWEEP_LIMIT * 2);
  });

  it("sends the notice to ENQUIRY_TO and the confirmation to the visitor", async () => {
    const payload = await payloadInstance();
    const { id } = await createEnquiryRow({ email: "visitor@example.invalid" });
    const send = ok();
    await deliverEnquiry(payload, id, { send });
    const calls = send.mock.calls as unknown as [{ to: string; subject: string }][];
    expect(calls[0][0].to).toMatch(/\.invalid$/);
    expect(calls[0][0].to).not.toBe("visitor@example.invalid");
    expect(calls[1][0].to).toBe("visitor@example.invalid");
  });

  it("a deleted row is skipped without an error", async () => {
    const payload = await payloadInstance();
    const { id } = await createEnquiryRow();
    await payload.delete({ collection: "enquiries", id });
    await expect(deliverOne(payload, id, "notice", { send: ok() })).resolves.toBe("skipped");
  });
});
