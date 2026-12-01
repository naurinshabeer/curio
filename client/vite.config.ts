import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";

// When deployed, the server and the app are built together and share one set of settings.
// Reuse the server's Supabase values so they only have to be entered once. (Both are
// public by design: the publishable key only works together with Row Level Security.)
// (Only when set: assigning undefined to process.env would store the text "undefined".)
for (const name of ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"]) {
  const value = process.env[name];
  if (value && !process.env[`VITE_${name}`]) process.env[`VITE_${name}`] = value;
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // Lets us write `import x from "@/lib/x"` instead of "../../lib/x"
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    // During development, the browser calls /api/... on the Vite dev server,
    // and Vite forwards it to Express. Same origin = no CORS headaches locally.
    proxy: {
      "/api": "http://localhost:4000",
    },
  },
});
