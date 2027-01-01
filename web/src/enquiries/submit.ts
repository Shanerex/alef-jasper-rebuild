import { sql } from "@payloadcms/db-postgres";
import type { Payload } from "payload";

/** Accepted submissions per visitor per hour (R-4). */
export const HOURLY_LIMIT = 5;
const HOUR_MS = 60 * 60 * 1000;

/** What `submitEnquiry` saves: the validated form values without the honeypot. */
export type SubmitInput = { name: string; email: string; message: string; phone?: string; company?: string; projectType?: string };

export type SubmitResult = { ok: true; id: number } | { ok: false; retryAfterSeconds: number };

/**
 * Counts and saves one enquiry so that exactly `HOURLY_LIMIT` pass per visitor per hour, even when
 * many arrive at once (R-4, R-6). The decision: a transaction takes a Postgres advisory lock on the
 * visitor's hash, counts that hash's rows from the last hour, and creates the row with the same
 * transaction, so simultaneous submissions from one visitor queue up instead of all seeing a count
 * of four. The lock is released at commit or rollback. Refused submissions save nothing and so
 * never count against the visitor. `now` is a parameter only so tests can move the clock.
 * Gotcha: each waiting request holds one pool connection until the lock is free; the wait is
 * milliseconds because the locked work is one count and one insert.
 * The row is saved here, before any email exists (invariant 4).
 */
export async function submitEnquiry(
  payload: Payload,
  input: SubmitInput,
  ipHash: string,
  now: Date = new Date(),
): Promise<SubmitResult> {
  const transactionID = await payload.db.beginTransaction();
  if (!transactionID) throw new Error("The database adapter did not start a transaction.");
  const req = { transactionID } as const;
  try {
    // Payload keeps the open transaction on the adapter by id; the typed API has no way to run raw SQL in it.
    const { sessions } = payload.db as unknown as { sessions: Record<string, { db: { execute(query: unknown): Promise<unknown> } }> };
    await sessions[transactionID].db.execute(sql`select pg_advisory_xact_lock(hashtextextended(${ipHash}, 0))`);
    const since = new Date(now.getTime() - HOUR_MS).toISOString();
    const recent = await payload.find({
      collection: "enquiries",
      where: { and: [{ ipHash: { equals: ipHash } }, { createdAt: { greater_than: since } }] },
      sort: "createdAt",
      limit: HOURLY_LIMIT,
      depth: 0,
      select: { createdAt: true },
      req,
    });
    if (recent.totalDocs >= HOURLY_LIMIT) {
      await payload.db.rollbackTransaction(transactionID);
      const oldest = new Date(recent.docs[0].createdAt).getTime();
      return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((oldest + HOUR_MS - now.getTime()) / 1000)) };
    }
    const row = await payload.create({
      collection: "enquiries",
      draft: false,
      data: {
        ...input,
        ipHash,
        status: "new",
        noticeState: "pending",
        noticeAttempts: 0,
        noticeNextAttemptAt: now.toISOString(),
        confirmationState: "pending",
        confirmationAttempts: 0,
        confirmationNextAttemptAt: now.toISOString(),
      },
      req,
    });
    await payload.db.commitTransaction(transactionID);
    return { ok: true, id: row.id };
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID).catch(() => undefined);
    throw error;
  }
}
