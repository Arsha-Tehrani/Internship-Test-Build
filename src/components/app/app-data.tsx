import { unstable_rethrow } from "next/navigation";
import { loadAppData } from "@/lib/data/server";
import type { AppData as Data } from "@/lib/data/contract";
import { DealsProvider } from "./deals-provider";
import { ReloadButton } from "./reload-button";
import { SaveStatus } from "./save-status";
import { SiteNav } from "./site-nav";
import { Message } from "./states";
import { ThemeToggle } from "./theme";

async function load(): Promise<Data | null> {
  try {
    return await loadAppData();
  } catch (error) {
    // Next.js uses errors as signals, for example to mark a page as per visitor.
    unstable_rethrow(error);
    // Name only: a database error message can include connection details.
    console.error("Could not load app data:", error instanceof Error ? error.name : "unknown error");
    return null;
  }
}

/** Loads the houses and this visitor's changes once, then every page works from that. */
export async function AppData({ brand, children }: { brand: React.ReactNode; children: React.ReactNode }) {
  const data = await load();
  if (!data) {
    return (
      <main id="main" className="px-4 py-16">
        <Message heading="h1" title="We couldn't load the houses" action={<ReloadButton />}>
          Your saved changes are safe. Check your connection and try again.
        </Message>
      </main>
    );
  }
  return (
    <DealsProvider initial={data}>
      <div className="sticky top-0 z-10 border-b bg-card">
        <div className="mx-auto flex h-(--header) max-w-6xl items-center gap-4 px-4">
          {brand}
          <div className="-mr-2 ml-auto flex items-center gap-2 md:order-last md:ml-0">
            <SaveStatus />
            <ThemeToggle />
          </div>
          <div className="md:ml-auto">
            <SiteNav />
          </div>
        </div>
      </div>
      <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 pt-3 pb-6 outline-none md:pt-6">
        {children}
      </main>
    </DealsProvider>
  );
}
