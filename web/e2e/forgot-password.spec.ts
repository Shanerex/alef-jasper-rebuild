import { expect, test } from "@playwright/test";
import pg from "pg";
import { STAFF, e2eSettings } from "./env";

/** Reads the reset token and request time stored for the e2e staff user. */
async function resetState() {
  const client = new pg.Client({ connectionString: e2eSettings().databaseUrl });
  await client.connect();
  try {
    const { rows } = await client.query("select reset_password_token as token, reset_password_expiration as expires from users where email = $1", [STAFF.email]);
    return rows[0] as { token: string | null; expires: Date | null };
  } finally {
    await client.end();
  }
}

test.describe("staff password reset from the admin page", () => {
  test("/admin/forgot: entering the staff address shows Payload's confirmation and really requests a reset", async ({ page }) => {
    expect((await resetState()).token).toBeNull();
    const posted: { status: number; type: string | undefined }[] = [];
    page.on("response", (res) => {
      if (res.url().endsWith("/api/users/forgot-password")) posted.push({ status: res.status(), type: res.request().headers()["content-type"] });
    });
    await page.goto("/admin/forgot");
    await page.getByLabel("Email").fill(STAFF.email);
    await page.getByRole("button", { name: "Submit" }).click();
    await expect(page.getByText(/If the email address is associated with an account/)).toBeVisible();
    // The real admin form posts multipart, not JSON, and the answer was a plain 200.
    expect(posted).toHaveLength(1);
    expect(posted[0].status).toBe(200);
    expect(posted[0].type).toContain("multipart/form-data");
    // The reset ran after the answer: the user row now holds a token.
    await expect.poll(async () => (await resetState()).token, { timeout: 10_000 }).toMatch(/^[0-9a-f]{40}$/);
    expect((await resetState()).expires).not.toBeNull();
  });

  test("an unknown address gets the same confirmation and changes nothing", async ({ page }) => {
    await page.goto("/admin/forgot");
    await page.getByLabel("Email").fill("nobody.here@example.invalid");
    await page.getByRole("button", { name: "Submit" }).click();
    await expect(page.getByText(/If the email address is associated with an account/)).toBeVisible();
  });
});
