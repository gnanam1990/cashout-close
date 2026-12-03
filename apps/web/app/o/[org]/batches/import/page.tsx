import { ImportBatchForm } from "./import-form";

export default async function ImportPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  return <ImportBatchForm org={org} />;
}
