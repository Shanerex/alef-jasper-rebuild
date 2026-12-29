tags: [data, hibernate, postgres]
PITFALL-010 (legacy dup id, from docs/LEARNINGS.md): Hibernate 6 maps Postgres TEXT[] to List<String> only with @JdbcTypeCode(SqlTypes.ARRAY). Feature 011.
- Symptom: `OfficeEntity.addressLines` / `phones` (`TEXT[]`) did not map with `@Column` alone.
- Fix: both annotations together, as in `ProjectEntity.scope`: `@JdbcTypeCode(SqlTypes.ARRAY)` plus `@Column(name = "address_lines", columnDefinition = "text[]", nullable = false)`.
- Rule: copy this two-annotation pattern for every new `TEXT[]` column. Controller slice tests mock the service, so they don't exercise the array read; add a DB integration test if that path is high-risk.
