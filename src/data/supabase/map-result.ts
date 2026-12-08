import type { PostgrestError } from "@supabase/supabase-js";

/**
 * Turns a Supabase query result into domain objects, or throws.
 * Errors leaving the data layer carry only a short message. The original error
 * (SQL details, or the zod issue with the offending row) stays in `cause`,
 * for server logs only.
 */
export function mapRows<Row, T>(
  what: string,
  result: { data: Row[] | null; error: PostgrestError | null },
  toDomain: (row: Row) => T,
): T[] {
  if (result.error) {
    throw new Error(`Could not load ${what}`, { cause: result.error });
  }
  try {
    return (result.data ?? []).map(toDomain);
  } catch (cause) {
    throw new Error(`Invalid ${what} data`, { cause });
  }
}

/** Same as mapRows, for a query that returns one row or none (`.maybeSingle()`). */
export function mapRow<Row, T>(
  what: string,
  result: { data: Row | null; error: PostgrestError | null },
  toDomain: (row: Row) => T,
): T | null {
  const rows = result.data === null ? [] : [result.data];
  return mapRows(what, { data: rows, error: result.error }, toDomain)[0] ?? null;
}
