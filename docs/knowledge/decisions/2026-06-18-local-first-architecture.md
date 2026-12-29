tags: [infra]
DEC-001: Local-first, ambitious architecture over a minimal brochure (2026-06-18)
- Context: Cost must be near zero for the business, but the demo runs locally and the project doubles as a learning and portfolio vehicle. An earlier single-Next.js design was correct on cost but uninteresting.
- Decision: Build the full multi-container, event-driven system and run it locally via Docker Compose. Keep a cheap, non-GCP deploy ladder (Cloudflare Pages, Render/Railway, Neon, Qdrant Cloud, Upstash) for later.
- Why: Local demo is free regardless of ambition. The richer system is the point of the exercise and keeps the door open to becoming the primary site.
- Consequences: More moving parts than a brochure needs, accepted deliberately. Deploy cost stays near zero, with realistic ~$5/mo for an always-warm JVM service if it goes live.
