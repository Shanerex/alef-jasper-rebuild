---
feature: ALEF-017
phase: done
status: approved
g1: approved:Shanerex:2027-01-01
g2: approved:Shanerex:2027-01-01
g3: approved:Shanerex:2027-01-01
bump: none
next: open a PR; a human merges
---
# State: ALEF-017

## Log
<!-- Append one line per event: YYYY-MM-DD phase: what happened. -->
- 2027-01-01 intake to plan: intake (why, who, done-when from docs/roadmap.md), requirements and plan finalized after human answers; G1 and G2 approved by Shanerex (see g1, g2)
- 2027-01-01 build: T-1 to T-15 and T-23 done; npm test 218 passed, tsc clean, build ok, e2e 149 passed (own test database)
- 2027-01-01 build: T-16 to T-22 done: leads exported and checked (2 rows both ways, ~/alef-exports/leads-2027-01-01.csv, outside the repo); old stack removed; human said "Proceed" to the drop; `alef` dropped with alef_cms counts unchanged; fresh-checkout run of the README passed
- 2027-01-01 verify: qa and security passed with no blockers; the human chose bump none and had S-1 to S-8 fixed before g3 (g3 not given), with two re-reviews in between; findings and results are in review.md
- 2027-01-01 verify: dev fixed S-9 and S-11 (after() only for accepted resets and for their own job and email; body cap and 254-character address cap); S-10 added to the ALEF-018 list in docs/TODO.md; npm test 245, tsc, build, e2e 149 pass
- 2027-01-01 verify: dev fixed a regression from S-11: the admin forgot-password form posts multipart (`_payload`), now parsed after the size cap; e2e drives /admin/forgot; npm test 252, tsc, build, e2e 151 pass
- 2027-01-01 verify: round 4 security pass, S-9 and S-11 fixed, nothing new; npm test 253, tsc, e2e 151 pass; awaiting g3
- 2027-01-01 verify: human tried the quote form on the dev site, then approved g3; bump stays none (chosen earlier)
- 2027-01-01 close: 3 decisions and 2 learnings written; rx-check done green (tests and tsc included)
