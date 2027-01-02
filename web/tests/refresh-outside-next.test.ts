import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { refreshPublicPages } from "../src/cms/refresh";
import { payloadInstance, resetData } from "./payload-helpers";

beforeAll(async () => {
  await resetData();
});
afterAll(async () => (await payloadInstance()).destroy());

describe("public page refresh outside Next", () => {
  it("lets a save succeed quietly, as in the seed and the payload command line", async () => {
    // Uses the real next/cache: outside a Next request it throws "static generation store missing".
    const payload = await payloadInstance();
    const error = vi.spyOn(payload.logger, "error").mockImplementation(() => undefined);
    const doc = await payload.create({ collection: "services", data: { title: "Saved", description: "Text" } });
    await payload.updateGlobal({ slug: "site-settings", data: { phone: "+000 0 000 0000" } });
    await payload.delete({ collection: "services", id: doc.id });
    expect(doc.title).toBe("Saved");
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it("sets no timer and logs nothing, so a script can exit at once (second refresh, AC-4)", async () => {
    const payload = await payloadInstance();
    const error = vi.spyOn(payload.logger, "error").mockImplementation(() => undefined);
    const timer = vi.spyOn(globalThis, "setTimeout");
    refreshPublicPages({ req: { payload } as never });
    expect(timer).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    timer.mockRestore();
    error.mockRestore();
  });
});
