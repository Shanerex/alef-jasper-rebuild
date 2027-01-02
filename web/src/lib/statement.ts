/** The three live counts the home statement uses. */
export type Counts = { register: number; clients: number; offices: number; projects: number };

/** One sentence of the statement: the linked words, the words after them, and where the link goes. */
export type Clause = { link: string; rest: string; href: string };

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

/** A count as the statement writes it: a word for one to nine, digits from ten, with its first letter capital because each clause starts a sentence. */
function count(n: number): string {
  const text = n >= 1 && n <= 9 ? WORDS[n] : String(n);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "job" or "jobs", "client" or "clients": the singular only for exactly one. */
function noun(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

/**
 * Builds the home statement (R-6): one sentence for each count that is not zero, each with its
 * linked words, the words after, and the page it leads to (/register, /about, /offices).
 * Decisions: a zero count leaves its sentence out, and all zero gives no sentences, so the page
 * omits the statement: there is never "0 jobs" or "1 jobs". Numbers one to nine are words; larger
 * ones are digits. With exactly one office the place names are left out, since "in Dubai and
 * India" would be untrue of one office. The surrounding words are fixed copy (A-2).
 */
export function statementClauses(counts: Pick<Counts, "register" | "clients" | "offices">): Clause[] {
  const out: Clause[] = [];
  if (counts.register > 0) {
    out.push({
      link: `${count(counts.register)} ${noun(counts.register, "job", "jobs")}`,
      rest: " on our register, for contractors across the Gulf.",
      href: "/register",
    });
  }
  if (counts.clients > 0) {
    out.push({ link: `${count(counts.clients)} ${noun(counts.clients, "client", "clients")}`, rest: ".", href: "/about" });
  }
  if (counts.offices > 0) {
    out.push({
      link: `${count(counts.offices)} ${noun(counts.offices, "office", "offices")}`,
      rest: counts.offices === 1 ? "." : " in Dubai and India.",
      href: "/offices",
    });
  }
  return out;
}

/** The link below the home project index: "See all 20 projects", or "See the project" for one (never "1 projects"). */
export function allProjectsLabel(projects: number): string {
  if (projects === 1) return "See the project";
  if (projects <= 0) return "See all projects";
  return `See all ${projects} projects`;
}
