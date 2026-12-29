tags: [web, isr, infra]
PITFALL-007: ISR requires API at build time; force-dynamic is correct for Docker Compose (2026-06-24)
- What happened: Architecture spec prescribed ISR (revalidate=60) for the portfolio pages. In the Docker Compose setup, the web image is built before the api container starts, so any build-time API fetch (ISR initial render or generateStaticParams) fails and breaks the Docker build.
- Takeaway: force-dynamic is the correct rendering strategy when the API is not available at build time. Document the deviation rather than fighting the build order.
- How to apply: Keep `export const dynamic = "force-dynamic"` on both portfolio pages. Switch to ISR only if the deployment model guarantees API availability at build time.
