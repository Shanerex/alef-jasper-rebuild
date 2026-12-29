tags: [infra]
PITFALL-005: Local JDK version vs Docker JDK version mismatch (2026-06-22)
- What happened: The pom.xml targeted Java 21 but the local machine has JDK 17. Compilation failed locally even though the Docker build (JDK 21) would succeed.
- Takeaway: Set the Maven java.version to match the local JDK for local dev. The Dockerfile's JDK version is independent. Document the requirement.
- How to apply: pom.xml uses java.version=17 for local compat; Dockerfile uses eclipse-temurin:21.
