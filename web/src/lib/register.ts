/** One row of the project register, as the register page and its search need it. */
export type RegisterRow = { number: number; name: string; owner: string | null; contractor: string | null };

/** Shown where the book prints a dash: an owner or contractor not confirmed (A-3, AC-3). */
export const BLANK = "\u2014";

/**
 * Formats a register number with leading zeros to three digits (A-3): 7 becomes "007".
 * The book prints them this way, and the database keeps the plain integer, so padding happens
 * only here, when a page renders. A number of four digits or more is left whole, never cut.
 */
export function padNumber(n: number): string {
  return String(n).padStart(3, "0");
}

/** Returns the dash for a missing, empty or blank value, and the value itself otherwise. */
export function showBlank(value: string | null | undefined): string {
  return value && value.trim() ? value : BLANK;
}

/**
 * Narrows the register to the rows that match a typed query, on all four fields (R-8, AC-4).
 *
 * Decisions: the query is split into words and every word must appear in the number (padded or
 * plain), name, owner or contractor, so "tower dubai" finds a row whose name has one and
 * owner the other; matching ignores case; a blank query returns every row. The blank dash is
 * display only and is never searched, so typing "-" does not match every unconfirmed party.
 * Runs in the browser on rows the server already rendered (invariant 11).
 */
export function filterRegister<T extends RegisterRow>(rows: T[], query: string): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return rows;
  return rows.filter((row) => {
    const haystack = [padNumber(row.number), String(row.number), row.name, row.owner ?? "", row.contractor ?? ""].join("\n").toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

/** Lowercases and collapses spaces, so "Tower  One" and "tower one" are the same name. */
function sameName(a: string, b: string): boolean {
  const norm = (v: string) => v.toLowerCase().replace(/\s+/g, " ").trim();
  return norm(a) === norm(b);
}

/**
 * Whether a project page shows its separate "On our register" list (R-10, AC-8): only when the
 * list adds something the page does not already say. That is a summary beside at least one
 * entry, more than one entry, or one entry whose name differs from the project's own (compared
 * without case or extra spaces). One entry with the project's own name and no summary would
 * only repeat the heading, so it is hidden; the padded number still shows in the facts band.
 * Gotcha: with no entries at all there is nothing to list, so it is never shown, even with a summary.
 */
export function showsRegisterList(project: { name: string; summary: string | null; entries: { name: string }[] }): boolean {
  if (project.entries.length === 0) return false;
  if (project.summary) return true;
  if (project.entries.length > 1) return true;
  return !sameName(project.entries[0].name, project.name);
}
