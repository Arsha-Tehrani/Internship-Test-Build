import { PageHeader } from "@/components/app/states";

export default async function Page({ params }: PageProps<"/house/[id]">) {
  const { id } = await params;
  return <PageHeader title={`House ${id}`} />;
}
