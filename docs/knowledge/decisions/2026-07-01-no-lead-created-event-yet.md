tags: [redis, worker, lead]
DEC-018: 011 persists contact leads but does NOT emit `lead.created` or build the worker consumer (2026-07-01)
- Context: `ARCHITECTURE.md` constraint 4 / DEC-004 route lead side effects (email notification, etc.) through Redis Streams to the worker with a retry/dead-letter bar.
- Decision: 011's minimal correct slice is a durable persisted row — never lost. Event emission and the worker consumer belong with 001/lead-delivery where the reliability bar lives, not this low-risk content feature.
- Why: Over-building in 011 would duplicate hardening 001 owns. Fire-and-forget email from the request thread violates constraint 4. A persisted row is the durable source of truth; a human reads new `lead` rows directly until 001 lands.
- Consequences: A contact-form lead is persisted but not yet notified until 001 lands. The gap is explicit and visible; the row is never lost.
- Options considered (dev log): publish to an unconsumed stream rejected (operational noise); synchronous Resend email rejected (deploy-only `RESEND_API_KEY` breaks local demo).
