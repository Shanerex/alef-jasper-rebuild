import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

/**
 * Shapes of the content files kept in the ignored `docs/content/` directory.
 * One schema per file, mirroring the CMS collections and globals (plan:
 * Content files). Cross-file rules (references, files on disk, counts) live in
 * `check.ts`, because a schema only sees one file.
 */

const text = z.string().trim().min(1);
const order = z.number().int().min(0);

export const registerSchema = z.array(
  z.object({
    number: z.number().int().positive(),
    name: text,
    owner: text.nullable(),
    contractor: text.nullable(),
  }),
);

export const projectsSchema = z.array(
  z.object({
    slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    name: text,
    sector: text,
    location: text,
    summary: text.nullable(),
    order,
    registerNumbers: z.array(z.number().int().positive()).min(1),
    photo: text,
  }),
);

export const teamSchema = z.array(
  z.object({
    name: text,
    title: text,
    office: text,
    department: text.nullable(),
    photo: text,
    order,
    active: z.boolean(),
  }),
);

export const officesSchema = z.array(
  z.object({
    name: text,
    company: text,
    role: text,
    address: text,
    phones: z.array(text),
    email: text.nullable(),
    contact: text.nullable(),
    mapUrl: z.url(),
    order,
  }),
);

export const servicesSchema = z.array(
  z.object({ title: text, description: text, order }),
);

export const clientsSchema = z.array(text);

export const companySchema = z.object({
  facts: z.array(z.object({ label: text, value: text })),
  history: text,
});

export const homepageSchema = z.object({
  heroHeading: text,
  heroText: text,
  heroImage: text.nullable(),
  featuredProjects: z.array(text),
});

export const siteSettingsSchema = z.object({
  recipients: z.array(text),
  phone: text.nullable(),
  footerText: text.nullable(),
});

export const mediaSchema = z.array(
  z.object({
    key: text,
    file: text,
    alt: text,
    credit: text.nullable(),
    isRendering: z.boolean(),
    /** Book page, used only to check credits and rendering marks. Not stored in the CMS. */
    page: z.number().int().positive(),
  }),
);

/** File name (without `.json`) to schema, for every content file. */
export const contentSchemas = {
  register: registerSchema,
  projects: projectsSchema,
  team: teamSchema,
  offices: officesSchema,
  services: servicesSchema,
  clients: clientsSchema,
  company: companySchema,
  homepage: homepageSchema,
  "site-settings": siteSettingsSchema,
  media: mediaSchema,
} as const;

export type ContentFileName = keyof typeof contentSchemas;

/** All content files after validation. */
export type Content = {
  [K in ContentFileName]: z.infer<(typeof contentSchemas)[K]>;
};

/** What `readContent` reports when it cannot give back a clean `Content`. */
export type ReadResult =
  | { ok: true; content: Content }
  | { ok: false; errors: string[] };

/**
 * Reads and validates every content file in `dir`.
 *
 * Collects all problems instead of stopping at the first, so one run of
 * `content:check` lists everything to fix. Error text carries the file name,
 * the JSON path and the zod message, never the offending value: a bad value
 * is book text and the output may end up in a shared log (invariant 8).
 */
export function readContent(dir: string): ReadResult {
  const errors: string[] = [];
  const content: Record<string, unknown> = {};
  for (const name of Object.keys(contentSchemas) as ContentFileName[]) {
    const file = path.join(dir, `${name}.json`);
    if (!existsSync(file)) {
      errors.push(`${name}.json: file is missing`);
      continue;
    }
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(file, "utf8"));
    } catch {
      errors.push(`${name}.json: not valid JSON`);
      continue;
    }
    const parsed = contentSchemas[name].safeParse(raw);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push(`${name}.json at ${issue.path.join(".") || "(root)"}: ${issue.message}`);
      }
      continue;
    }
    content[name] = parsed.data;
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, content: content as Content };
}
