import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

/** Row counts of the e2e dataset, passed to the content check in place of the real book's counts. */
export const datasetCounts = { register: 144, projects: 8, team: 6, offices: 3, services: 5, clients: 30 } as const;

/** A name with no spaces that is longer than a phone screen is wide, to test wrapping. */
export const LONG_WORD = "Extraordinarilylongunbrokennamewithnospacestotestwrapping";
/** A very long invented email address. */
export const LONG_EMAIL = "a.very.long.invented.mailbox.name.for.layout.tests@very-long-invented-subdomain.example.invalid";

const COLOURS = ["#8a6d3b", "#3b6d8a", "#6d8a3b", "#8a3b6d", "#3b8a6d", "#6d3b8a", "#8a4f3b", "#3b558a"];

/** Draws a flat invented picture (no real photo) with a gradient, so layout tests see a real-sized image. */
async function picture(file: string, width: number, height: number, colour: string, label: string): Promise<void> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${colour}"/><stop offset="1" stop-color="#101820"/></linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
    <text x="50%" y="50%" font-size="${Math.round(width / 14)}" fill="#ffffff" text-anchor="middle" font-family="sans-serif">${label}</text></svg>`;
  await sharp(Buffer.from(svg)).jpeg({ quality: 82 }).toFile(file);
}

/**
 * Writes an invented content directory in the seed's own format, with real-sized generated
 * pictures. It mirrors the shape of the real book (144 register rows, 3 offices, a team with
 * one inactive member) and adds very long names and emails so wrapping is tested. Nothing in
 * it comes from the company book (invariant 8).
 */
export async function writeDataset(dir: string): Promise<void> {
  mkdirSync(path.join(dir, "media"), { recursive: true });
  const media: object[] = [];
  const landscapes = ["tower", "hall", "bridge", "plant", "airport", "mall", "hotel", "station"];
  for (const [i, key] of landscapes.entries()) {
    await picture(path.join(dir, "media", `${key}.jpg`), 2000, 1333, COLOURS[i], `Photo ${i + 1}`);
    media.push({
      key,
      file: `${key}.jpg`,
      alt: `An invented ${key} picture`,
      // Some credited, some not (the plan's uncredited photos), one rendering, one with a long credit.
      credit: i % 3 === 0 ? null : i === 4 ? `Example Studio ${LONG_WORD}` : "Example Studio",
      isRendering: i === 1 || i === 6,
      page: i + 1,
    });
  }
  const portraits = ["person-a", "person-b", "person-c", "person-d", "person-e", "person-f"];
  for (const [i, key] of portraits.entries()) {
    await picture(path.join(dir, "media", `${key}.jpg`), 800, 1000, COLOURS[(i + 3) % 8], `P${i + 1}`);
    media.push({ key, file: `${key}.jpg`, alt: `Invented portrait ${i + 1}`, credit: null, isRendering: false, page: 20 + i });
  }

  const register = Array.from({ length: 144 }, (_, i) => ({
    number: i + 1,
    // Row 6 carries the mall project's own name, so that project's single entry repeats it (ALEF-019 R-10).
    name: i === 4 ? `Invented Project ${LONG_WORD}` : i === 5 ? "Invented Mall Project" : `Invented Project ${String(i + 1).padStart(3, "0")}`,
    owner: i % 4 === 0 ? null : i === 6 ? `Invented Owner ${LONG_WORD}` : `Invented Owner ${(i % 9) + 1}`,
    contractor: i % 5 === 0 ? null : `Invented Contractor ${(i % 7) + 1}`,
  }));

  const sectors = ["Aviation", "Hospitality", "Infrastructure", "Retail", "Residential", "Commercial", "Utilities", "Transport"];
  const projects = landscapes.map((key, i) => ({
    slug: `invented-${key}`,
    name: i === 2 ? `Invented Bridge ${LONG_WORD}` : `Invented ${key[0].toUpperCase()}${key.slice(1)} Project`,
    sector: sectors[i],
    location: i === 3 ? `Invented Location ${LONG_WORD}` : "Inventedville, Exampleland",
    summary: i % 2 === 0 ? `A made-up summary for the ${key} project. It has a sentence or two of invented text so that the page has something to wrap.` : null,
    order: i + 1,
    // Most projects have two entries; the mall has one with its own name, the station one named differently (R-10, AC-8).
    registerNumbers: key === "mall" ? [i + 1] : key === "station" ? [i + 1] : [i + 1, i + 20],
    photo: key,
  }));

  const offices = [
    { name: "Invented Head Office", company: "Example Company One", role: "Head office", address: "1 Example Street\nInventedville, Exampleland", phones: ["+000 0 000 0001", "+000 0 000 0002"], email: "hello@example.invalid", contact: "Invented Person", mapUrl: "https://example.invalid/map?q=1", order: 1 },
    { name: "Invented Branch", company: "Example Company Two", role: "Delivery office", address: `2 Example Road, ${LONG_WORD}, Inventedville`, phones: ["+000 0 000 0003"], email: LONG_EMAIL, contact: null, mapUrl: "https://example.invalid/map?q=2", order: 2 },
    { name: "Invented Third Office", company: "Example Company Three", role: "Branch", address: "3 Example Lane", phones: [], email: null, contact: `Contact ${LONG_WORD}`, mapUrl: "https://example.invalid/map?q=3", order: 3 },
  ];

  const team = [
    { name: "Invented Person One", title: "Director", office: "Invented Head Office", department: null, photo: "person-a", order: 1, active: true },
    { name: `Invented ${LONG_WORD}`, title: `Senior Engineer and ${LONG_WORD}`, office: "Invented Branch", department: "Detailing", photo: "person-b", order: 2, active: true },
    { name: "Invented Person Three", title: "Engineer", office: "Invented Branch", department: "Drawings", photo: "person-c", order: 3, active: true },
    { name: "Invented Person Four", title: "Detailer", office: "Invented Head Office", department: null, photo: "person-d", order: 4, active: true },
    { name: "Invented Person Five", title: "Coordinator", office: "Invented Third Office", department: null, photo: "person-e", order: 5, active: true },
    { name: "Invented Inactive Person", title: "Former Engineer", office: "Invented Head Office", department: null, photo: "person-f", order: 6, active: false },
  ];

  const services = [
    { title: "Invented Service One", description: "A made-up service description that is long enough to wrap over a few lines on a phone screen.", order: 1 },
    { title: `Invented Service ${LONG_WORD}`, description: "Another made-up description.", order: 2 },
    { title: "Invented Service Three", description: "Short text.", order: 3 },
    { title: "Invented Service Four", description: "A fourth invented description for the grid.", order: 4 },
    { title: "Invented Service Five", description: "A fifth invented description for the grid.", order: 5 },
  ];

  const files: Record<string, unknown> = {
    media,
    register,
    projects,
    offices,
    team,
    services,
    clients: Array.from({ length: 30 }, (_, i) => (i === 3 ? `Invented Client ${LONG_WORD}` : `Invented Client ${i + 1}`)),
    company: {
      facts: [
        { label: "Founded", value: "1999" },
        { label: "Offices", value: "Three, in two countries" },
        { label: "Registered name", value: `Example Company ${LONG_WORD}` },
        { label: "Projects", value: "144" },
      ],
      history: "An invented history of the company.\n\nA second invented paragraph, long enough to run over several lines on a narrow screen, so that line length and spacing can be judged.\n\nA third invented paragraph.\n\nInvented Section Title\nShort invented text under the title.\n\nInvented Beginning\nThe invented company opened its first invented office. (1999)\n\nInvented Growth\nA second invented office joined the first. (2008)\n\nInvented Today\nThree invented offices now share the work. (2024)",
    },
    homepage: { heroHeading: "An invented heading about rebar detailing and drawings", heroText: "Invented hero text that explains, in a sentence or two, what the company does for contractors.", heroImage: "tower", featuredProjects: ["invented-airport", "invented-tower", "invented-hall", "invented-bridge"] },
    "site-settings": { recipients: ["staff@example.invalid"], phone: "+000 0 000 0001", footerText: "Invented footer text, a sentence or two long." },
  };
  for (const [name, data] of Object.entries(files)) writeFileSync(path.join(dir, `${name}.json`), JSON.stringify(data, null, 1));
}
