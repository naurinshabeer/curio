/**
 * An error that knows which HTTP status it should produce.
 * Throw it from anywhere in a request handler; the error middleware turns it
 * into a consistent JSON response: { error: { code, message } }.
 */
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }

  static badRequest(message: string, code = "bad_request") {
    return new HttpError(400, code, message);
  }

  static unauthorized(message = "You need to log in.", code = "unauthorized") {
    return new HttpError(401, code, message);
  }

  static notFound(message = "Not found", code = "not_found") {
    return new HttpError(404, code, message);
  }

  static conflict(message: string, code = "conflict") {
    return new HttpError(409, code, message);
  }
}
