tags: [web, data]
DEC-016: Services/specializations content is static frontend content, not an API/table (2026-07-01)
- Context: The Services page (F11-AC5) lists 8 specializations as marketing copy. No filtering, aggregation, or per-row identity. 011 does not edit them; 012 could.
- Decision: A typed constant in the frontend (`web/src/lib/content/services.ts`). Software badges shown on Services come from 005's `getTrustOverview()` endpoint, not a static re-list (no duplication).
- Why: Fixed marketing copy with no query/filter surface and no 011-scope edit consumer — a table+migration+endpoint+fetch would be heavier than the code it describes. Contrast `trust_content` (012 edits it, stats recur) and `office` (012 edits it, multi-valued structured data). If 012 later wants to edit specializations, it can promote them to a `trust_content`-style table (reversible, additive).
- Consequences: Services ships static; software badges depend on 005's endpoint. The 7-tool software list becomes accurate once the 005-seed forward migration (V11) lands.
- Options considered (dev log): DB table + GET /api/services rejected (overhead for immutable copy, five artefacts); external CMS out of scope for local demo.
