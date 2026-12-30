import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoading } from "@/components/app/states";
import { DealsPage } from "@/components/deals/deals-page";

// The "%s | Deal Ranker" template in the layout does not reach a page in the same folder.
export const metadata: Metadata = { title: { absolute: "Deals | Deal Ranker" } };

export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <DealsPage />
    </Suspense>
  );
}
