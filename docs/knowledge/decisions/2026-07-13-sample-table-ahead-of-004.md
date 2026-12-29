tags: [data, admin]
DEC-023: Feature 012 materializes the `sample` table ahead of feature 004 (2026-07-13)
- Context: F12-AC16..AC19 (Samples CRUD) need a write target, but feature 004 (the public Sample Explorer that reads samples) is unbuilt.
- Decision: 012 creates the `sample` table now (Flyway V12 DDL, optional V13 seed), matching the `ARCHITECTURE.md` shape, so 004's public gated read attaches later with zero schema churn.
- Why: Same table-ahead-of-consumer pattern as DEC-020 (team) and DEC-013 (`trust_content`). Blocking Samples CRUD on 004 shipping first would needlessly couple a content-management feature to an unscheduled read feature. Rejected: block Samples CRUD on 004 first.
- Consequences: The `sample` table exists from 012; 004 adds only its public gated read path later.
