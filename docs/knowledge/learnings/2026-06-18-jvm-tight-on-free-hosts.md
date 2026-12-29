tags: [infra, deploy]
PITFALL-003: JVM services are tight on tiny free hosts (2026-06-18)
- What happened: Free deploy tiers (e.g. Render free at 512MB) are cramped for a Spring Boot service, with cold starts on top.
- Takeaway: Budget ~$5/mo for an always-warm service, or build a GraalVM native image for low memory and fast startup.
