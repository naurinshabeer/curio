import { createClient } from "@supabase/supabase-js";

/**
 * The browser's Supabase client, used ONLY for authentication
 * (sign up, log in, log out, keeping the session fresh).
 * All data goes through our Express API instead.
 *
 * Vite exposes env variables that start with VITE_ to the browser.
 * Both of these are public by design. Never put a secret key in a VITE_ variable.
 */
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(url && key);

export const supabase = createClient(url ?? "http://localhost", key ?? "missing", {
  auth: {
    persistSession: true, // stay logged in across reloads (stored in localStorage)
    autoRefreshToken: true, // swap the short-lived access token for a new one before it expires
    detectSessionInUrl: true, // finish logging in when you click the email confirmation link
  },
});
