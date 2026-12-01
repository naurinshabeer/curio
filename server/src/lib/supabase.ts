import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "../config/env.js";

// The server never keeps its own login session: every request brings the user's token.
const serverAuthOptions = {
  persistSession: false,
  autoRefreshToken: false,
  detectSessionInUrl: false,
} as const;

/**
 * Used only to *verify* tokens. getClaims() checks the token's signature
 * (locally, using Supabase's public keys, when the project uses asymmetric
 * signing keys; otherwise by asking Supabase Auth).
 */
export const authVerifier = createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
  auth: serverAuthOptions,
});

/**
 * A database client that acts *as the logged-in user*.
 * Supabase forwards the user's token to Postgres, so `auth.uid()` in our RLS
 * policies is that user's id and every query only sees their rows.
 * Created per request: never share one user's client with another request.
 */
export function createUserClient(accessToken: string): SupabaseClient {
  return createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    auth: serverAuthOptions,
    accessToken: async () => accessToken,
  });
}
