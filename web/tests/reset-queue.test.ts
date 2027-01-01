import { describe, expect, it, vi } from "vitest";
import { ResetQueue } from "@/cms/reset-queue";

/** A promise a test settles by hand. */
function gate() {
  let open: () => void = () => undefined;
  const wait = new Promise<void>((resolve) => (open = resolve));
  return { wait, open };
}

describe("the reset queue (S-7)", () => {
  it("runs jobs one at a time, in order", async () => {
    const queue = new ResetQueue({ max: 10, jobTimeoutMs: 1000, onError: vi.fn() });
    const log: string[] = [];
    let running = 0;
    let most = 0;
    for (const name of ["a", "b", "c"]) {
      queue.enqueue(async () => {
        running++;
        most = Math.max(most, running);
        await new Promise((r) => setTimeout(r, 10));
        log.push(name);
        running--;
      });
    }
    await queue.idle();
    expect(log).toEqual(["a", "b", "c"]);
    expect(most).toBe(1);
  });

  it("refuses a job that does not fit, and says so, without growing", async () => {
    const queue = new ResetQueue({ max: 3, jobTimeoutMs: 1000, onError: vi.fn() });
    const hold = gate();
    const accepted = [1, 2, 3, 4, 5, 6].map(() => queue.enqueue(() => hold.wait));
    // One job is already running, so the queue holds 3 waiting ones and turns the rest away.
    expect(accepted.filter(Boolean).length).toBeLessThanOrEqual(4);
    expect(accepted.filter((ok) => !ok).length).toBeGreaterThanOrEqual(2);
    expect(queue.waiting).toBeLessThanOrEqual(3);
    hold.open();
    await queue.idle();
    expect(queue.waiting).toBe(0);
  });

  it("a failed job is reported and the next one still runs", async () => {
    const onError = vi.fn();
    const queue = new ResetQueue({ max: 5, jobTimeoutMs: 1000, onError });
    const next = vi.fn(async () => undefined);
    queue.enqueue(async () => {
      throw new Error("boom");
    });
    queue.enqueue(next);
    await queue.idle();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("a hung job times out and does not block the ones after it", async () => {
    const onError = vi.fn();
    const queue = new ResetQueue({ max: 5, jobTimeoutMs: 50, onError });
    const next = vi.fn(async () => undefined);
    queue.enqueue(() => new Promise<void>(() => undefined));
    queue.enqueue(next);
    await queue.idle();
    expect(next).toHaveBeenCalledTimes(1);
    expect(String(onError.mock.calls[0][0])).toMatch(/longer than/);
  });

  it("idle waits for background work that a job started, such as a send", async () => {
    const queue = new ResetQueue({ max: 5, jobTimeoutMs: 1000, onError: vi.fn() });
    const send = gate();
    let sent = false;
    queue.enqueue(async () => {
      queue.background(send.wait.then(() => void (sent = true)));
    });
    const idle = queue.idle();
    await new Promise((r) => setTimeout(r, 30));
    expect(sent).toBe(false);
    send.open();
    await idle;
    expect(sent).toBe(true);
  });
});
