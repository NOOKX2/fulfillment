"use client";

import Link from "next/link";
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
      {notFound ? <p className="text-muted">{tr("ไม่พบ ASN", "ASN not found")}</p> : null}
      {asns.length === 0 ? (
        <p className="text-muted">
          {tr("ไม่มีคิว QC", "No QC queue")} ·{" "}
          <Link href="/staff/putaway" className="text-gold-deep underline underline-offset-2">
            {tr("เข้าคลัง", "Putaway")}
          </Link>
        </p>
      ) : null}
      <ul className="divide-y-2 divide-silver-metal/40 border-y-2 border-silver-metal/40">
        {asns.map((a) => {
          const po = data.pos.find((p) => p.id === a.poId);
          const pending = asnPending(a, data.receipts).length;
          const doneLots = asnFinished(a, data.receipts).length;
          const itemCount = a.lines.length;
          const done = !!a.qcApproved || (pending === 0 && doneLots > 0);
          return (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => onOpen(a.id)}
                className={`block min-h-14 w-full border-l-8 py-3.5 pl-3.5 pr-1 text-left hover:bg-white/5 ${
                  done ? "border-gold/50 bg-gold/10" : "border-gold"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-lg font-bold leading-snug text-ink">
                      {done ? (
                        <span aria-hidden className="text-gold-deep">
                          ✓
                        </span>
                      ) : null}
                      {asnSetLabel(data, a, lang)}
                    </div>
                    <div className="mt-0.5 text-sm text-muted">
                      {tr(`${itemCount} รายการในชุด`, `${itemCount} items in set`)}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 pt-1 text-sm font-semibold ${done ? "text-muted" : "text-gold-deep"}`}
                  >
                    {done
                      ? tr("ตรวจครบ", "QC done")
                      : pending > 0
                        ? tr(`รอ ${pending} ล็อต`, `${pending} lots`)
                        : tr("เริ่มตรวจ", "Start")}
                  </span>
                </div>
                <div className="mt-1 text-xs text-muted">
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
