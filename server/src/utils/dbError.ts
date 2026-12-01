import type { PostgrestError } from "@supabase/supabase-js";
import { HttpError } from "./httpError.js";

/**
 * Turns a database error into an HttpError with a useful status.
 * Codes: https://postgrest.org/en/stable/references/errors.html and Postgres SQLSTATEs.
 */
export function fromDbError(error: PostgrestError, notFoundMessage = "Not found"): HttpError | PostgrestError {
  switch (error.code) {
    case "PGRST116": // .single() found zero rows: missing, or hidden by RLS (same thing to us)
      return HttpError.notFound(notFoundMessage);
    case "23505": // unique_violation
      return HttpError.conflict("That already exists.");
    case "23503": // foreign_key_violation, e.g. a collection that isn't yours
      return HttpError.badRequest("That collection doesn't exist.", "invalid_reference");
    case "23514": // check_violation
      return HttpError.badRequest("Some of the data isn't valid.", "check_violation");
    case "22P02": // invalid_text_representation, e.g. a malformed uuid
      return HttpError.badRequest("Invalid id.", "invalid_id");
    default:
      return error; // unexpected: the error handler logs it and returns a 500
  }
}
