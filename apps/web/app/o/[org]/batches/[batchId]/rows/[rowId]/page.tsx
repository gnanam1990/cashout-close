import { RowDetail } from "./row-detail";

export default async function RowPage({
  params,
}: {
  params: Promise<{ org: string; batchId: string; rowId: string }>;
}) {
  const { org, batchId, rowId } = await params;
  return <RowDetail org={org} batchId={batchId} rowId={rowId} />;
}
