import { expect, test } from "@playwright/test";

test.describe("e2e setup", () => {
  test("serves the seeded invented dataset, with photo sizes", async ({ request }) => {
    const res = await request.get("/api/media?limit=50");
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.totalDocs).toBe(14);
    for (const doc of body.docs) expect(doc.sizes.card.filename, doc.alt).toBeTruthy();
  });

  test("keeps staff-only data closed to visitors", async ({ request }) => {
    expect([401, 403]).toContain((await request.get("/api/register-entries")).status());
    expect([401, 403]).toContain((await request.get("/api/users")).status());
  });
});
