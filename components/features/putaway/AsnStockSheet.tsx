"use client";

import { useState } from "react";
import { PrintSheet } from "@/components/print/PrintSheet";
import { Button } from "@/components/ui/Button";
import { localDate } from "@/lib/clock";
import { asnSetLabel, poQtyLabel, skuLabel } from "@/lib/domain/format";
import { suggestBins } from "@/lib/domain/putaway";
import type { AppState, Asn } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { useWms } from "@/lib/store/store";

export type AsnStockRow = {
  lineId: string;
  skuId: string;
  name: string;
  code: string;
  qty: number;
  qtyLabel: string;
  primaryPath: string | null;
  alternatePath: string | null;
};

/** Build per-line putaway hints for an ASN (works before putaway tasks exist). */
export function asnStockRows(data: AppState, asn: Asn, lang: "th" | "en"): AsnStockRow[] {
  const used: string[] = [];
  return asn.lines.flatMap((line) => {
    const sku = data.skus.find((k) => k.id === line.skuId);
    if (!sku) return [];
    const tips = suggestBins(data, sku, Math.max(line.expectedQty, 1), used, 2);
    const primary = tips[0] ? data.bins.find((b) => b.id === tips[0].binId) : undefined;
    const alternate = tips[1] ? data.bins.find((b) => b.id === tips[1].binId) : undefined;
    if (primary) used.push(primary.id);
    return [
      {
        lineId: line.id,
        skuId: sku.id,
        name: skuLabel(sku, lang),
        code: sku.code,
        qty: line.expectedQty,
        qtyLabel: poQtyLabel(sku, line.expectedQty, lang),
        primaryPath: primary?.path ?? null,
        alternatePath: alternate?.path ?? null,
      },
    ];
  });
}

/** Printable ASN-level putaway guide: every line → primary (+ alternate) bin. */
export function AsnStockSheet({ asnId }: { asnId: string }) {
  const { tr, lang } = useT();
  const data = useWms((s) => s.data);
  const asn = data.asns.find((a) => a.id === asnId);
  if (!asn) return null;
  const po = data.pos.find((p) => p.id === asn.poId);
  const rows = asnStockRows(data, asn, lang);
  const printed = localDate(new Date().toISOString());
  const setName = asnSetLabel(data, asn, lang);

  return (
    <PrintSheet page="a4">
      <div className="p-6 text-ink">
        <header className="mb-4 border-b border-ink pb-3">
          <h1 className="text-xl font-bold">{tr("ใบที่เก็บสินค้าเข้าคลัง", "Putaway location sheet")}</h1>
          <p className="mt-1 text-base font-semibold">{setName}</p>
          <p className="mt-1 text-sm">
            <span className="font-mono">{asn.asnNo}</span>
            <span className="mx-1.5 text-muted">·</span>
            {po?.poNo ?? "-"}
            <span className="mx-1.5 text-muted">·</span>
            {tr("พิมพ์เมื่อ", "Printed")} {printed}
          </p>
          <p className="mt-2 text-sm text-muted">
            {tr(
              "พนักงาน: ดูช่องแนะนำแล้วเดินวางตามลำดับในใบ",
              "Staff: follow the suggested bins in order.",
            )}
          </p>
        </header>

        <table className="w-full border-collapse text-[12px]">
          <thead>
            <tr className="border-b-2 border-ink text-left">
              <th className="py-2 pr-2 w-8">#</th>
              <th className="py-2 pr-2">{tr("สินค้า", "Product")}</th>
              <th className="py-2 pr-2 text-right">{tr("จำนวน", "Qty")}</th>
              <th className="py-2 pr-2">{tr("ช่องแนะนำ", "Primary bin")}</th>
              <th className="py-2">{tr("สำรอง", "Alternate")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.lineId} className="border-b border-silver-metal">
                <td className="py-2.5 pr-2 font-bold">{i + 1}</td>
                <td className="py-2.5 pr-2">
                  <div className="font-semibold leading-snug">{r.name}</div>
                  <div className="font-mono text-[11px] text-muted">{r.code}</div>
                </td>
                <td className="py-2.5 pr-2 text-right tabular-nums align-top">{r.qtyLabel}</td>
                <td className="py-2.5 pr-2 font-mono text-sm font-bold align-top">
                  {r.primaryPath ?? "—"}
                </td>
                <td className="py-2.5 font-mono text-sm align-top text-muted">
                  {r.alternatePath ?? "—"}
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-4 text-muted">
                  {tr("ไม่มีรายการในใบนี้", "No lines on this ASN")}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </PrintSheet>
  );
}

/** Screen button + print sheet armed only for this click. */
export function AsnStockPrintButton({
  asnId,
  onDark = false,
  className = "",
}: {
  asnId: string;
  onDark?: boolean;
  className?: string;
}) {
  const { tr } = useT();
  const data = useWms((s) => s.data);
  const [printing, setPrinting] = useState(false);
  const asn = data.asns.find((a) => a.id === asnId);
  if (!asn) return null;

  const print = () => {
    setPrinting(true);
    requestAnimationFrame(() => {
      window.print();
      setTimeout(() => setPrinting(false), 500);
    });
  };

  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        onDark={onDark}
        className={className}
        onClick={print}
        title={tr("พิมพ์ / บันทึก PDF ใบที่เก็บทั้งชุด", "Print / Save PDF putaway sheet")}
      >
        🖨 {tr("ใบที่เก็บ", "Locations")}
      </Button>
      {printing ? <AsnStockSheet asnId={asnId} /> : null}
    </>
  );
}
