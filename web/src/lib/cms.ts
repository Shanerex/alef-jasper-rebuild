import config from "@payload-config";
import { getPayload } from "payload";
import type { RegisterRow } from "./register";
import type { Counts } from "./statement";

/** A photo as pages need it: text, credit, rendering mark and every file Payload made for it. */
export type Photo = {
  alt: string;
  /** Exact credit text, or null: pages show no credit line for null (R-11). */
  credit: string | null;
  isRendering: boolean;
  /** The cleaned original. Pages use it only as a fallback for a photo with no sizes yet. */
  url: string;
  width: number | null;
  height: number | null;
  sizes: { name: "card" | "large" | "hero"; url: string; width: number }[];
};

export type ProjectCard = { slug: string; name: string; sector: string; location: string; photo: Photo | null };
export type ProjectDetail = ProjectCard & { summary: string | null; entries: { number: number; name: string }[] };
export type { RegisterRow };
export type ServiceItem = { title: string; description: string };
export type TeamMember = { name: string; title: string; department: string | null; office: string | null; photo: Photo | null };
export type OfficeItem = {
  name: string;
  company: string;
  role: string;
  address: string;
  phones: string[];
  email: string | null;
  contact: string | null;
  mapUrl: string;
};
export type SiteChrome = { phone: string | null; footerText: string | null };
export type HomeContent = { heading: string; text: string | null; image: Photo | null; featured: ProjectCard[] };
export type AboutContent = { facts: { label: string; value: string }[]; history: string | null; clients: string[] };

/** Heading shown on the home page while the homepage global has never been saved. */
export const FALLBACK_HOME_HEADING = "Rebar detailing and engineering drawings";

/**
 * The media fields pages may read, and the only ones populated into any relationship.
 * Gotcha: `url` is computed from `filename`, so it comes back empty unless `filename` is selected too.
 */
const MEDIA_FIELDS = { filename: true, alt: true, credit: true, isRendering: true, url: true, width: true, height: true, sizes: true } as const;

/**
 * Returns the one Payload instance the public pages read through. Every read below goes through
 * it and names its collection, because the Local API skips access rules (invariant 5): the
 * comment on each function says which collection it may touch, and the two staff-only
 * collections (visitor enquiries and staff accounts) are never read here (R-16).
 */
function cms() {
  return getPayload({ config });
}

/** Tells a populated relationship from a bare id: a link that no longer resolves is an id or null. */
function isDoc<T extends object>(value: unknown): value is T {
  return typeof value === "object" && value !== null;
}

/** Turns a populated media document into a `Photo`, or null when the link is missing or empty. */
function toPhoto(value: unknown): Photo | null {
  if (!isDoc<Record<string, any>>(value) || typeof value.url !== "string") return null;
  const sizes: Photo["sizes"] = [];
  for (const name of ["card", "large", "hero"] as const) {
    const size = value.sizes?.[name];
    if (size?.url && size?.width) sizes.push({ name, url: size.url, width: Number(size.width) });
  }
  return {
    alt: String(value.alt ?? ""),
    credit: value.credit ? String(value.credit) : null,
    isRendering: Boolean(value.isRendering),
    url: value.url,
    width: value.width ? Number(value.width) : null,
    height: value.height ? Number(value.height) : null,
    sizes,
  };
}

/** Maps a populated project to the card shown on the home and projects pages. */
function toProjectCard(doc: Record<string, any>): ProjectCard {
  return { slug: doc.slug, name: doc.name, sector: doc.sector, location: doc.location, photo: toPhoto(doc.photo) };
}

/**
 * Site settings for the header and footer: the public phone and footer text only. Reads the
 * `site-settings` global with a field list, so `recipients` (staff-only email addresses) never
 * leaves the database (R-16). An unsaved global gives nulls.
 */
export async function getSiteChrome(): Promise<SiteChrome> {
  const payload = await cms();
  const doc = await payload.findGlobal({ slug: "site-settings", select: { phone: true, footerText: true }, depth: 0, overrideAccess: true });
  return { phone: doc.phone || null, footerText: doc.footerText || null };
}

/**
 * Home page content from the `homepage` global. Featured projects come back in the order staff
 * set in the relationship, with their photos; links that no longer resolve are dropped (A-2).
 * An unsaved global gives the fallback heading, so an empty CMS still builds.
 */
export async function getHome(): Promise<HomeContent> {
  const payload = await cms();
  const doc: any = await payload.findGlobal({
    slug: "homepage",
    depth: 2,
    select: { heroHeading: true, heroText: true, heroImage: true, featuredProjects: true },
    populate: {
      media: MEDIA_FIELDS,
      projects: { slug: true, name: true, sector: true, location: true, photo: true },
    },
    overrideAccess: true,
  });
  return {
    heading: doc.heroHeading || FALLBACK_HOME_HEADING,
    text: doc.heroText || null,
    image: toPhoto(doc.heroImage),
    featured: (doc.featuredProjects ?? []).filter((p: unknown) => isDoc(p)).map((p: any) => toProjectCard(p)),
  };
}

/** Services in staff order (`order`, then title). Reads the `services` collection. */
export async function getServices(): Promise<ServiceItem[]> {
  const payload = await cms();
  const { docs } = await payload.find({
    collection: "services",
    sort: ["order", "title"],
    pagination: false,
    depth: 0,
    select: { title: true, description: true },
    overrideAccess: true,
  });
  return docs.map((d) => ({ title: d.title, description: d.description }));
}

/** Every project as a card, in staff order (`order`, then name). Reads `projects` and their photos. */
export async function getProjects(): Promise<ProjectCard[]> {
  const payload = await cms();
  const { docs } = await payload.find({
    collection: "projects",
    sort: ["order", "name"],
    pagination: false,
    depth: 1,
    select: { slug: true, name: true, sector: true, location: true, photo: true },
    populate: { media: MEDIA_FIELDS },
    overrideAccess: true,
  });
  return docs.map((d) => toProjectCard(d));
}

/**
 * The project after `slug` in the order of /projects, wrapping from the last to the first (R-11),
 * or null when there are fewer than two projects or the address is unknown.
 * Decision: it picks from `getProjects()`, so its order can never differ from the projects page.
 */
export async function getNextProject(slug: string): Promise<ProjectCard | null> {
  const projects = await getProjects();
  const at = projects.findIndex((p) => p.slug === slug);
  if (projects.length < 2 || at < 0) return null;
  return projects[(at + 1) % projects.length];
}

/**
 * The live counts behind the home statement and the "all projects" link (R-6): register entries,
 * offices and projects are counted in the database; clients are the names in the `clients` global.
 * Reads only those three collections and that global, by name (R-18); `count` returns a number and
 * no document, so no owner, contractor or other field leaves the database.
 */
export async function getCounts(): Promise<Counts> {
  const payload = await cms();
  const [register, offices, projects, clients] = await Promise.all([
    payload.count({ collection: "register-entries", overrideAccess: true }),
    payload.count({ collection: "offices", overrideAccess: true }),
    payload.count({ collection: "projects", overrideAccess: true }),
    payload.findGlobal({ slug: "clients", depth: 0, select: { names: true }, overrideAccess: true }),
  ]);
  return { register: register.totalDocs, offices: offices.totalDocs, projects: projects.totalDocs, clients: (clients.names ?? []).length };
}

/** Every project address, for `generateStaticParams`. Reads only `slug` from `projects`. */
export async function getProjectSlugs(): Promise<string[]> {
  const payload = await cms();
  const { docs } = await payload.find({ collection: "projects", pagination: false, depth: 0, select: { slug: true }, overrideAccess: true });
  return docs.map((d) => d.slug);
}

/**
 * One project for its detail page, or null for an unknown address (the page then shows the 404).
 * Its register entries are populated with number and name only: owner and contractor are never
 * selected here (R-7, R-16), and the entries are in number order.
 */
export async function getProject(slug: string): Promise<ProjectDetail | null> {
  const payload = await cms();
  const { docs } = await payload.find({
    collection: "projects",
    where: { slug: { equals: slug } },
    limit: 1,
    pagination: false,
    depth: 1,
    select: { slug: true, name: true, sector: true, location: true, summary: true, photo: true, registerEntries: true },
    populate: { media: MEDIA_FIELDS, "register-entries": { number: true, name: true } },
    overrideAccess: true,
  });
  const doc: any = docs[0];
  if (!doc) return null;
  const entries = (doc.registerEntries ?? [])
    .filter((e: unknown) => isDoc(e))
    .map((e: any) => ({ number: Number(e.number), name: String(e.name) }))
    .sort((a: { number: number }, b: { number: number }) => a.number - b.number);
  return { ...toProjectCard(doc), summary: doc.summary || null, entries };
}

/** The whole project register in number order. Reads `register-entries`; blanks come back as null. */
export async function getRegister(): Promise<RegisterRow[]> {
  const payload = await cms();
  const { docs } = await payload.find({
    collection: "register-entries",
    sort: "number",
    pagination: false,
    depth: 0,
    select: { number: true, name: true, owner: true, contractor: true },
    overrideAccess: true,
  });
  return docs.map((d) => ({ number: Number(d.number), name: d.name, owner: d.owner || null, contractor: d.contractor || null }));
}

/**
 * Active team members in staff order (`order`, then name), each with the name of their office and
 * their portrait. Inactive members are filtered in the query, so they never reach a page (R-9).
 */
export async function getTeam(): Promise<TeamMember[]> {
  const payload = await cms();
  const { docs } = await payload.find({
    collection: "team",
    where: { active: { not_equals: false } },
    sort: ["order", "name"],
    pagination: false,
    depth: 1,
    select: { name: true, title: true, department: true, office: true, photo: true },
    populate: { media: MEDIA_FIELDS, offices: { name: true } },
    overrideAccess: true,
  });
  return docs.map((d: any) => ({
    name: d.name,
    title: d.title,
    department: d.department || null,
    office: isDoc<{ name: string }>(d.office) ? d.office.name : null,
    photo: toPhoto(d.photo),
  }));
}

/** Every office in staff order (`order`, then name). Reads the `offices` collection. */
export async function getOffices(): Promise<OfficeItem[]> {
  const payload = await cms();
  const { docs } = await payload.find({
    collection: "offices",
    sort: ["order", "name"],
    pagination: false,
    depth: 0,
    select: { name: true, company: true, role: true, address: true, phones: true, email: true, contact: true, mapUrl: true },
    overrideAccess: true,
  });
  return docs.map((d) => ({
    name: d.name,
    company: d.company,
    role: d.role,
    address: d.address,
    phones: (d.phones ?? []).map((p) => p.phone),
    email: d.email || null,
    contact: d.contact || null,
    mapUrl: d.mapUrl,
  }));
}

/** About page content from the `company` and `clients` globals. Unsaved globals give empty lists. */
export async function getAbout(): Promise<AboutContent> {
  const payload = await cms();
  const [company, clients] = await Promise.all([
    payload.findGlobal({ slug: "company", depth: 0, select: { facts: true, history: true }, overrideAccess: true }),
    payload.findGlobal({ slug: "clients", depth: 0, select: { names: true }, overrideAccess: true }),
  ]);
  return {
    facts: (company.facts ?? []).map((f) => ({ label: f.label, value: f.value })),
    history: company.history || null,
    clients: (clients.names ?? []).map((n) => n.name),
  };
}
