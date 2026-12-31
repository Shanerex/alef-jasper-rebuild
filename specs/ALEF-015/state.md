---
feature: ALEF-015
phase: done
status: approved
g1: approved:Shanerex:2026-12-30
g2: approved:Shanerex:2026-12-31
g3: approved:Shanerex:2026-12-31
bump: none
next: open a PR; a human merges
---
# State: ALEF-015

## Log
<!-- Append one line per event: YYYY-MM-DD phase: what happened. -->
- 2026-12-30 intake: feature created; why: staff cannot edit content; who: ALEF staff and developers; done-when: seeded staff user manages all content at /admin, migrations plus seed from empty Postgres, access and lockout tests, GraphQL off, old pages kept until ALEF-016
- 2026-12-30 requirements: pm draft and brief done; answers: remove old Spring-backed admin now; seed content from the company book PDF, copied to ignored `docs/content/`; `enquiries` left to ALEF-017; REST read staff-only except media
- 2026-12-30 requirements: pm finalized requirements.md (19 R, 24 AC); awaiting G1
- 2026-12-30 requirements: G1 approved by Shanerex; phase plan
- 2026-12-30 plan: architect draft and brief done; assumptions checked against Payload 3.97.0 source; answers: separate database, homepage hero + featured, re-seed skips existing content, plain-text history, node@24 via brew (default Node stays 22)
- 2026-12-30 plan: architect finalized plan.md and tasks.md (19 tasks); awaiting G2
- 2026-12-31 plan: G2 approved by Shanerex; phase build
- 2026-12-31 build: dev finished T-1..T-19; 50 tests and tsc green, build green, make up serves old pages; book prints 51 client names, AC-2 says 50 (seeded 51); see dev report
- 2026-12-31 build: dev finished T-1 to T-19; phase verify
- 2026-12-31 verify: qa pass, security pass (8 minor), merged into review.md; awaiting G3 and bump
- 2026-12-31 verify: G3 approved by Shanerex, bump none; AC-2 corrected to 51; five captions ruled not photo credits; phase close
- 2026-12-31 close: 3 decisions and 1 learning written; rx-check done green; phase done
