/**
 * Describes an error for the log without anything the visitor typed (S-3). A database error from
 * the driver carries the failing row, the SQL and its parameters, in its message, its `detail`,
 * its `query`/`params` and its nested `cause`, so logging the error object writes the visitor's
 * name, email, phone and message to the host's logs. This keeps only what identifies the failure:
 * each level's error name, its `code` (for example Postgres `23514`), and the schema names the
 * driver reports (`table`, `column`, `constraint`), walking down `cause` to a fixed depth.
 * Gotcha: messages are left out on purpose, since a message such as "invalid input syntax for
 * type integer" can quote the value.
 */
export function describeError(error: unknown): { causes: Record<string, string>[] } {
  const causes: Record<string, string>[] = [];
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current && typeof current === "object"; depth++) {
    const e = current as Record<string, unknown>;
    const level: Record<string, string> = {};
    for (const key of ["name", "code", "table", "column", "constraint", "severity"]) {
      if (typeof e[key] === "string" || typeof e[key] === "number") level[key] = String(e[key]).slice(0, 100);
    }
    causes.push(level);
    current = e.cause;
  }
  return { causes };
}
