import { describe, expect, it } from "vitest";
import { parseHistory } from "../src/lib/history";

describe("parseHistory (ALEF-019 R-14, AC-12)", () => {
  it("turns three 'Heading, body (year)' paragraphs into one timeline of three dated entries", () => {
    const blocks = parseHistory("Founded\nThe first office opened. (1999)\n\nGrowth\nA second office joined. (2005)\n\nToday\nThree offices. (2024)");
    expect(blocks).toEqual([
      {
        kind: "timeline",
        entries: [
          { heading: "Founded", body: "The first office opened.", date: "1999" },
          { heading: "Growth", body: "A second office joined.", date: "2005" },
          { heading: "Today", body: "Three offices.", date: "2024" },
        ],
      },
    ]);
  });

  it("keeps a paragraph without a dated last line as plain text, exactly as written", () => {
    const blocks = parseHistory("A plain paragraph with no date.\n\nTitle\nText with a note (see below)\n\nOne line only (1999)");
    expect(blocks.map((b) => b.kind)).toEqual(["text", "text", "text"]);
    expect(blocks[1]).toEqual({ kind: "text", text: "Title\nText with a note (see below)" });
  });

  it("also reads the date from the end of the heading line, the way the company's text is usually written", () => {
    const [block] = parseHistory("Jasper opens (2012)\nJasper International began work in Tamil Nadu.\nCoordinators in Dubai handled site queries.");
    expect(block).toEqual({
      kind: "timeline",
      entries: [{ heading: "Jasper opens", body: "Jasper International began work in Tamil Nadu.\nCoordinators in Dubai handled site queries.", date: "2012" }],
    });
    // A date-only first line has no heading to keep, so it stays text.
    expect(parseHistory("(2012)\nBody")).toEqual([{ kind: "text", text: "(2012)\nBody" }]);
  });

  it("needs a digit in the parenthesis and at least two lines", () => {
    expect(parseHistory("Heading\nBody (maybe)")).toEqual([{ kind: "text", text: "Heading\nBody (maybe)" }]);
    expect(parseHistory("Heading (maybe)\nBody")).toEqual([{ kind: "text", text: "Heading (maybe)\nBody" }]);
    expect(parseHistory("Heading (1999)")).toEqual([{ kind: "text", text: "Heading (1999)" }]);
    expect(parseHistory("Heading\nBody (c. 1985)")[0]).toMatchObject({ kind: "timeline", entries: [{ date: "c. 1985" }] });
  });

  it("splits a timeline where a plain paragraph sits between entries, keeping the order", () => {
    const blocks = parseHistory("A\nx (1990)\n\nJust a note.\n\nB\ny (2000)\n\nC\nz (2010)");
    expect(blocks.map((b) => (b.kind === "timeline" ? b.entries.length : b.text))).toEqual([1, "Just a note.", 2]);
  });

  it("joins the lines between the heading and the date into the body", () => {
    const [block] = parseHistory("Heading\nFirst line\nSecond line (2001)");
    expect(block).toEqual({ kind: "timeline", entries: [{ heading: "Heading", body: "First line\nSecond line", date: "2001" }] });
  });

  it("allows a date alone on the last line, with no body text after it", () => {
    const [block] = parseHistory("Heading\nBody text\n(2001)");
    expect(block).toEqual({ kind: "timeline", entries: [{ heading: "Heading", body: "Body text", date: "2001" }] });
  });

  it("handles Windows line breaks and stray spaces on blank lines", () => {
    const blocks = parseHistory("Heading\r\nBody (1999)\r\n  \r\nPlain text\r\n");
    expect(blocks).toEqual([
      { kind: "timeline", entries: [{ heading: "Heading", body: "Body", date: "1999" }] },
      { kind: "text", text: "Plain text" },
    ]);
  });

  it("gives nothing for empty, blank or missing text", () => {
    expect(parseHistory("")).toEqual([]);
    expect(parseHistory("  \n\n \n")).toEqual([]);
    expect(parseHistory(null)).toEqual([]);
    expect(parseHistory(undefined)).toEqual([]);
  });

  it("does not take a date from the middle of a line", () => {
    expect(parseHistory("Heading\nIn (1999) we began and grew")).toEqual([{ kind: "text", text: "Heading\nIn (1999) we began and grew" }]);
  });

  it("takes time in proportion to the length of the text, whatever the text is (security SEC-2)", () => {
    const N = 200_000;
    // Each shape breaks a date pattern that backtracks badly; each sits on the last line, and on the first line, of a paragraph.
    const shapes: Record<string, string> = {
      "an open parenthesis and a long run of digits": "(" + "1".repeat(N),
      "a long run of digits with no parenthesis": "1".repeat(N),
      "many open parentheses": "(".repeat(N),
      "many open parentheses, each with a digit": "(1".repeat(N / 2),
      "many empty parentheses": "()".repeat(N / 2),
      "a date, then a long run of spaces and a word": "(1999)" + " ".repeat(N) + "x",
      "an open parenthesis and a long run of spaces": "(" + " ".repeat(N),
      "a parenthesis with a long run of spaces, then digits": "( " + " ".repeat(N) + "1)",
    };
    for (const [name, line] of Object.entries(shapes)) {
      const started = performance.now();
      parseHistory(`Heading\n${line}`);
      parseHistory(`${line}\nbody text`);
      expect(performance.now() - started, name).toBeLessThan(500);
    }
  });

  it("reads a date with a digit at the end of a very long last line, and a long digit-less parenthesis stays text", () => {
    const long = "word ".repeat(20_000);
    expect(parseHistory(`Heading\n${long}(1999)`)).toEqual([{ kind: "timeline", entries: [{ heading: "Heading", body: long.trim(), date: "1999" }] }]);
    expect(parseHistory(`Heading\n${long}(no year)`)).toEqual([{ kind: "text", text: `Heading\n${long}(no year)` }]);
  });
});
