tags: [data, lead]
DEC-017: The `lead` table is created in 011 with only the contact-form column subset, extended additively by 001 (2026-07-01)
- Context: `ARCHITECTURE.md` defines a broad `lead` entity with RFQ-specific columns (tonnage, scope[], attachment_ref, conversation_ref, etc.) that have no consumer until 001.
- Decision: 011 creates `{id, created_at, source, name, email, phone, company, message}` (Flyway V10). 001 extends it with nullable RFQ-specific columns in its own migration. `source` discriminator makes it the shared lead path (F11-AC6) across all future origins.
- Why: Creating the full wide table now would be speculative (unused columns, unvalidated shape for 001). A separate `contact_message` table would violate F11-AC6's "same path as other lead sources" and force a later merge.
- Consequences: 001 adds columns additively; no structural rename or rebuild. 011's write path is minimal and correct within its scope.
- Options considered (dev log): full schema now rejected (columns have no writers yet); separate `contact_submission` table rejected (architecture uses one `lead` table).
