/**
 * Small SQL-facing helpers shared by the routers.
 */

/**
 * Turns a user-supplied search term into a `LIKE`/`ILIKE` pattern that matches
 * literally.
 *
 * Interpolating the term straight into `%…%` is not an injection risk — drizzle
 * parameterises it — but `%`, `_` and `\` are *pattern* metacharacters, so
 * searching for "100%" would match every row and "a_b" would match "axb".
 * Postgres uses `\` as the default LIKE escape character.
 */
export function likePattern(term: string) {
  return `%${term.replace(/[\\%_]/g, (character) => `\\${character}`)}%`
}

/**
 * True for a Postgres unique-violation (SQLSTATE 23505) on a named constraint.
 *
 * Letting the database be the arbiter of uniqueness is the only race-free
 * option: a `SELECT` before an `INSERT` can always be overtaken between the two
 * statements.
 *
 * The cause chain is walked because drizzle wraps driver failures in a
 * `DrizzleQueryError` — the pg `DatabaseError` carrying `code`/`constraint` is
 * nested inside it, so checking only the top-level error silently never matches.
 */
export function isUniqueViolation(error: unknown, constraint: string) {
  let current: unknown = error

  for (let depth = 0; current !== null && current !== undefined && depth < 5; depth += 1) {
    if (typeof current !== 'object') return false
    const candidate = current as { code?: unknown; constraint?: unknown; cause?: unknown }
    if (candidate.code === '23505' && candidate.constraint === constraint) return true
    current = candidate.cause
  }

  return false
}
