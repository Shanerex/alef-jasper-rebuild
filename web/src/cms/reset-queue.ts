/** Options for a `ResetQueue`. */
export type ResetQueueOptions = {
  /** Most jobs that may wait; one more is turned away. */
  max: number;
  /** A job that runs longer than this is given up on so the next one can start. */
  jobTimeoutMs: number;
  /** Called when a job fails or times out and the job itself did not handle it. Must not log personal data. */
  onError: (error: unknown) => void;
};

type Item = { job: () => Promise<void>; onError?: (error: unknown) => void };

/**
 * A small in-process line for password-reset work, so anonymous requests cannot exhaust the
 * database pool (S-7). Payload's reset operation holds one pool connection while it waits for a
 * second; about 30 at once used all 10 connections and froze every query, the enquiry form
 * included. Here the request only enqueues and is answered; jobs then run one at a time, so a
 * reset never holds more than its own connection or two.
 *
 * Decisions: the line is bounded (`max`), so a flood cannot grow memory without limit: a job that
 * does not fit is refused and the caller still answers the same 200 (the person can ask again).
 * A failed or hung job is reported and skipped (the timeout frees the line; the hung work may
 * still hold its connection until the pool's own connection timeout or the database ends it).
 * One queue per process, so on a serverless host each instance has its own; the callers keep
 * the work alive with Next's `after()` through `idle()`.
 * Gotcha: a reset takes about 4 ms, so a genuine staff request behind a full line of 50 waits
 * roughly 0.2 s; if the database stalls, each job waits up to `jobTimeoutMs`.
 */
export class ResetQueue {
  private items: Item[] = [];
  private draining: Promise<void> | null = null;
  private background_ = new Set<Promise<unknown>>();

  constructor(private readonly options: ResetQueueOptions) {}

  /** How many jobs are waiting (not counting the one running). */
  get waiting(): number {
    return this.items.length;
  }

  /**
   * Adds a job and starts the line if it is idle. Returns false, doing nothing, when `max` jobs
   * are already waiting. `onError` replaces the queue's default for this job only.
   */
  enqueue(job: () => Promise<void>, onError?: (error: unknown) => void): boolean {
    if (this.items.length >= this.options.max) return false;
    this.items.push({ job, onError });
    this.draining ??= this.drain();
    return true;
  }

  /**
   * Registers work that a job started but does not wait for, such as an email send, so `idle()`
   * also waits for it. The promise must not reject; a rejection is swallowed here as a last guard.
   */
  background(work: Promise<unknown>): void {
    const tracked = work.catch(() => undefined).finally(() => this.background_.delete(tracked));
    this.background_.add(tracked);
  }

  /** Resolves when no job is waiting or running and no background work is left. Never rejects. */
  async idle(): Promise<void> {
    while (this.draining || this.background_.size) {
      await Promise.all([this.draining, ...this.background_]);
    }
  }

  /** Runs waiting jobs in order until none is left. Each job has its own timeout and its own error handling. */
  private async drain(): Promise<void> {
    try {
      for (let item = this.items.shift(); item; item = this.items.shift()) {
        const report = item.onError ?? this.options.onError;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const timeout = new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error(`A reset job ran longer than ${this.options.jobTimeoutMs} ms and was given up on.`)), this.options.jobTimeoutMs);
        });
        const running = item.job();
        running.catch(() => undefined); // a job that loses the race may fail later; that is not reported twice
        try {
          await Promise.race([running, timeout]);
        } catch (error) {
          try {
            report(error);
          } catch {
            /* reporting must never stop the line */
          }
        } finally {
          clearTimeout(timer);
        }
      }
    } finally {
      this.draining = null;
    }
  }
}

/** The line every reset request in this process joins: 50 waiting at most, 10 seconds for one job. */
export const resetQueue = new ResetQueue({
  max: 50,
  jobTimeoutMs: 10_000,
  onError: () => console.error("A password reset job failed or timed out."),
});
