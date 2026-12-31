import { randomBytes } from "node:crypto";
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { type Payload, getPayload } from "payload";
import { type ExpectedCounts, checkContent } from "./check";
import { type Content, readContent } from "./content-schema";

export type SeedResult = {
  /** `created` when the staff user was made now, `exists` when one was already there. */
  user: "created" | "exists";
  content: "loaded" | "skipped-has-content" | "no-content-dir";
  counts: Record<string, number>;
  /** Media rows with no credit, as `key (page N)`. */
  noCredit: string[];
};

export type SeedOptions = {
  /** Folder holding the content JSON files and `media/`. */
  contentDir: string;
  /** Where `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` are read from. */
  env: Record<string, string | undefined>;
  /** Row counts the content must have; defaults to the real book's counts. */
  expected?: ExpectedCounts;
};

const CONTENT_COLLECTIONS = ["register-entries", "projects", "team", "offices", "services", "media"] as const;
const GLOBALS = ["homepage", "company", "clients", "site-settings"] as const;

const MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
};

/**
 * Creates the first staff user from `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`,
 * but only when no user exists.
 *
 * Decisions: an existing user is never touched, so re-running the seed cannot
 * reset a password or lock someone out; the env vars are required only when a
 * user has to be created, and the error names the missing one so nothing is
 * half-created. The password is never logged.
 */
async function ensureStaffUser(payload: Payload, env: SeedOptions["env"]): Promise<"created" | "exists"> {
  if ((await payload.count({ collection: "users" })).totalDocs > 0) return "exists";
  const email = env.SEED_ADMIN_EMAIL;
  const password = env.SEED_ADMIN_PASSWORD;
  if (!email) throw new Error("SEED_ADMIN_EMAIL is not set. See .env.example.");
  if (!password) throw new Error("SEED_ADMIN_PASSWORD is not set. See .env.example.");
  await payload.create({ collection: "users", data: { email, password } });
  return "created";
}

/**
 * Tells whether staff (or an earlier seed) already put content in the CMS:
 * any row in a content collection, or any saved global.
 *
 * Gotcha: `findGlobal` on a global that was never saved returns an empty
 * object with no `id`, so a saved global is recognised by having an `id`.
 */
async function hasContent(payload: Payload): Promise<boolean> {
  for (const collection of CONTENT_COLLECTIONS) {
    if ((await payload.count({ collection })).totalDocs > 0) return true;
  }
  for (const slug of GLOBALS) {
    const doc = await payload.findGlobal({ slug });
    if ((doc as { id?: unknown }).id) return true;
  }
  return false;
}

/**
 * Writes all the content in one database transaction, then commits.
 *
 * Why one transaction: a half-loaded site must never exist, and the "content
 * already exists" rule would then block a retry. Why the run id: uploaded
 * files live on disk, outside the transaction, so each file name carries a
 * random run id and a failed run deletes exactly the files with that id
 * (never a file that was already there). A killed process can still leave
 * unused files behind; they are harmless.
 */
async function loadContent(payload: Payload, content: Content, contentDir: string): Promise<Record<string, number>> {
  const runId = randomBytes(6).toString("hex");
  const mediaDir = payload.collections.media.config.upload.staticDir as string;
  const transactionID = await payload.db.beginTransaction();
  if (!transactionID) throw new Error("The database adapter did not start a transaction.");
  const req = { transactionID };

  try {
    const mediaIds = new Map<string, number>();
    for (const m of content.media) {
      const data = readFileSync(path.join(contentDir, "media", m.file));
      const doc = await payload.create({
        collection: "media",
        data: { alt: m.alt, credit: m.credit ?? undefined, isRendering: m.isRendering },
        file: {
          data,
          mimetype: MIME[path.extname(m.file).toLowerCase()] ?? "application/octet-stream",
          name: `${runId}-${m.file}`,
          size: data.length,
        },
        req,
      });
      mediaIds.set(m.key, doc.id);
    }

    const entryIds = new Map<number, number>();
    for (const r of content.register) {
      const doc = await payload.create({
        collection: "register-entries",
        data: { number: r.number, name: r.name, owner: r.owner ?? undefined, contractor: r.contractor ?? undefined },
        req,
      });
      entryIds.set(r.number, doc.id);
    }

    const officeIds = new Map<string, number>();
    for (const o of content.offices) {
      const doc = await payload.create({
        collection: "offices",
        data: {
          name: o.name,
          company: o.company,
          role: o.role,
          address: o.address,
          phones: o.phones.map((phone) => ({ phone })),
          email: o.email ?? undefined,
          contact: o.contact ?? undefined,
          mapUrl: o.mapUrl,
          order: o.order,
        },
        req,
      });
      officeIds.set(o.name, doc.id);
    }

    for (const s of content.services) {
      await payload.create({ collection: "services", data: { title: s.title, description: s.description, order: s.order }, req });
    }

    for (const t of content.team) {
      await payload.create({
        collection: "team",
        data: {
          name: t.name,
          title: t.title,
          office: officeIds.get(t.office)!,
          department: t.department ?? undefined,
          photo: mediaIds.get(t.photo)!,
          order: t.order,
          active: t.active,
        },
        req,
      });
    }

    const projectIds = new Map<string, number>();
    for (const p of content.projects) {
      const doc = await payload.create({
        collection: "projects",
        data: {
          slug: p.slug,
          name: p.name,
          sector: p.sector,
          location: p.location,
          summary: p.summary ?? undefined,
          order: p.order,
          registerEntries: p.registerNumbers.map((n) => entryIds.get(n)!),
          photo: mediaIds.get(p.photo)!,
        },
        req,
      });
      projectIds.set(p.slug, doc.id);
    }

    const h = content.homepage;
    await payload.updateGlobal({
      slug: "homepage",
      data: {
        heroHeading: h.heroHeading,
        heroText: h.heroText,
        heroImage: h.heroImage ? mediaIds.get(h.heroImage) : undefined,
        featuredProjects: h.featuredProjects.map((slug) => projectIds.get(slug)!),
      },
      req,
    });
    await payload.updateGlobal({ slug: "company", data: content.company, req });
    await payload.updateGlobal({ slug: "clients", data: { names: content.clients.map((name) => ({ name })) }, req });
    const s = content["site-settings"];
    await payload.updateGlobal({
      slug: "site-settings",
      data: {
        recipients: s.recipients.map((email) => ({ email })),
        phone: s.phone ?? undefined,
        footerText: s.footerText ?? undefined,
      },
      req,
    });

    await payload.db.commitTransaction(transactionID);
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    for (const name of existsSync(mediaDir) ? readdirSync(mediaDir) : []) {
      if (name.startsWith(`${runId}-`)) rmSync(path.join(mediaDir, name), { force: true });
    }
    throw error;
  }

  return {
    "register-entries": content.register.length,
    projects: content.projects.length,
    team: content.team.length,
    offices: content.offices.length,
    services: content.services.length,
    clients: content.clients.length,
    media: content.media.length,
  };
}

/**
 * Runs the seed: staff user first, then content.
 *
 * Content loads only when the CMS holds none (R-14): any existing row or
 * saved global makes the run skip all content, so staff edits are never
 * overwritten and a repeat run changes nothing. The content is validated with
 * the same checks as `content:check` before anything is written, so a bad
 * file fails the run with no rows touched. Without a content directory only
 * the staff user is created (R-14). The report lists every photo with no
 * credit (R-15).
 */
export async function runSeed(payload: Payload, options: SeedOptions): Promise<SeedResult> {
  const user = await ensureStaffUser(payload, options.env);
  if (!existsSync(options.contentDir)) {
    return { user, content: "no-content-dir", counts: {}, noCredit: [] };
  }

  const check = checkContent(options.contentDir, { expected: options.expected });
  if (!check.ok) throw new Error(`Content is not valid:\n${check.errors.map((e) => `  ${e}`).join("\n")}`);

  if (await hasContent(payload)) {
    return { user, content: "skipped-has-content", counts: {}, noCredit: [] };
  }

  const read = readContent(options.contentDir);
  if (!read.ok) throw new Error(read.errors.join("\n"));
  const counts = await loadContent(payload, read.content, options.contentDir);
  return { user, content: "loaded", counts, noCredit: check.noCredit };
}

/**
 * Command line entry for `npm run seed`. Prints what happened (counts and the
 * photos with no credit, never passwords or book text) and exits 1 on any
 * error. The content directory defaults to the repo's ignored `docs/content/`.
 */
async function main(): Promise<void> {
  const { default: config } = await import("../payload.config");
  const payload = await getPayload({ config });
  try {
    const contentDir = path.resolve(process.argv[2] ?? process.env.CONTENT_DIR ?? "../docs/content");
    const result = await runSeed(payload, { contentDir, env: process.env });
    console.log(`staff user: ${result.user}`);
    console.log(`content: ${result.content}`);
    if (result.content === "loaded") {
      console.log("rows loaded:");
      for (const [name, n] of Object.entries(result.counts)) console.log(`  ${name}: ${n}`);
      console.log(`media rows with no credit: ${result.noCredit.length}`);
      for (const n of result.noCredit) console.log(`  ${n}`);
    } else if (result.content === "skipped-has-content") {
      console.log("The CMS already has content, so nothing was loaded. To reload, empty it first (see web/README.md).");
    } else {
      console.log("No content directory found; only the staff user was handled.");
    }
  } finally {
    await payload.destroy();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(
    () => process.exit(0),
    (error) => {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    },
  );
}
