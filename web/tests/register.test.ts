import { describe, expect, it } from "vitest";
import { BLANK, type RegisterRow, filterRegister, padNumber, showBlank, showsRegisterList } from "../src/lib/register";

const rows: RegisterRow[] = [
  { number: 7, name: "Alpha Tower", owner: "Example Holdings", contractor: null },
  { number: 12, name: "Beta Hall", owner: null, contractor: "Sample Builders" },
  { number: 144, name: "Gamma Bridge", owner: "Invented Authority", contractor: "Sample Builders" },
];

describe("padNumber", () => {
  it("pads to three digits", () => {
    expect(padNumber(7)).toBe("007");
    expect(padNumber(12)).toBe("012");
    expect(padNumber(144)).toBe("144");
  });
  it("does not cut a longer number", () => {
    expect(padNumber(1234)).toBe("1234");
  });
});

describe("showBlank", () => {
  it("shows a dash for a missing or empty value and the value otherwise", () => {
    expect(showBlank(null)).toBe(BLANK);
    expect(showBlank("")).toBe(BLANK);
    expect(showBlank("  ")).toBe(BLANK);
    expect(showBlank("Example Holdings")).toBe("Example Holdings");
  });
});

describe("filterRegister", () => {
  it("returns every row for an empty or blank query", () => {
    expect(filterRegister(rows, "")).toEqual(rows);
    expect(filterRegister(rows, "   ")).toEqual(rows);
  });
  it("matches a fragment of the number, padded or not", () => {
    expect(filterRegister(rows, "007").map((r) => r.number)).toEqual([7]);
    expect(filterRegister(rows, "14").map((r) => r.number)).toEqual([144]);
    expect(filterRegister(rows, "12").map((r) => r.number)).toEqual([12]);
  });
  it("matches the name, owner and contractor, ignoring case", () => {
    expect(filterRegister(rows, "beta").map((r) => r.number)).toEqual([12]);
    expect(filterRegister(rows, "HOLDINGS").map((r) => r.number)).toEqual([7]);
    expect(filterRegister(rows, "sample b").map((r) => r.number)).toEqual([12, 144]);
  });
  it("needs every word to match somewhere in the row", () => {
    expect(filterRegister(rows, "gamma sample").map((r) => r.number)).toEqual([144]);
    expect(filterRegister(rows, "gamma holdings")).toEqual([]);
  });
  it("does not match the dash shown for a blank", () => {
    expect(filterRegister(rows, BLANK)).toEqual([]);
  });
  it("returns nothing when nothing matches", () => {
    expect(filterRegister(rows, "zzz")).toEqual([]);
  });
});

describe("showsRegisterList (ALEF-019 R-10, AC-8)", () => {
  const project = (over: Partial<{ name: string; summary: string | null; entries: { name: string }[] }> = {}) => ({
    name: "Sample Tower",
    summary: null,
    entries: [{ name: "Sample Tower" }],
    ...over,
  });

  it("hides the list for one entry with the project's own name and no summary", () => {
    expect(showsRegisterList(project())).toBe(false);
  });
  it("compares the names without case or extra spaces", () => {
    expect(showsRegisterList(project({ entries: [{ name: "  sample   TOWER " }] }))).toBe(false);
  });
  it("shows the list when there is a summary", () => {
    expect(showsRegisterList(project({ summary: "A made-up summary." }))).toBe(true);
  });
  it("shows the list for two or more entries", () => {
    expect(showsRegisterList(project({ entries: [{ name: "Sample Tower" }, { name: "Sample Tower" }] }))).toBe(true);
  });
  it("shows the list for one differently named entry", () => {
    expect(showsRegisterList(project({ entries: [{ name: "Sample Tower, Phase 2" }] }))).toBe(true);
  });
  it("never shows an empty list, even with a summary", () => {
    expect(showsRegisterList(project({ entries: [] }))).toBe(false);
    expect(showsRegisterList(project({ entries: [], summary: "A made-up summary." }))).toBe(false);
  });
});
