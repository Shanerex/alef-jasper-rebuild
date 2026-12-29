tags: [trust, web]
DEC-015: One composed GET /api/trust/overview endpoint (2026-06-24)
- Context: The Trust Layer is one logical page block with three sub-sections (stats, client/contractor strip, capability badges).
- Decision: One composed endpoint mixes stored editorial content from `trust_content` with live project aggregates, rather than several granular endpoints.
- Why: One fetch keeps `web` integration and ISR revalidation simple. The synthesized marquee count means F5-AC1 is satisfied without hand-syncing a number. Does not preclude F012 reuse — F012 edits the underlying rows and the change surfaces on next read.
- Consequences: Single round-trip for the whole block. If a future feature needs just one slice, a granular endpoint can be added without breaking this one.
