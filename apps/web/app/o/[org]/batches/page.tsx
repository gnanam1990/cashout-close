import { OrgShell } from "../org-shell";

export default async function BatchesPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  return <OrgShell org={org} />;
}
