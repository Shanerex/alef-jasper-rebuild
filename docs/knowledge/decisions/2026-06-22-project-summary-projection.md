tags: [data, web]
DEC-011: Public list uses summary projection; full record only on detail (2026-06-22)
- Context: The portfolio list page and marquee strip only need card-level fields, not the full project record.
- Decision: `GET /api/projects` returns a summary projection (slug, name, sector, country, status, image, location, featurable). Full record only on `GET /api/projects/{slug}`.
- Why: Keeps the list/marquee payload small and lets client-side filtering load the whole catalogue cheaply. Alternative rejected: returning full records in the list (larger payload, leaks detail-only fields).
- Consequences: Two DTO shapes in the API layer. Summary fields must stay in sync with card UI needs.
