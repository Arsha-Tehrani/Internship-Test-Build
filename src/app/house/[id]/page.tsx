import type { Metadata } from "next";
import { HouseDetail } from "@/components/house/house-detail";
import { getDb } from "@/db/client";
import { loadAddress } from "@/lib/data/queries";

/** The address, so several open houses can be told apart by their tabs. */
export async function generateMetadata({ params }: PageProps<"/house/[id]">): Promise<Metadata> {
  const { id } = await params;
  try {
    return { title: (await loadAddress(getDb(), id)) ?? "House not found" };
  } catch {
    // The page itself explains a database problem.
    return { title: "House" };
  }
}

export default async function Page({ params }: PageProps<"/house/[id]">) {
  const { id } = await params;
  return <HouseDetail id={id} />;
}
