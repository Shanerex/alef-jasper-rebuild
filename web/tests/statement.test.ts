import { describe, expect, it } from "vitest";
import { allProjectsLabel, statementClauses } from "../src/lib/statement";

const sentence = (c: { register: number; clients: number; offices: number }) => statementClauses(c).map((x) => x.link + x.rest).join(" ");

describe("statementClauses (ALEF-019 R-6, AC-5)", () => {
  it("writes each count with its link target, digits from ten and words for one to nine", () => {
    expect(statementClauses({ register: 144, clients: 51, offices: 3 })).toEqual([
      { link: "144 jobs", rest: " on our register, for contractors across the Gulf.", href: "/register" },
      { link: "51 clients", rest: ".", href: "/about" },
      { link: "Three offices", rest: " in Dubai and India.", href: "/offices" },
    ]);
  });

  it("never writes '0 jobs' or '1 jobs': zero leaves its clause out and one is singular", () => {
    expect(sentence({ register: 1, clients: 1, offices: 1 })).toBe("One job on our register, for contractors across the Gulf. One client. One office.");
    expect(sentence({ register: 0, clients: 5, offices: 0 })).toBe("Five clients.");
    for (const c of [{ register: 0, clients: 0, offices: 2 }, { register: 1, clients: 0, offices: 0 }, { register: 10, clients: 1, offices: 0 }]) {
      expect(sentence(c)).not.toMatch(/\b0 |\b1 |\bOne jobs|\bOne clients|\bOne offices/);
    }
  });

  it("leaves out the place names when there is one office, and keeps them for two or more", () => {
    expect(sentence({ register: 0, clients: 0, offices: 1 })).toBe("One office.");
    expect(sentence({ register: 0, clients: 0, offices: 2 })).toBe("Two offices in Dubai and India.");
  });

  it("gives nothing at all when every count is zero", () => {
    expect(statementClauses({ register: 0, clients: 0, offices: 0 })).toEqual([]);
  });

  it("uses words up to nine and digits from ten", () => {
    expect(sentence({ register: 9, clients: 10, offices: 0 })).toMatch(/^Nine jobs .* 10 clients\.$/);
  });
});

describe("allProjectsLabel", () => {
  it("shows the count, with correct grammar for none and one", () => {
    expect(allProjectsLabel(20)).toBe("See all 20 projects");
    expect(allProjectsLabel(2)).toBe("See all 2 projects");
    expect(allProjectsLabel(1)).toBe("See the project");
    expect(allProjectsLabel(0)).toBe("See all projects");
  });
});
