import type { Request, RequestHandler } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { authVerifier, createUserClient } from "../lib/supabase.js";
import { HttpError } from "../utils/httpError.js";

export interface AuthContext {
  userId: string;
  db: SupabaseClient; // database client acting as this user
}

/**
 * Protects a route: the request must carry `Authorization: Bearer <access token>`
 * from Supabase Auth. On success, `req.auth` holds the user's id and a database
 * client scoped to them.
 *
 * Express 5 forwards errors thrown in async middleware to the error handler,
 * so throwing an HttpError here is enough to send a 401.
 */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const header = req.get("authorization") ?? "";
  const token = /^Bearer\s+(.+)$/i.exec(header)?.[1];
  if (!token) throw HttpError.unauthorized("You need to log in.");

  const { data, error } = await authVerifier.auth.getClaims(token);
  const userId = data?.claims?.sub;
  if (error || !userId) throw HttpError.unauthorized("Your session has expired. Log in again.");

  req.auth = { userId, db: createUserClient(token) };
  next();
};

/** For handlers behind requireAuth: returns req.auth, or fails loudly if the middleware is missing. */
export function getAuth(req: Request): AuthContext {
  if (!req.auth) throw new Error("getAuth() used on a route without requireAuth");
  return req.auth;
}
