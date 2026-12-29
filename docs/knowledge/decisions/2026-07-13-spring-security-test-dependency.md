tags: [testing, security]
DEC-027: Added spring-security-test as a test-only dependency (2026-07-13, Dev, implementation choice)
- Context: architecture.md/design.md specify Spring Security + CSRF for the admin surface but do not enumerate test dependencies. Exercising the real filter chain (login, 401/403, CSRF, logout) in `AdminSecurityWebTest` needs MockMvc security test support.
- Decision: added `org.springframework.security:spring-security-test` in `test` scope only (api/pom.xml). No production dependency changes.
- Why: this is the standard, minimal way to test a Spring Security filter chain with MockMvc; omitting it would mean either no real auth-boundary tests (unacceptable given engineering-standards #3's heaviest-risk-area rule) or hand-rolling the same support.
- Consequences: none beyond a test-scope dependency. Does not affect the runtime artifact.
