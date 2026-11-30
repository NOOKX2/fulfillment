"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { asnSetLabel } from "@/lib/domain/format";
import type { Asn } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { useWms } from "@/lib/store/store";
import { asnFinished, asnPending } from "./qcConfig";

/** ASN picker - QC is the first PDA stop for inbound goods. */
export function QcAsnPicker({
  asns,
  notFound,
  onOpen,
}: {
  asns: Asn[];
  notFound: boolean;
  onOpen: (asnId: string) => void;
}) {
  const { tr, lang } = useT();
  const data = useWms((s) => s.data);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{tr("ตรวจคุณภาพ (QC)", "Quality control")}</h1>
      {notFound ? <p className="text-silver-metal">{tr("ไม่พบ ASN", "ASN not found")}</p> : null}
      {asns.length === 0 ? (
        <p className="text-silver-metal">
          {tr("ไม่มีคิว QC", "No QC queue")} ·{" "}
          <Link href="/pda/putaway" className="text-gold underline underline-offset-2">
            {tr("เข้าคลัง", "Putaway")}
          </Link>
        </p>
      ) : null}
      <ul className="space-y-3">
        {asns.map((a) => {
          const po = data.pos.find((p) => p.id === a.poId);
          const pending = asnPending(a, data.receipts).length;
          const doneLots = asnFinished(a, data.receipts).length;
          const itemCount = a.lines.length;
          return (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => onOpen(a.id)}
                className="block w-full rounded-lg border border-silver-metal/50 p-4 text-left hover:border-gold"
              >
                <div className="mb-1 flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-lg font-bold leading-snug">{asnSetLabel(data, a, lang)}</div>
                    <div className="mt-0.5 text-sm text-silver-metal">
                      {tr(`${itemCount} รายการในชุด`, `${itemCount} items in set`)}
                    </div>
                  </div>
                  <Badge tone={pending > 0 || doneLots === 0 ? "outline" : "solid"} className="shrink-0">
                    {pending > 0
                      ? tr(`รอ ${pending} ล็อต`, `${pending} lots`)
                      : doneLots > 0
                        ? tr("รออนุมัติ", "Await approve")
                        : tr("เริ่มตรวจ", "Start")}
                  </Badge>
                </div>
                <div className="text-sm text-silver-metal">
                  <span className="font-mono">{a.asnNo}</span>
                  <span className="mx-1.5">·</span>
                  {po?.poNo ?? "-"}
                  {a.dockDoor ? (
                    <>
                      <span className="mx-1.5">·</span>
                      {a.dockDoor}
                    </>
                  ) : null}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
