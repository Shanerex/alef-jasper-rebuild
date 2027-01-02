import type { PayloadRequest } from "payload";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SECOND_REFRESH_DELAY_MS, refreshCollectionHooks, refreshGlobalHooks, refreshPublicPages } from "../src/cms/refresh";

const revalidatePath = vi.fn();
const after = vi.fn();
vi.mock("next/cache.js", () => ({ revalidatePath: (...args: unknown[]) => revalidatePath(...args) }));
vi.mock("next/server.js", () => ({ after: (task: () => Promise<void>) => after(task) }));

const logged: unknown[][] = [];
const req = { payload: { logger: { error: (...args: unknown[]) => logged.push(args) } } } as unknown as PayloadRequest;

/** Runs every task handed to `after` so far, as Next does once the response is sent, and waits for all of them. */
async function runAfterTasks(): Promise<void> {
  const tasks = after.mock.calls.map(([task]) => task as () => Promise<void>);
  after.mockClear();
  await Promise.all(tasks.map((task) => task()));
}

beforeEach(() => {
  revalidatePath.mockReset();
  after.mockReset();
  logged.length = 0;
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("the second refresh a few seconds after a save (ALEF-019 AC-4)", () => {
  it("refreshes at once, and again only after the delay, without holding up the save", async () => {
    refreshPublicPages({ req });
    expect(revalidatePath).toHaveBeenCalledTimes(1);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
    expect(after).toHaveBeenCalledTimes(1);

    const done = runAfterTasks();
    await vi.advanceTimersByTimeAsync(SECOND_REFRESH_DELAY_MS - 1);
    expect(revalidatePath).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await done;
    expect(revalidatePath).toHaveBeenCalledTimes(2);
    expect(revalidatePath).toHaveBeenLastCalledWith("/", "layout");
  });

  it("waits a few seconds, long enough for a page build that was already running", () => {
    expect(SECOND_REFRESH_DELAY_MS).toBeGreaterThanOrEqual(3000);
    expect(SECOND_REFRESH_DELAY_MS).toBeLessThanOrEqual(10_000);
  });

  it("runs from the collection and global hooks, for a change and for a delete", async () => {
    const doc = { id: 1 };
    const hooks = [refreshCollectionHooks.afterChange![0], refreshCollectionHooks.afterDelete![0], refreshGlobalHooks.afterChange![0]];
    for (const hook of hooks) {
      revalidatePath.mockClear();
      after.mockClear();
      const result = await (hook as (args: unknown) => unknown)({ doc, req });
      expect(result, "the saved document is returned unchanged").toBe(doc);
      expect(revalidatePath).toHaveBeenCalledTimes(1);
      expect(after).toHaveBeenCalledTimes(1);
    }
  });

  it("logs a failed second refresh and does not throw", async () => {
    refreshPublicPages({ req });
    revalidatePath.mockImplementation(() => {
      throw new Error("cache is down");
    });
    const done = runAfterTasks();
    await vi.advanceTimersByTimeAsync(SECOND_REFRESH_DELAY_MS);
    await expect(done).resolves.toBeUndefined();
    expect(logged).toHaveLength(1);
  });

  it("is safe when several saves come close together: each gets its own second refresh", async () => {
    refreshPublicPages({ req });
    refreshPublicPages({ req });
    refreshPublicPages({ req });
    expect(revalidatePath).toHaveBeenCalledTimes(3);
    expect(after).toHaveBeenCalledTimes(3);
    const done = runAfterTasks();
    await vi.advanceTimersByTimeAsync(SECOND_REFRESH_DELAY_MS);
    await done;
    expect(revalidatePath).toHaveBeenCalledTimes(6);
    expect(logged).toEqual([]);
  });

  it("outside a Next request it does nothing extra: no scheduled task, no timer, no log", () => {
    revalidatePath.mockImplementation(() => {
      throw new Error("Invariant: static generation store missing in revalidatePath(\"/\")");
    });
    const timer = vi.spyOn(globalThis, "setTimeout");
    refreshPublicPages({ req });
    expect(after).not.toHaveBeenCalled();
    expect(timer).not.toHaveBeenCalled();
    expect(logged).toEqual([]);
    timer.mockRestore();
  });

  it("stays silent when `after` itself reports that there is no request, and sets no timer", () => {
    after.mockImplementation(() => {
      throw new Error("`after` was called outside a request scope. Read more: https://nextjs.org/docs/messages/next-dynamic-api-wrong-context");
    });
    const timer = vi.spyOn(globalThis, "setTimeout");
    expect(() => refreshPublicPages({ req })).not.toThrow();
    expect(timer).not.toHaveBeenCalled();
    expect(logged).toEqual([]);
    timer.mockRestore();
  });

  it("logs, and still does not fail the save, when `after` cannot be used for another reason", () => {
    after.mockImplementation(() => {
      throw new Error("`after()` will not work correctly, because `waitUntil` is not available in the current environment.");
    });
    expect(() => refreshPublicPages({ req })).not.toThrow();
    expect(logged).toHaveLength(1);
  });

  it("still schedules the second refresh when the first one failed for another reason", () => {
    revalidatePath.mockImplementation(() => {
      throw new Error("cache is down");
    });
    refreshPublicPages({ req });
    expect(logged).toHaveLength(1);
    expect(after).toHaveBeenCalledTimes(1);
  });
});
