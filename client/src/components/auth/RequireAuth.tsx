import { Navigate, useLocation } from "react-router";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/state/AuthContext";
import { LibraryProvider } from "@/state/LibraryContext";

/**
 * Wraps every page that needs a logged-in user.
 * Logged out -> sent to /login (remembering where you were going, including
 * ?url=... when a link was shared from another app before you logged in).
 * Logged in -> the app, with that user's library loaded.
 */
export function RequireAuth() {
  const { session, user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Splash />;
  if (!session || !user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;

  // key={user.id}: if a different person logs in, the library state starts fresh
  return (
    <LibraryProvider key={user.id}>
      <AppShell />
    </LibraryProvider>
  );
}

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center" aria-busy="true" aria-label="Loading">
      <div className="brutal-sm -rotate-3 animate-pulse rounded-[10px] bg-marigold px-4 pb-1.5 pt-2.5">
        <span className="headline text-[40px]">Curio</span>
      </div>
    </div>
  );
}
