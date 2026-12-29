tags: [redis, worker, infra]
DEC-004: Event-driven side effects via Redis Streams (2026-06-18)
- Context: Lead capture must notify the team and embedding must refresh, but neither can block the chat response.
- Decision: api writes the lead then emits lead.created to a Redis Stream and returns. A worker consumes it. Content changes emit kb.changed for re-embedding.
- Why: Keeps the chat snappy; decouples slow side effects; demonstrates an event-driven pattern worth learning.
- Consequences: Redis serves three roles (streams, cache, rate limit). A worker process exists from day one.
