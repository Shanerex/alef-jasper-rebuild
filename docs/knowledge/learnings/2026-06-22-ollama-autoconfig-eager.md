tags: [llm, testing]
PITFALL-006: Spring AI Ollama auto-configuration starts eagerly (2026-06-22)
- What happened: Including the spring-ai-ollama-spring-boot-starter dependency causes auto-configuration to attempt Ollama connection on startup, even when no AI feature is active. Tests need explicit exclusion of OllamaAutoConfiguration.
- Takeaway: Exclude Spring AI auto-configuration in test profiles when the AI stack is not under test.
- How to apply: application-test.yml uses spring.autoconfigure.exclude to disable OllamaAutoConfiguration.
