/** One dated entry of the company history: a heading, its text and the date in the trailing parenthesis. */
export type HistoryEntry = { heading: string; body: string; date: string };

/** A run of the history: consecutive dated entries form one timeline; any other paragraph stays text, in its place. */
export type HistoryBlock = { kind: "timeline"; entries: HistoryEntry[] } | { kind: "text"; text: string };

/**
 * A trailing parenthesis with no other parenthesis inside: "(1999)", "(since March 2001)". Whether it
 * holds a digit is tested apart, in `trailingDate`: one pattern with the digit test inside
 * backtracks quadratically on "(" followed by a long run of digits (security SEC-2). This one
 * only ever scans forward from each "(" to the next parenthesis, so the whole line is read in
 * linear time.
 */
const TRAILING_PARENTHESIS = /\(([^()]*)\)\s*$/;

/**
 * The dated parenthesis that ends `line`, or null when the line does not end with one. It is dated
 * when it holds at least one digit: "(1999)", "(since March 2001)", "(c. 1985)"; "(approx.)" is not.
 * Returns the date text, trimmed, and the line without the parenthesis, trimmed.
 * Gotcha: staff can write any length here, so keep both steps linear (no digit test in the pattern).
 */
function trailingDate(line: string): { date: string; rest: string } | null {
  const match = TRAILING_PARENTHESIS.exec(line);
  if (!match || !/\d/.test(match[1])) return null;
  return { date: match[1].trim(), rest: line.slice(0, match.index).trim() };
}

/**
 * Reads the company history text (plain text, paragraphs split by a blank line) into blocks for
 * the /about timeline (R-14, AC-12), without losing anything.
 *
 * Decisions: a paragraph is a dated entry only when it has at least two lines and one end of it
 * carries a parenthesis that contains a digit: the last line ends with it ("Heading\nbody (1999)"),
 * or else the first line does ("Heading (1999)\nbody"), which is how the company's own text is
 * usually written. The first line is the heading, the lines after it are the text and the
 * parenthesis is the date. Anything else stays plain text exactly as written (its single line
 * breaks survive), so an unusual paragraph is shown, never dropped or guessed at. Consecutive
 * entries join into one timeline and a plain paragraph between two entries splits them, so the
 * original order is kept. Empty or blank text gives no blocks.
 * Gotcha: handles Windows line breaks; a date in the middle of a line is not a date.
 */
export function parseHistory(text: string | null | undefined): HistoryBlock[] {
  const blocks: HistoryBlock[] = [];
  const paragraphs = (text ?? "").split(/\r?\n[ \t]*\r?\n/).map((p) => p.replace(/\r/g, "").trim()).filter(Boolean);
  for (const paragraph of paragraphs) {
    const lines = paragraph.split("\n").map((l) => l.trim()).filter(Boolean);
    const entry = lines.length >= 2 ? toEntry(lines) : null;
    if (!entry) {
      blocks.push({ kind: "text", text: paragraph });
      continue;
    }
    const previous = blocks[blocks.length - 1];
    if (previous?.kind === "timeline") previous.entries.push(entry);
    else blocks.push({ kind: "timeline", entries: [entry] });
  }
  return blocks;
}

/** Builds an entry from the lines of one paragraph (two or more), or null when neither end has a dated parenthesis. */
function toEntry(lines: string[]): HistoryEntry | null {
  const last = trailingDate(lines[lines.length - 1]);
  if (last) {
    return { heading: lines[0], body: [...lines.slice(1, -1), ...(last.rest ? [last.rest] : [])].join("\n"), date: last.date };
  }
  const first = trailingDate(lines[0]);
  if (first && first.rest) return { heading: first.rest, body: lines.slice(1).join("\n"), date: first.date };
  return null;
}
