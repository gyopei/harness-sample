import { DrizzleQueryError } from "drizzle-orm";
import pg from "pg";

// PostgreSQL のエラーコード（SQLSTATE）の unique_violation: https://www.postgresql.org/docs/current/errcodes-appendix.html
const uniqueViolation = "23505";

/** DB のエラーが、constraint の一意制約に反したものかを返す。 */
export function isUniqueViolation(error: unknown, constraint: string): boolean {
  const cause = error instanceof DrizzleQueryError ? error.cause : error;
  return (
    cause instanceof pg.DatabaseError &&
    cause.code === uniqueViolation &&
    cause.constraint === constraint
  );
}
