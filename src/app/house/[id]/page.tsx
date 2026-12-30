import type { Metadata } from "next";
import { HouseDetail } from "@/components/house/house-detail";

export const metadata: Metadata = { title: "House detail" };

export default async function Page({ params }: PageProps<"/house/[id]">) {
  const { id } = await params;
  return <HouseDetail id={id} />;
}
