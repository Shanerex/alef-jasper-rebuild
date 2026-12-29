tags: [llm, upload, security]
DEC-005: Confidential uploads never touch a data-training model tier (2026-06-18)
- Context: Feature 010 wants the assistant to read uploaded tender PDFs.
- Decision: Uploads are processed only by a paid or private model. Never a free tier that trains on submitted data.
- Why: Client tender documents are confidential, especially in the GCC market. A privacy breach would end the relationship.
- Consequences: Feature 010 is gated on a paid/private model and is phase 2.
