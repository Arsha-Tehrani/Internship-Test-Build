import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoading } from "@/components/app/states";
import { Compare } from "@/components/compare/compare";

export const metadata: Metadata = { title: "Compare" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Compare />
    </Suspense>
  );
}
