/// <reference types="vite/client" />

// Types for the variables in client/.env, so import.meta.env.VITE_... autocompletes.
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  /** Where the Express API lives. Empty in development (Vite forwards /api). */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
