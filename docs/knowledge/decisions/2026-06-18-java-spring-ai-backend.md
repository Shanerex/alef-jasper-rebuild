tags: [infra, llm]
DEC-002: Backend is Java + Spring AI (2026-06-18)
- Context: The owner is a strong Java/Spring engineer who wants to learn AI capability in his own language, and explicitly opened the stack choice.
- Decision: Spring Boot 4 + Spring AI for the API and the concierge. Concierge built from ChatClient, @Tool beans, and advisors (RAG, memory, guardrails) rather than a graph library.
- Why: Spring AI is mature (20+ providers incl. Ollama and Anthropic, vector stores incl. Qdrant and PGVector, tool calling, RAG advisors). Learning lands in the strongest language and makes a rarer, more differentiating portfolio piece. The only Python-only gap (LangGraph) is not needed for a few-turn RFQ gatherer.
- Consequences: Polyglot repo (TS web, Java api). JVM memory matters on tiny free deploy tiers; GraalVM native image is the lever if needed.
