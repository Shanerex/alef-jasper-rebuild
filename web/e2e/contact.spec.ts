import { type Page, expect, test } from "@playwright/test";
import { problemsAtAllSizes } from "./helpers/layout";

/** Fills the form with invented details. */
async function fill(page: Page) {
  await page.getByLabel("Your Name").fill("  Test Person  ");
  await page.getByLabel("Email").fill("test.person@example.invalid");
  await page.getByLabel("Phone (optional)").fill("+000 0 000 0000");
  await page.getByLabel("Company (optional)").fill("Example Co");
  await page.getByLabel("How can we help?").fill("An invented enquiry about a made-up project.");
}

/** Answers the form's post with `status` and records the request, so no real enquiry is ever sent. */
async function intercept(page: Page, status: number, delay = 0) {
  const seen: { url: string; method: string; type: string | undefined; body: any }[] = [];
  await page.route("**/legacy-api/leads", async (route) => {
    const req = route.request();
    seen.push({ url: req.url(), method: req.method(), type: req.headers()["content-type"], body: req.postDataJSON() });
    if (delay) await new Promise((r) => setTimeout(r, delay));
    await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(status === 201 ? { id: 1, status: "received" } : { error: "x" }) });
  });
  return seen;
}

test.describe("contact page (AC-19)", () => {
  test("shows the form, the phone from settings and a link to the offices", async ({ page }) => {
    await page.goto("/contact");
    await expect(page.locator("h1")).toHaveText("Contact");
    await expect(page.locator("main form")).toBeVisible();
    await expect(page.locator("main a[href='tel:+00000000001']")).toHaveText("+000 0 000 0001");
    await expect(page.locator("main a[href='/offices']")).toHaveCount(1);
    for (const label of ["Your Name", "Email", "Phone (optional)", "Company (optional)", "How can we help?"]) {
      await expect(page.getByLabel(label)).toBeVisible();
    }
    await expect(page.getByRole("button", { name: "Send Enquiry" })).toBeVisible();
  });

  test("posts the same JSON payload, trimmed, with an empty honeypot, to /legacy-api/leads", async ({ page }) => {
    const seen = await intercept(page, 201);
    await page.goto("/contact");
    await fill(page);
    await page.getByRole("button", { name: "Send Enquiry" }).click();
    await expect(page.getByText("Thank you")).toBeVisible();
    expect(seen).toHaveLength(1);
    expect(seen[0].method).toBe("POST");
    expect(new URL(seen[0].url).pathname).toBe("/legacy-api/leads");
    expect(seen[0].type).toContain("application/json");
    expect(seen[0].body).toEqual({
      name: "Test Person",
      email: "test.person@example.invalid",
      phone: "+000 0 000 0000",
      company: "Example Co",
      message: "An invented enquiry about a made-up project.",
      website: "",
    });
  });

  test("success: shows the confirmation and 'Send another enquiry' resets the form", async ({ page }) => {
    await intercept(page, 201);
    await page.goto("/contact");
    await fill(page);
    await page.getByRole("button", { name: "Send Enquiry" }).click();
    await expect(page.getByText("Enquiry received")).toBeVisible();
    await expect(page.locator("main form")).toHaveCount(0);
    await page.getByRole("button", { name: /Send another enquiry/ }).click();
    await expect(page.getByLabel("Your Name")).toHaveValue("");
    await expect(page.getByLabel("How can we help?")).toHaveValue("");
  });

  test("validation: empty required fields show messages and send nothing", async ({ page }) => {
    const seen = await intercept(page, 201);
    await page.goto("/contact");
    await page.getByRole("button", { name: "Send Enquiry" }).click();
    await expect(page.locator("form [role=alert]")).toHaveText("Please check the highlighted fields and try again.");
    await expect(page.getByText("Please enter your name.")).toBeVisible();
    await expect(page.getByText("Please enter a valid email address.")).toBeVisible();
    await expect(page.getByText("Please tell us how we can help.")).toBeVisible();
    await expect(page.getByLabel("Your Name")).toHaveAttribute("aria-invalid", "true");
    expect(await page.getByLabel("Your Name").getAttribute("aria-describedby")).toBe("cf-name-err");
    expect(seen).toHaveLength(0);
    await page.getByLabel("Email").fill("not-an-email");
    await page.getByRole("button", { name: "Send Enquiry" }).click();
    await expect(page.getByText("Please enter a valid email address.")).toBeVisible();
  });

  test("server 400 shows the validation banner", async ({ page }) => {
    await intercept(page, 400);
    await page.goto("/contact");
    await fill(page);
    await page.getByRole("button", { name: "Send Enquiry" }).click();
    await expect(page.locator("form [role=alert]")).toHaveText("Please check the highlighted fields and try again.");
  });

  test("rate limit 429 shows the wait message with the phone", async ({ page }) => {
    await intercept(page, 429);
    await page.goto("/contact");
    await fill(page);
    await page.getByRole("button", { name: "Send Enquiry" }).click();
    await expect(page.locator("form [role=alert]")).toContainText("You’ve sent a few enquiries already");
    await expect(page.locator("form [role=alert]")).toContainText("+971 4 2513840");
  });

  test("server error 500 shows the try-again message with the email fallback, and keeps what was typed", async ({ page }) => {
    await intercept(page, 500);
    await page.goto("/contact");
    await fill(page);
    await page.getByRole("button", { name: "Send Enquiry" }).click();
    await expect(page.locator("form [role=alert]")).toContainText("Something went wrong on our side");
    await expect(page.locator("form [role=alert]")).toContainText("alefllc@eim.ae");
    await expect(page.getByLabel("Your Name")).toHaveValue("  Test Person  ");
  });

  test("while sending, the fields and the button are disabled", async ({ page }) => {
    await intercept(page, 201, 1500);
    await page.goto("/contact");
    await fill(page);
    await page.getByRole("button", { name: "Send Enquiry" }).click();
    await expect(page.getByRole("button", { name: "Sending…" })).toBeDisabled();
    await expect(page.getByLabel("Your Name")).toBeDisabled();
    await expect(page.getByText("Thank you")).toBeVisible();
  });

  test("the honeypot is out of reach: off screen, aria-hidden and not in the tab order", async ({ page }) => {
    await page.goto("/contact");
    const honeypot = page.locator("#cf-website");
    expect(await honeypot.getAttribute("tabindex")).toBe("-1");
    expect(await honeypot.evaluate((el) => el.closest("[aria-hidden='true']") !== null)).toBe(true);
    expect((await honeypot.boundingBox())!.x).toBeLessThan(-1000);
    await page.getByLabel("Your Name").focus();
    const order: string[] = [];
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      order.push(await page.evaluate(() => document.activeElement?.id ?? ""));
    }
    expect(order).not.toContain("cf-website");
    expect(order.slice(0, 4)).toEqual(["cf-email", "cf-phone", "cf-company", "cf-message"]);
  });

  test("the rewrite is in place: the path is not a 404 (T-26 proves it against the real API)", async ({ request }) => {
    const res = await request.post("/legacy-api/leads", { data: {} });
    expect(res.status()).not.toBe(404);
  });

  test("fields and buttons are at least 44px tall on a phone, and the page has no layout problems at any size (AC-21)", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/contact");
    for (const el of await page.locator("main input:not([tabindex='-1']), main textarea, main button").all()) {
      expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    expect(await problemsAtAllSizes(page, "/contact")).toEqual([]);
    // With every error message showing as well.
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/contact");
    await page.getByRole("button", { name: "Send Enquiry" }).click();
    const { checkLayout } = await import("./helpers/layout");
    expect(await checkLayout(page)).toEqual([]);
  });
});
