tags: [testing, redis, spring]
PITFALL-009 (legacy dup id, from docs/LEARNINGS.md): Redis AutoConfiguration fails every Spring context test when no Redis server runs. Feature 011.
- Symptom: after adding `spring-boot-starter-data-redis`, all `@SpringBootTest`/`@WebMvcTest` contexts fail with `Connection refused localhost:6379`.
- Fix: `api/src/test/resources/application-test.yml` excludes `org.springframework.boot.autoconfigure.data.redis.RedisAutoConfiguration` and `...RedisRepositoriesAutoConfiguration` under `spring.autoconfigure.exclude`. Applies to every test via `@ActiveProfiles("test")`; Mockito-only tests (e.g. `LeadServiceTest`) never load the bean.
- Rule: whenever a new infrastructure autoconfiguration lands (Redis, Kafka, RabbitMQ...), add its exclusion to `application-test.yml` at once unless tests provision it via Testcontainers.
