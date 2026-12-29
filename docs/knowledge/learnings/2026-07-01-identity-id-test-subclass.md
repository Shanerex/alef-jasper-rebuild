tags: [testing, data, jpa]
PITFALL-011 (legacy dup id, from docs/LEARNINGS.md): BIGINT GENERATED ALWAYS AS IDENTITY ids have no public setter; tests use an anonymous subclass. Feature 011.
- Symptom: `LeadServiceTest` must check the returned id, but `LeadEntity` correctly has no `setId()` (the DB owns the value).
- Fix: `new LeadEntity() { @Override public Long getId() { return id; } }` returned from `when(leadRepository.save(any())).thenReturn(...)`.
- Rule: never add `setId()` to make tests easier. If many tests need it, extract a shared `TestEntityBuilders` in `src/test/java/com/alef/api/testutil/`.
