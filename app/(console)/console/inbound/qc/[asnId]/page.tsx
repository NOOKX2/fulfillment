import { redirect } from "next/navigation";

/** QC line detail now uses the shared ASN item-status page. */
export default async function ConsoleQcDetailRedirect({
  params,
}: {
  params: Promise<{ asnId: string }>;
}) {
  const { asnId } = await params;
  redirect(`/console/inbound/asn/${asnId}`);
}
