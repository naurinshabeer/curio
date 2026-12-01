import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { isProduction } from "../config/env.js";
import { HttpError } from "../utils/httpError.js";

/** Any request that didn't match a route ends up here. */
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(HttpError.notFound(`No route for ${req.method} ${req.path}`));
};

/**
 * The single place where errors become HTTP responses.
 * Express recognises error middleware by its four arguments.
 */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: "validation_error",
        message: "The request data is invalid.",
        issues: err.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
      },
    });
    return;
  }

  // Unknown error: log the details, but don't leak internals to the client.
  console.error(err);
  res.status(500).json({
    error: {
      code: "internal_error",
      message: isProduction ? "Something went wrong on the server." : String(err?.message ?? err),
    },
  });
};
