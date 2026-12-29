tags: [trust, data, architecture]
PITFALL-008 (legacy dup id, from root LEARNINGS.md; source said 2025-06-25, a typo for 2026): Cross-package repository usage for derived trust data. Feature 005.
- The trust service derives client/contractor names and the marquee project count from `project`, owned by `com.alef.api.portfolio`. Instead of duplicating the repository or adding a query service, three methods were added to `ProjectRepository`: `findDistinctClients()`, `findDistinctMainContractors()`, `countByFeaturableTrue()`; trust depends on it directly.
- Trade-off: single source of truth for project data access, but a cross-package dependency. Restructuring the portfolio package means updating the trust service too.
