import { Outlet } from "react-router";
import { AiBackfill } from "@/components/ai/AiBackfill";
import { CollectionDialog } from "@/components/collections/CollectionDialog";
import { LinkDetail } from "@/components/library/LinkDetail";
import { SaveLinkDialog } from "@/components/save/SaveLinkDialog";
import { Toast } from "@/components/ui/Toast";
import { BottomNav } from "./BottomNav";
import { TopBar } from "./TopBar";

/** The frame around every page: top bar, page content, phone nav, and the global dialogs. */
export function AppShell() {
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-[1400px] px-3 pb-28 pt-6 sm:px-8 sm:pt-10 md:pb-16">
        <Outlet />
      </main>
      <BottomNav />
      <LinkDetail />
      <SaveLinkDialog />
      <CollectionDialog />
      <Toast />
      <AiBackfill />
    </>
  );
}
