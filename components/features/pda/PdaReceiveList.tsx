"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n/useT";

/** Legacy dock-receive entry - inbound PDA flow is QC first, then warehouse scan. */
export function PdaReceiveList() {
  const { tr } = useT();
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{tr("สถานะรับเข้า", "Inbound status")}</h1>
      <p className="text-sm text-silver-metal">
        {tr(
          "บน PDA สินค้าต้องผ่าน QC ตามใบ PO ก่อน จากนั้นฝ่ายสแกนเข้าคลังเป็นผู้นับและจัดเก็บ",
          "On the PDA, goods go through PO QC first. Warehouse scan then counts and puts stock away.",
        )}
      </p>
      <div className="flex flex-col gap-3">
        <Link
          href="/staff/qc"
          className="flex min-h-14 items-center justify-center rounded-control bg-gold text-base font-semibold text-ink"
        >
          {tr("ไปคิว QC ตาม PO →", "Go to PO QC queue →")}
        </Link>
        <Link
          href="/staff/putaway"
          className="flex min-h-14 items-center justify-center rounded-control border border-gold text-base font-semibold text-gold"
        >
          {tr("สแกนเข้าคลัง (นับ + จัดเก็บ) →", "Warehouse scan (count + putaway) →")}
        </Link>
      </div>
    </div>
  );
}
