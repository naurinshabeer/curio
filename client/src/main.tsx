import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import App from "./App";
import "./index.css";
import { isSupabaseConfigured } from "./lib/supabase";
import { SetupNeeded } from "./pages/SetupNeeded";
import { AuthProvider } from "./state/AuthContext";
import { UiProvider } from "./state/UiContext";

// The service worker (public/sw.js) makes Curio installable on phones.
// Only in production builds: during development it would cache files you're editing.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((err) => console.warn("Service worker failed to register", err));
  });
}

// Providers, outermost first: routing -> who is logged in -> UI state -> the app.
// The library data provider lives inside RequireAuth, so it only loads once someone is logged in.
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {isSupabaseConfigured ? (
      <BrowserRouter>
        <AuthProvider>
          <UiProvider>
            <App />
          </UiProvider>
        </AuthProvider>
      </BrowserRouter>
    ) : (
      <SetupNeeded />
    )}
  </StrictMode>,
);
