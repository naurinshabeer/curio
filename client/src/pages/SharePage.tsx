import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { findSharedUrl } from "@/lib/share";
import { useUi } from "@/state/UiContext";

/**
 * The page Android opens when you pick Curio in the Share menu.
 * It finds the link, opens the Save dialog with it filled in, and replaces
 * itself with the library, so pressing Back doesn't come back here.
 */
export function SharePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { startSave, showToast } = useUi();
  const handled = useRef(false); // React runs effects twice in development; share only once

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    const url = findSharedUrl(new URLSearchParams(location.search));
    if (url) startSave(url);
    else showToast("That share didn't include a link.");
    navigate("/", { replace: true });
  }, [location.search, navigate, startSave, showToast]);

  return null; // nothing to show: we leave for the library straight away
}
