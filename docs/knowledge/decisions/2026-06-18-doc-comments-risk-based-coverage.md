tags: [process, testing]
DEC-006: Doc comment on every function; coverage is risk-based (2026-06-18)
- Context: The site is a solo build but may become the primary production site. Question was how much process rigor to apply.
- Decision: Keep "doc comment on every function" at full strength, focused on intent and gotchas. Make test coverage risk-based (heavy on RFQ capture, agent tools, event consumer, auth) rather than a uniform 80% floor with a test class per layer. Drop version-bump-per-feature; tag releases on deploy.
- Why: Production-readiness is a property of the artifact, not uniform process. Comments serve future maintainers and future-self; a uniform coverage floor spreads effort evenly when risk is concentrated.
- Consequences: Faster solo progress. If the brother adopts it for production, ratcheting coverage up on already-clean code is cheap.
