import { Navigate, Route, Routes } from "react-router";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AskPage } from "@/pages/AskPage";
import { AuthPage } from "@/pages/AuthPage";
import { CollectionsPage } from "@/pages/CollectionsPage";
import { LibraryPage } from "@/pages/LibraryPage";
import { SharePage } from "@/pages/SharePage";

/**
 * URL map. Every view has its own address, so the browser back button,
 * bookmarks and (later) the installed phone app all behave as expected.
 */
export default function App() {
  return (
    <Routes>
      {/* Public pages */}
      <Route path="login" element={<AuthPage mode="login" />} />
      <Route path="signup" element={<AuthPage mode="signup" />} />

      {/* Everything else needs a logged-in user */}
      <Route element={<RequireAuth />}>
        <Route index element={<LibraryPage scope="all" />} />
        <Route path="favourites" element={<LibraryPage scope="favourites" />} />
        <Route path="unsorted" element={<LibraryPage scope="unsorted" />} />
        <Route path="archived" element={<LibraryPage scope="archived" />} />
        <Route path="collections" element={<CollectionsPage />} />
        <Route path="collections/:collectionId" element={<LibraryPage scope="collection" />} />
        <Route path="ask" element={<AskPage />} />
        <Route path="share" element={<SharePage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
