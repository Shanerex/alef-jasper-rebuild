tags: [nextjs, caching, testing]
Next 16.5 stamps a cached page with the time its build ended. A build that read old data before `revalidatePath` and ended after it counts as fresh, so the old page stays until the next refresh.
It looked like a flaky e2e test. The sign: the database holds the new value while the page answers `x-nextjs-cache: HIT` with the old one.
`web/e2e/refresh-race.spec.ts` only catches it by luck of timing; do not read a pass as proof.
