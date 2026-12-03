import { BatchDetail } from "./batch-detail";

export default async function BatchPage({
  params,
}: {
  params: Promise<{ org: string; batchId: string }>;
}) {
  const { org, batchId } = await params;
  return <BatchDetail org={org} batchId={batchId} />;
}
