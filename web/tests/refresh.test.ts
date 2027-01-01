import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createSampleContent, globalSlugs, payloadInstance, resetData } from "./payload-helpers";

const revalidatePath = vi.fn();
vi.mock("next/cache.js", () => ({ revalidatePath: (...args: unknown[]) => revalidatePath(...args) }));

const contentCollections = ["register-entries", "projects", "team", "offices", "services", "media"] as const;
let ids: Record<string, number> = {};

beforeAll(async () => {
  await resetData();
  ids = await createSampleContent();
});
beforeEach(() => revalidatePath.mockReset());
afterAll(async () => (await payloadInstance()).destroy());

describe("public page refresh", () => {
  it("refreshes every page after a change to each content collection", async () => {
    const payload = await payloadInstance();
    const data: Record<string, object> = {
      "register-entries": { name: "Renamed entry" },
      projects: { name: "Renamed project" },
      team: { name: "Renamed person" },
      offices: { name: "Renamed office" },
      services: { title: "Renamed service" },
      media: { alt: "Renamed photo" },
    };
    for (const collection of contentCollections) {
      revalidatePath.mockClear();
      await payload.update({ collection, id: ids[collection], data: data[collection] as never });
      expect(revalidatePath, collection).toHaveBeenCalledWith("/", "layout");
    }
  });

  it("refreshes every page after a change to each global", async () => {
    const payload = await payloadInstance();
    const data: Record<string, object> = {
      homepage: { heroHeading: "H", heroText: "T" },
      company: { history: "A made-up history." },
      clients: { names: [{ name: "Example Client" }] },
      "site-settings": { phone: "+000 0 000 0000" },
    };
    for (const slug of globalSlugs) {
      revalidatePath.mockClear();
      await payload.updateGlobal({ slug, data: data[slug] as never });
      expect(revalidatePath, slug).toHaveBeenCalledWith("/", "layout");
    }
  });

  it("refreshes every page after a delete in each content collection", async () => {
    const payload = await payloadInstance();
    // Order matters: a photo or office cannot go while a project or member still uses it.
    for (const collection of ["projects", "team", "register-entries", "offices", "services", "media"] as const) {
      revalidatePath.mockClear();
      await payload.delete({ collection, id: ids[collection] });
      expect(revalidatePath, collection).toHaveBeenCalledWith("/", "layout");
    }
  });

  it("does not refresh for a change to users", async () => {
    const payload = await payloadInstance();
    const user = await payload.create({ collection: "users", data: { email: "other@example.invalid", password: "test-password-123" } });
    await payload.update({ collection: "users", id: user.id, data: { email: "other2@example.invalid" } });
    await payload.delete({ collection: "users", id: user.id });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("keeps the save and logs the problem when the refresh fails for another reason", async () => {
    const payload = await payloadInstance();
    const error = vi.spyOn(payload.logger, "error").mockImplementation(() => undefined);
    revalidatePath.mockImplementation(() => {
      throw new Error("cache is down");
    });
    const doc = await payload.create({ collection: "services", data: { title: "Still saved", description: "Text" } });
    expect(doc.title).toBe("Still saved");
    expect(error).toHaveBeenCalled();
    error.mockRestore();
    revalidatePath.mockReset();
    await payload.delete({ collection: "services", id: doc.id });
  });
});
