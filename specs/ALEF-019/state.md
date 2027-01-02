---
feature: ALEF-019
phase: done
status: approved
g1: approved:Shanerex:2027-01-02
g2: approved:Shanerex:2027-01-02
g3: approved:Shanerex:2027-01-02
bump: none
next: open a PR; a human merges
---
# State: ALEF-019

## Log
<!-- Append one line per event: YYYY-MM-DD phase: what happened. -->
- 2027-01-01 intake: feature created
- 2027-01-01 intake: answers below come from the redesign plan and the mockups, both approved by Shanerex on 2027-01-01
- 2027-01-01 intake: why: the site looks basic next to ALEF's own company book. The hero crops its photo and breaks the heading over 7 lines, inner pages open with an empty band, all projects look equal, and the home page hides the jobs, clients and offices
- 2027-01-01 intake: who: Gulf contractors deciding whether to request a quote, and ALEF staff presenting the site on large screens
- 2027-01-01 intake: done-when: every public page matches the approved landmark look at 390, 768, 1440 and 1920px; tests, build, e2e and the ALEF-016 budgets pass
- 2027-01-01 intake: fixed: fonts, colours, logos, 4px corners, accessibility rules, quote form behaviour, `alef-jasper.css` unedited, no new client code (invariant 11), no schema change
- 2027-01-01 intake: look: full-width photo over a navy band; home project index whose photo changes on hover or focus (CSS only, stacked on touch); live counts of jobs, clients and offices; projects in rows of two and three; next project link; history timeline; ruled service rows; team four per row; short page headings; "Request a quote" first in the hero
- 2027-01-01 intake: motion: expressive (human chose it over restrained): opening sequence and CSS scroll reveals; text never fades; off for reduced motion; cut an effect before missing a budget
- 2027-01-01 intake: reference: approved mockups in the ignored `docs/content/mockups/ALEF-019/` (home, project, project-2, services, redesign.css). Their process and software sections belong to ALEF-020
- 2027-01-01 intake: out: drawings on the site, work process, software, capacity and office photo (ALEF-020, needs a migration), dark theme, Arabic
- 2027-01-01 intake: human PR needed: DESIGN_SYSTEM.md rules on hero split, three per row, uppercase labels and motion
- 2027-01-02 requirements: pm wrote requirements.md; at g1 Shanerex asked for a second design pass (visual hierarchy, 8-point grid, type scale, full-bleed hero, ambient light), reviewed the new mockups (same ignored folder, redesign.css) and pm folded them in (19 R, 21 AC); g1 approved by Shanerex
- 2027-01-02 plan: architect drafted plan.md and tasks.md (17 tasks). Q-1 answered by Shanerex: body 18/28 and lead 20/32 from 48rem, so the ALEF-016 zoom check stays unchanged; R-2 updated to match; g2 approved by Shanerex, build started
- 2027-01-02 build: rx:dev finished T-1 to T-17; its five gates pass (297 unit, 275 e2e, 12 of 12 budgets). Hero photo size on phones cut to 100vw under R-16. One e2e test (featured projects count) was flaky
- 2027-01-02 verify: qa and security fail (fix loop 1 of 2). SEC-1 team photo credit, SEC-2 slow date match, AC-4/AC-19 stale home page after a save (race from ALEF-016). Shanerex chose to fix the race in ALEF-019: a second refresh a few seconds after each save in web/src/cms/refresh.ts. Fix loop 1 done; both pass in round 2, review.md final
- 2027-01-02 verify: g3 approved by Shanerex, bump none; decisions and learnings written, rx-check done green, feature done
