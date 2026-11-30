"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { QcStatusBadge } from "@/components/features/inbound/qcCells";
import { PoChecklistPrintButton } from "@/components/features/inbound/PoChecklistSheet";
import { AsnStockPrintButton, asnStockRows } from "@/components/features/putaway/AsnStockSheet";
import { Button } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/Card";
import { asnSetLabel, skuLabel } from "@/lib/domain/format";
import type { Asn } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { useWms } from "@/lib/store/store";
import { QcDialog } from "./QcDialog";
import { asnFinished, asnPending } from "./qcConfig";

/** One ASN: items in set with suggested bins, pending QC lots, passed lots. */
export function QcAsnDetail({ asn, onStart }: { asn: Asn; onStart: (asnId: string) => void }) {
  const { tr, lang } = useT();
  const data = useWms((s) => s.data);
  const [openId, setOpenId] = useState<string | null>(null);

  const stockHints = useMemo(() => asnStockRows(data, asn, lang), [data, asn, lang]);
  const queue = asnPending(asn, data.receipts);
  const finished = asnFinished(asn, data.receipts);
  const receipt = data.receipts.find((r) => r.id === openId) ?? null;
  const po = data.pos.find((p) => p.id === asn.poId);
  const skuName = (skuId: string) => skuLabel(data.skus.find((k) => k.id === skuId), lang);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <Link
            href="/pda/qc"
            className="mb-1 inline-block text-sm text-gold underline underline-offset-2"
          >
            ← {tr("คิว QC", "QC queue")}
          </Link>
          <h1 className="text-xl font-bold leading-snug">{asnSetLabel(data, asn, lang)}</h1>
          <p className="text-sm text-silver-metal">
            <span className="font-mono">{asn.asnNo}</span>
            <span className="mx-1.5">·</span>
            {po?.poNo ?? "-"}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <PoChecklistPrintButton asnId={asn.id} onDark />
          <AsnStockPrintButton asnId={asn.id} onDark />
        </div>
      </div>

      <section aria-labelledby="pda-qc-set-items">
        <h2 id="pda-qc-set-items" className="mb-2 text-base font-semibold">
          {tr("สินค้าในชุด", "Items in set")}
          <span className="ml-2 text-sm font-normal text-silver-metal">{stockHints.length}</span>
        </h2>
        <ul className="space-y-2">
          {stockHints.map((row) => (
            <li key={row.lineId} className="rounded-lg border border-silver-metal/40 px-3 py-2.5">
              <div className="font-semibold leading-snug">{row.name}</div>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-sm text-silver-metal">
                <span>{row.qtyLabel}</span>
                {row.primaryPath ? (
                  <span className="font-mono font-semibold text-gold">→ {row.primaryPath}</span>
                ) : (
                  <span>{tr("ยังไม่มีช่องแนะนำ", "No bin yet")}</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {queue.length === 0 && finished.length === 0 ? (
        <Button className="w-full min-h-12" onClick={() => onStart(asn.id)}>
          {tr("เริ่มคิวตรวจ", "Start QC queue")}
        </Button>
      ) : null}

      {queue.length === 0 && finished.length > 0 ? (
        <p className="rounded-lg border border-success/40 bg-success/10 p-3 text-sm">
          {tr("ตรวจครบ — รออนุมัติ", "Done — await approve")} ·{" "}
          <Link href="/pda/putaway" className="text-gold underline underline-offset-2">
            {tr("เข้าคลัง", "Putaway")}
          </Link>
        </p>
      ) : null}

      {queue.length > 0 ? (
        <>
          <h2 className="text-base font-semibold">{tr("รอตรวจ", "Pending")}</h2>
          <ul className="space-y-3">
            {queue.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(r.id)}
                  className="block w-full rounded-lg border border-silver-metal/50 p-4 text-left hover:border-gold"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-bold leading-snug">{skuName(r.skuId)}</span>
                    <QcStatusBadge r={r} data={data} tr={tr} />
                  </div>
                  <div className="mb-1 text-sm tabular-nums text-silver-metal">
                    {r.qcDone} / {r.qty}
                  </div>
                  <ProgressBar value={r.qcDone} max={r.qty} />
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {finished.length > 0 ? (
        <section className="mt-4" aria-labelledby="pda-qc-done">
          <h2 id="pda-qc-done" className="mb-3 text-base font-semibold text-silver-metal">
            {tr("ผ่านแล้ว", "Passed")}
          </h2>
          <ul className="space-y-3">
            {finished.map((r) => (
              <li key={r.id} className="rounded-lg border border-success/40 bg-success/10 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold leading-snug">{skuName(r.skuId)}</span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-success">
                    <span aria-hidden>✓</span>
                    {tr("ผ่าน", "Passed")}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <QcDialog key={openId ?? "closed"} receipt={receipt} onClose={() => setOpenId(null)} />
    </div>
  );
}
