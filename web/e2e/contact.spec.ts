import { type Page, expect, test } from "@playwright/test";
import pg from "pg";
import { e2eSettings } from "./env";
import { problemsAtAllSizes } from "./helpers/layout";

/** Runs one query against the throwaway e2e database, for checking what the form really saved. */
async function query<T extends pg.QueryResultRow>(sql: string): Promise<T[]> {
  const client = new pg.Client({ connectionString: e2eSettings().databaseUrl });
  await client.connect();
  try {
    return (await client.query<T>(sql)).rows;
  } finally {
    await client.end();
  }
}

const enquiryCount = async () => Number((await query<{ n: string }>("select count(*) as n from enquiries"))[0].n);

/** Fills the form with invented details. */
async function fill(page: Page, overrides: Partial<Record<"name" | "email" | "message", string>> = {}) {
  await page.getByLabel("Your Name").fill(overrides.name ?? "  Test Person  ");
  await page.getByLabel("Email").fill(overrides.email ?? "test.person@example.invalid");
  await page.getByLabel("Phone (optional)").fill("+000 0 000 0000");
  await page.getByLabel("Company (optional)").fill("Example Co");
  await page.getByLabel("Project type (optional)").fill("Invented rebar drawings");
  await page.getByLabel("How can we help?").fill(overrides.message ?? "An invented enquiry about a made-up project.");
}

/** Answers the form's post with `status` and `body`, and records the request, so the save path is not used. */
async function intercept(page: Page, status: number, body: unknown = {}, delay = 0) {
  const seen: { url: string; method: string; type: string | undefined; body: any }[] = [];
  await page.route("**/contact/submit", async (route) => {
    const req = route.request();
    seen.push({ url: req.url(), method: req.method(), type: req.headers()["content-type"], body: req.postDataJSON() });
    if (delay) await new Promise((r) => setTimeout(r, delay));
    await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  });
  return seen;
}

const send = (page: Page) => page.getByRole("button", { name: "Send request" }).click();

test.describe("contact page", () => {
  test("shows the form, the phone from settings and a link to the offices", async ({ page }) => {
    await page.goto("/contact");
    await expect(page.locator("h1")).toHaveText("Contact");
    await expect(page.locator("main form")).toBeVisible();
    await expect(page.locator("main a[href='tel:+00000000001']")).toHaveText("+000 0 000 0001");
    await expect(page.locator("main a[href='/offices']")).toHaveCount(1);
    for (const label of ["Your Name", "Email", "Phone (optional)", "Company (optional)", "Project type (optional)", "How can we help?"]) {
      await expect(page.getByLabel(label)).toBeVisible();
    }
    await expect(page.getByRole("button", { name: "Send request" })).toBeVisible();
  });

  test("posts trimmed JSON with an empty honeypot to /contact/submit, and shows the thank-you panel", async ({ page }) => {
    const seen = await intercept(page, 201, { status: "received" });
    await page.goto("/contact");
    await fill(page);
    await send(page);
    await expect(page.getByText("Thank you")).toBeVisible();
    expect(seen).toHaveLength(1);
    expect(seen[0].method).toBe("POST");
    expect(new URL(seen[0].url).pathname).toBe("/contact/submit");
    expect(seen[0].type).toContain("application/json");
    expect(seen[0].body).toEqual({
      name: "Test Person",
      email: "test.person@example.invalid",
      phone: "+000 0 000 0000",
      company: "Example Co",
      projectType: "Invented rebar drawings",
      message: "An invented enquiry about a made-up project.",
      website: "",
    });
    await page.getByRole("button", { name: /Send another enquiry/ }).click();
    await expect(page.getByLabel("Your Name")).toHaveValue("");
    await expect(page.getByLabel("How can we help?")).toHaveValue("");
  });

  test("validation: empty required fields show messages and send nothing", async ({ page }) => {
    const seen = await intercept(page, 201);
    await page.goto("/contact");
    await send(page);
    await expect(page.locator("form [role=alert]")).toHaveText("Please check the highlighted fields and try again.");
    await expect(page.getByText("Please enter your name.")).toBeVisible();
    await expect(page.getByText("Please enter a valid email address.")).toBeVisible();
    await expect(page.getByText("Please tell us how we can help.")).toBeVisible();
    await expect(page.getByLabel("Your Name")).toHaveAttribute("aria-invalid", "true");
    expect(await page.getByLabel("Your Name").getAttribute("aria-describedby")).toBe("qf-name-err");
    expect(seen).toHaveLength(0);
  });

  test("server 400 shows the banner and the server's message next to the field", async ({ page }) => {
    await intercept(page, 400, { status: "invalid", errors: { projectType: "Please remove unusual characters." } });
    await page.goto("/contact");
    await fill(page);
    await send(page);
    await expect(page.locator("form [role=alert]")).toHaveText("Please check the highlighted fields and try again.");
    await expect(page.getByText("Please remove unusual characters.")).toBeVisible();
    await expect(page.getByLabel("Project type (optional)")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel("Your Name")).toHaveValue("  Test Person  ");
  });

  test("a real server rejection: an address the browser accepts but the server does not saves nothing", async ({ page }) => {
    const before = await enquiryCount();
    await page.goto("/contact");
    await fill(page, { email: "a@b.c" });
    await send(page);
    await expect(page.locator("form [role=alert]")).toHaveText("Please check the highlighted fields and try again.");
    await expect(page.getByText("Please enter a valid email address.")).toBeVisible();
    expect(await enquiryCount()).toBe(before);
  });

  test("rate limit 429 shows the wait message with the phone", async ({ page }) => {
    await intercept(page, 429, { status: "rate_limited" });
    await page.goto("/contact");
    await fill(page);
    await send(page);
    await expect(page.locator("form [role=alert]")).toContainText("You have sent a few enquiries already");
    await expect(page.locator("form [role=alert]")).toContainText("+971 4 2513840");
  });

  test("server error 500 shows the try-again message with the email fallback, and keeps what was typed", async ({ page }) => {
    await intercept(page, 500, { status: "error" });
    await page.goto("/contact");
    await fill(page);
    await send(page);
    await expect(page.locator("form [role=alert]")).toContainText("Something went wrong on our side");
    await expect(page.locator("form [role=alert]")).toContainText("alefllc@eim.ae");
    await expect(page.getByLabel("Your Name")).toHaveValue("  Test Person  ");
  });

  test("while sending, the fields and the button are disabled", async ({ page }) => {
    await intercept(page, 201, { status: "received" }, 1500);
    await page.goto("/contact");
    await fill(page);
    await send(page);
    await expect(page.getByRole("button", { name: "Sending…" })).toBeDisabled();
    await expect(page.getByLabel("Your Name")).toBeDisabled();
    await expect(page.getByText("Thank you")).toBeVisible();
  });

  test("the honeypot is out of reach: off screen, aria-hidden and not in the tab order", async ({ page }) => {
    await page.goto("/contact");
    const honeypot = page.locator("#qf-website");
    expect(await honeypot.getAttribute("tabindex")).toBe("-1");
    expect(await honeypot.evaluate((el) => el.closest("[aria-hidden='true']") !== null)).toBe(true);
    expect((await honeypot.boundingBox())!.x).toBeLessThan(-1000);
    await page.getByLabel("Your Name").focus();
    const order: string[] = [];
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      order.push(await page.evaluate(() => document.activeElement?.id ?? ""));
    }
    expect(order).not.toContain("qf-website");
    expect(order.slice(0, 5)).toEqual(["qf-email", "qf-phone", "qf-company", "qf-projectType", "qf-message"]);
  });

  test("a filled honeypot looks like success to the sender and saves nothing (AC-3)", async ({ page }) => {
    const before = await enquiryCount();
    await page.goto("/contact");
    await fill(page);
    await page.locator("#qf-website").evaluate((el: HTMLInputElement) => (el.value = "http://spam.invalid"));
    await send(page);
    await expect(page.getByText("Thank you")).toBeVisible();
    expect(await enquiryCount()).toBe(before);
  });

  test("fields and buttons are at least 44px tall on a phone, and the page has no layout problems at any size", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/contact");
    for (const el of await page.locator("main input:not([tabindex='-1']), main textarea, main button").all()) {
      expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    expect(await problemsAtAllSizes(page, "/contact")).toEqual([]);
    // With every error message showing as well.
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/contact");
    await send(page);
    const { checkLayout } = await import("./helpers/layout");
    expect(await checkLayout(page)).toEqual([]);
  });
});

test.describe("the real save path (AC-1, AC-4, AC-6, AC-7)", () => {
  test.describe.configure({ mode: "serial" });

  test("a real submission is saved, and the emails are logged after the response", async ({ page }) => {
    const before = await enquiryCount();
    await page.goto("/contact");
    await fill(page, { name: "E2E Person", message: "An invented end-to-end enquiry." });
    await send(page);
    await expect(page.getByText("Thank you")).toBeVisible();
    expect(await enquiryCount()).toBe(before + 1);
    await expect
      .poll(async () => (await query<{ s: string }>("select notice_state || '/' || confirmation_state as s from enquiries where name = 'E2E Person'"))[0]?.s)
      .toBe("logged/logged");
    const [row] = await query<{ project_type: string; ip_hash: string }>("select project_type, ip_hash from enquiries where name = 'E2E Person'");
    expect(row.project_type).toBe("Invented rebar drawings");
    expect(row.ip_hash).toMatch(/^[0-9a-f]{64}$/);
  });

  test("the 6th real submission in an hour is refused with Retry-After, the form shows the wait message", async ({ page, request }) => {
    const body = { name: "Limit Person", email: "limit@example.invalid", message: "An invented enquiry." };
    const used = Number((await query<{ n: string }>("select count(*) as n from enquiries where ip_hash is not null"))[0].n);
    for (let i = used; i < 5; i++) expect((await request.post("/contact/submit", { data: body })).status()).toBe(201);
    const refused = await request.post("/contact/submit", { data: body });
    expect(refused.status()).toBe(429);
    expect(Number(refused.headers()["retry-after"])).toBeGreaterThan(0);
    await page.goto("/contact");
    await fill(page);
    await send(page);
    await expect(page.locator("form [role=alert]")).toContainText("You have sent a few enquiries already");
  });

  test("the retry URL refuses a missing or wrong secret, and with the right one returns counts only", async ({ request }) => {
    expect((await request.get("/api/enquiry-emails/retry")).status()).toBe(401);
    expect((await request.get("/api/enquiry-emails/retry", { headers: { authorization: "Bearer wrong" } })).status()).toBe(401);
    const ok = await request.get("/api/enquiry-emails/retry", { headers: { authorization: "Bearer e2e-cron-secret" } });
    expect(ok.status()).toBe(200);
    expect(Object.keys(await ok.json()).sort()).toEqual(["failed", "sent", "tried"]);
  });

  test("the enquiries are not readable without logging in (AC-8)", async ({ request }) => {
    expect([401, 403]).toContain((await request.get("/api/enquiries")).status());
  });
});

test.describe("the old leads path (AC-14)", () => {
  test("GET and POST on /legacy-api/leads are both 404", async ({ request }) => {
    expect((await request.get("/legacy-api/leads")).status()).toBe(404);
    expect((await request.post("/legacy-api/leads", { data: {} })).status()).toBe(404);
  });
});
