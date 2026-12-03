"use client";

import Link from "next/link";
import { useState } from "react";
import { QcStatusBadge } from "@/components/features/inbound/qcCells";
import { PoChecklistPrintButton } from "@/components/features/inbound/PoChecklistSheet";
import { SkuThumb } from "@/components/features/products/SkuThumb";
import { AsnStockPrintButton } from "@/components/features/putaway/AsnStockSheet";
import { Button } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/Card";
import { asnSetLabel, skuLabel } from "@/lib/domain/format";
import type { Asn } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { useWms } from "@/lib/store/store";
import { QcDialog } from "./QcDialog";
import { asnFinished, asnPending } from "./qcConfig";

/** One ASN: pending QC lots and passed lots. */
export function QcAsnDetail({ asn, onStart }: { asn: Asn; onStart: (asnId: string) => void }) {
  const { tr, lang } = useT();
  const data = useWms((s) => s.data);
  const [openId, setOpenId] = useState<string | null>(null);

  const queue = asnPending(asn, data.receipts);
  const finished = asnFinished(asn, data.receipts);
  const receipt = data.receipts.find((r) => r.id === openId) ?? null;
  const po = data.pos.find((p) => p.id === asn.poId);
  const skuOf = (skuId: string) => data.skus.find((k) => k.id === skuId);
  const skuName = (skuId: string) => skuLabel(skuOf(skuId), lang);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <Link
            href="/staff/qc"
            className="mb-1 inline-block text-sm text-gold-deep underline underline-offset-2"
          >
            ← {tr("คิว QC", "QC queue")}
          </Link>
          <h1 className="text-xl font-bold leading-snug text-ink">{asnSetLabel(data, asn, lang)}</h1>
          <p className="text-sm text-muted">
            <span className="font-mono">{asn.asnNo}</span>
            <span className="mx-1.5">·</span>
            {po?.poNo ?? "-"}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <PoChecklistPrintButton asnId={asn.id} />
          <AsnStockPrintButton asnId={asn.id} />
        </div>
      </div>

      {queue.length === 0 && finished.length === 0 ? (
        <Button className="w-full min-h-12" onClick={() => onStart(asn.id)}>
          {tr("เริ่มคิวตรวจ", "Start QC queue")}
        </Button>
      ) : null}

      {queue.length === 0 && finished.length > 0 ? (
        <p className="rounded-lg border border-success/40 bg-success/10 p-3 text-sm">
          {tr("ตรวจครบ — ระบบอนุมัติอัตโนมัติ", "Done — auto-approved")} ·{" "}
          <Link href="/staff/putaway" className="text-gold-deep underline underline-offset-2">
            {tr("เข้าคลัง", "Putaway")}
          </Link>
        </p>
      ) : null}

      {queue.length > 0 ? (
        <>
          <h2 className="text-base font-semibold">{tr("รอตรวจ", "Pending")}</h2>
          <ul className="divide-y-2 divide-silver-metal/40 border-y-2 border-silver-metal/40">
            {queue.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(r.id)}
                  className="block min-h-14 w-full border-l-8 border-gold py-3.5 pl-3.5 pr-1 text-left hover:bg-white/5"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-3">
                      <SkuThumb sku={skuOf(r.skuId)} size={52} />
                      <span className="font-bold leading-snug text-ink">{skuName(r.skuId)}</span>
                    </span>
                    <QcStatusBadge r={r} data={data} tr={tr} />
                  </div>
                  <div className="mb-1 text-sm tabular-nums text-muted">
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
          <h2 id="pda-qc-done" className="mb-3 text-base font-semibold text-muted">
            {tr("ผ่านแล้ว", "Passed")}
          </h2>
          <ul className="divide-y-2 divide-silver-metal/40 border-y-2 border-silver-metal/40">
            {finished.map((r) => (
              <li key={r.id} className="bg-gold/10 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-3">
                    <SkuThumb sku={skuOf(r.skuId)} size={48} />
                    <span className="font-bold leading-snug text-ink">{skuName(r.skuId)}</span>
                  </span>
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
