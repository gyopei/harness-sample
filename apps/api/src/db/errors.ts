import { DrizzleQueryError } from "drizzle-orm";
import pg from "pg";

/** DB のエラーが、constraint の一意制約に反したものかを返す。 */
export function isUniqueViolation(error: unknown, constraint: string): boolean {
  const cause = error instanceof DrizzleQueryError ? error.cause : error;
  return (
    cause instanceof pg.DatabaseError &&
    cause.code === "23505" &&
    cause.constraint === constraint
  );
}
