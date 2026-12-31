import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { AppData } from "@/components/app/app-data";
import { PageLoading } from "@/components/app/states";
import { ThemeScript } from "@/components/app/theme";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Deal Ranker", template: "%s | Deal Ranker" },
  description: "Ranks houses by how good a deal they are, so you know where to look first.",
};

export const viewport: Viewport = { themeColor: "#f7f8fa" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The script below can add "dark" before React starts.
    <html lang="en" suppressHydrationWarning className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
        <ThemeScript />
        <a
          href="#main"
          className="sr-only z-30 rounded-lg bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Skip to content
        </a>
        <Suspense
          fallback={
            <div className="mx-auto max-w-6xl px-4 py-6">
              <PageLoading />
            </div>
          }
        >
          <AppData
            brand={
              <Link href="/" className="flex h-11 items-center rounded-lg text-lg font-semibold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring">
                Deal Ranker
              </Link>
            }
          >
            {children}
          </AppData>
        </Suspense>
      </body>
    </html>
  );
}
