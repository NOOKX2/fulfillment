import { redirect } from "next/navigation";

/** Inbound list merged into QC - one table with ASN + PO + status. */
export default function InboundPage() {
  redirect("/console/inbound/qc");
}
