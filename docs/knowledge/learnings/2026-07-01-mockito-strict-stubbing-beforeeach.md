tags: [testing, mockito]
PITFALL-008 (legacy dup id, from docs/LEARNINGS.md): Mockito strict stubbing throws UnnecessaryStubbingException when a test exits before a stubbed call. Feature 011.
- Symptom: `when(redisTemplate.opsForValue()).thenReturn(valueOps)` in `@BeforeEach` failed the honeypot test, which exits `LeadService.submit()` before Redis is touched. `MockitoExtension` is strict by default.
- Fix: per-test helpers (`stubRateOk()`, `stubRateBreach()`) called only by tests that reach Redis; early-exit tests assert `verify(redisTemplate, never()).opsForValue()`.
- Rule: never stub in `@BeforeEach` unless every test in the class unconditionally reaches that call.
