import type { Payload, Where } from "payload";
import { LOG_ADAPTER_NAME, mailSettings } from "../email/adapter";
import { type OutgoingMail, buildConfirmation, buildNotice } from "./emails";

/** The two emails every enquiry has; each has its own state, attempts, next time and error on the row. */
export type Which = "notice" | "confirmation";
const KINDS: Which[] = ["notice", "confirmation"];

/** Gives up after this many attempts; the row then stays `failed` and visible to staff (plan: Retry). */
export const MAX_ATTEMPTS = 10;
/** A claimed email is not picked up again until its lease ends, so a crashed worker's email is retried later. */
export const LEASE_MS = 15 * 60 * 1000;
/** One send that takes longer than this counts as failed. */
export const SEND_TIMEOUT_MS = 10_000;
/** The first retry waits this long, then the wait doubles up to `MAX_BACKOFF_MS`. */
export const BASE_BACKOFF_MS = 10 * 60 * 1000;
export const MAX_BACKOFF_MS = 24 * 60 * 60 * 1000;
/** A sweep handles at most this many rows, so one call cannot run for long on a serverless host. */
export const SWEEP_LIMIT = 20;

/** Sends one message and says whether it really went out (`sent`) or was only logged (`logged`). */
export type Send = (message: OutgoingMail) => Promise<"sent" | "logged">;

/** Options shared by delivery functions; both exist so tests can fail the sender and move the clock. */
export type DeliverOptions = { send?: Send; now?: Date };

/** How long to wait after the `attempts`-th failed attempt: 10 minutes, doubling, at most 24 hours. */
export function backoffMs(attempts: number): number {
  return Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** Math.max(0, attempts - 1));
}

/**
 * The real sender: Payload's `sendEmail`, cut off after 10 seconds. It reports `logged` when the
 * active adapter is the log one (no Resend key), so staff can tell a real send from a local one.
 * Gotcha: the timeout only stops us waiting; the request may still reach Resend, which is the
 * accepted duplicate risk in the plan.
 */
export function defaultSend(payload: Payload): Send {
  return async (message) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`Sending took longer than ${SEND_TIMEOUT_MS / 1000} seconds.`)), SEND_TIMEOUT_MS);
    });
    try {
      await Promise.race([payload.sendEmail(message), timeout]);
    } finally {
      clearTimeout(timer);
    }
    return payload.email.name === LOG_ADAPTER_NAME ? "logged" : "sent";
  };
}

/** The where clause for "this email may be tried now": unfinished, under the limit, and its time has come. */
function dueWhere(which: Which, now: Date): Where {
  return {
    and: [
      { [`${which}State`]: { in: ["pending", "sending", "failed"] } },
      { [`${which}Attempts`]: { less_than: MAX_ATTEMPTS } },
      { or: [{ [`${which}NextAttemptAt`]: { exists: false } }, { [`${which}NextAttemptAt`]: { less_than_equal: now.toISOString() } }] },
    ],
  };
}

/**
 * Tries to send one email of one enquiry, at most once across all workers (R-11, R-12). Steps:
 * read the row; claim it with one atomic UPDATE that matches the id, the attempt count just read
 * and the due conditions, and sets `sending`, attempts + 1 and a 15-minute lease, so only one
 * caller can win; send; then write the result only if the attempt count is still ours, so a worker
 * whose lease expired cannot overwrite a newer one. A failure stores the error (500 characters)
 * and the next time (10 minutes, doubling). Returns what happened. Never throws for a send
 * failure, and never throws for a deleted row.
 * Gotcha: the update bypasses Payload hooks and access on purpose; it touches system fields only.
 */
export async function deliverOne(payload: Payload, id: number, which: Which, options: DeliverOptions = {}): Promise<"sent" | "logged" | "failed" | "skipped"> {
  const send = options.send ?? defaultSend(payload);
  const now = options.now ?? new Date();
  const row = await payload.findByID({ collection: "enquiries", id, depth: 0 }).catch(() => null);
  if (!row) return "skipped";
  const attempts = row[`${which}Attempts`];
  const claimed = await payload.db.updateOne({
    collection: "enquiries",
    where: { and: [{ id: { equals: id } }, { [`${which}Attempts`]: { equals: attempts } }, dueWhere(which, now)] },
    data: { [`${which}State`]: "sending", [`${which}Attempts`]: attempts + 1, [`${which}NextAttemptAt`]: new Date(now.getTime() + LEASE_MS).toISOString() },
    options: { atomic: true },
    returning: true,
  });
  if (!claimed) return "skipped";

  const settings = mailSettings();
  const message = which === "notice" ? buildNotice(row, settings) : buildConfirmation(row.email, settings);
  let outcome: "sent" | "logged" | "failed";
  let data: Record<string, unknown>;
  try {
    outcome = await send(message);
    data = { [`${which}State`]: outcome, [`${which}NextAttemptAt`]: null, [`${which}Error`]: null };
  } catch (error) {
    outcome = "failed";
    const last = attempts + 1 >= MAX_ATTEMPTS;
    data = {
      [`${which}State`]: "failed",
      [`${which}NextAttemptAt`]: last ? null : new Date(now.getTime() + backoffMs(attempts + 1)).toISOString(),
      [`${which}Error`]: (error instanceof Error ? error.message : String(error)).slice(0, 500),
    };
  }
  await payload.db.updateOne({
    collection: "enquiries",
    where: { and: [{ id: { equals: id } }, { [`${which}Attempts`]: { equals: attempts + 1 } }, { [`${which}State`]: { equals: "sending" } }] },
    data,
    options: { atomic: true },
    returning: false,
  });
  return outcome;
}

/** Tries both emails of one enquiry, notice first. Used right after a new enquiry is saved. */
export async function deliverEnquiry(payload: Payload, id: number, options: DeliverOptions = {}): Promise<void> {
  for (const which of KINDS) await deliverOne(payload, id, which, options);
}

/** Counts a sweep reports: how many emails it tried, and how many of those went out or failed. Never names a row or a person. */
export type SweepCounts = { tried: number; sent: number; failed: number };

/**
 * Sends every email that is due, at most `SWEEP_LIMIT` rows per call (R-11). It is the one retry
 * path, run by three triggers: each new enquiry, the protected URL the host's scheduler calls,
 * and `npm run email:retry`. Safe to run twice at once because `deliverOne` claims before it
 * sends. Returns counts only. `logged` counts as sent.
 */
export async function sweep(payload: Payload, options: DeliverOptions = {}): Promise<SweepCounts> {
  const now = options.now ?? new Date();
  const due = await payload.find({
    collection: "enquiries",
    where: { or: KINDS.map((which) => dueWhere(which, now)) },
    sort: "createdAt",
    limit: SWEEP_LIMIT,
    depth: 0,
  });
  const counts: SweepCounts = { tried: 0, sent: 0, failed: 0 };
  for (const row of due.docs) {
    for (const which of KINDS) {
      const result = await deliverOne(payload, row.id, which, { ...options, now });
      if (result === "skipped") continue;
      counts.tried += 1;
      if (result === "failed") counts.failed += 1;
      else counts.sent += 1;
    }
  }
  return counts;
}
