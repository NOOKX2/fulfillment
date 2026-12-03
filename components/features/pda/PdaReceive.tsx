"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n/useT";
import { useWms } from "@/lib/store/store";

/** Legacy ASN receive URL - PDA inbound is QC-first, then warehouse scan. */
export function PdaReceive({ asnId }: { asnId: string }) {
  const { tr } = useT();
  const asn = useWms((s) => s.data.asns.find((a) => a.id === asnId));
  if (!asn) return <p>{tr("ไม่พบ ASN", "ASN not found")}</p>;
  return (
    <div className="space-y-4">
      <h1 className="font-mono text-xl font-bold">{asn.asnNo}</h1>
      <p className="text-sm text-silver-metal">
        {tr(
          "บน PDA ให้ตรวจคุณภาพตามใบ PO ที่คิว QC ก่อน จากนั้นฝ่ายสแกนเข้าคลังจะนับและจัดเก็บ",
          "On the PDA, run PO quality check in the QC queue first. Warehouse scan then counts and puts stock away.",
        )}
      </p>
      <Link
        href={`/staff/qc?asn=${asn.id}`}
        className="flex min-h-14 items-center justify-center rounded-control bg-gold text-base font-semibold text-ink"
      >
        {tr("เปิด QC ตาม PO →", "Open PO QC →")}
      </Link>
      {asn.qcApproved ? (
        <Link
          href="/staff/putaway"
          className="flex min-h-14 items-center justify-center rounded-control border border-gold text-base font-semibold text-gold"
        >
          {tr("สแกนเข้าคลัง →", "Warehouse scan →")}
        </Link>
      ) : null}
    </div>
  );
}
