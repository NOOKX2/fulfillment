"use client";

import { useState } from "react";
import { PrintSheet } from "@/components/print/PrintSheet";
import { Button } from "@/components/ui/Button";
import { localDate } from "@/lib/clock";
import { poQtyLabel, skuLabel } from "@/lib/domain/format";
import { useT } from "@/lib/i18n/useT";
import { useWms } from "@/lib/store/store";

/** Printable Purchase Order - product lines only (compact header). */
export function PoChecklistSheet({ asnId }: { asnId: string }) {
  const { tr, l, lang } = useT();
  const data = useWms((s) => s.data);
  const asn = data.asns.find((a) => a.id === asnId);
  if (!asn) return null;
  const po = data.pos.find((p) => p.id === asn.poId);
  const supplier = data.suppliers.find((s) => s.id === asn.supplierId);
  const lines = (
    po?.lines ?? asn.lines.map((ln) => ({ skuId: ln.skuId, qty: ln.expectedQty }))
  ).map((ln, i) => {
    const sku = data.skus.find((k) => k.id === ln.skuId);
    return {
      i: i + 1,
      code: sku?.code ?? ln.skuId,
      name: skuLabel(sku, lang),
      qty: ln.qty,
      qtyLabel: poQtyLabel(sku, ln.qty, lang),
    };
  });
  const totalQty = lines.reduce((n, x) => n + x.qty, 0);
  const printed = localDate(new Date().toISOString());
  /** Tall empty body like a formal PO form (vertical rules continue). */
  const minBodyRows = 14;
  const padRows = Math.max(0, minBodyRows - lines.length);

  return (
    <PrintSheet page="a4">
      <div className="bg-white px-4 py-3 text-[12px] text-black">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <div className="text-xl font-bold">ใบสั่งซื้อ</div>
            <div className="text-[11px] text-neutral-600">Purchase Order</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-medium uppercase tracking-wide text-neutral-500">
              เลขที่ใบสั่งซื้อ / PO No.
            </div>
            <div className="mt-0.5 font-mono text-2xl font-bold tracking-tight text-black">
              {po?.poNo ?? "-"}
            </div>
          </div>
        </div>

        <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-neutral-700">
          <div>
            <span className="text-neutral-400">ASN </span>
            <span className="font-mono">{asn.asnNo}</span>
          </div>
          <div>
            <span className="text-neutral-400">{tr("ซัพพลายเออร์", "Supplier")} </span>
            {supplier ? l(supplier.name) : "—"}
          </div>
          <div>
            <span className="text-neutral-400">{tr("วันที่", "Date")} </span>
            {printed}
          </div>
          {asn.dockDoor ? (
            <div>
              <span className="text-neutral-400">{tr("ประตู", "Dock")} </span>
              {asn.dockDoor}
            </div>
          ) : null}
        </div>

        {/* Header: top+bottom H lines. Body: vertical dividers only. Total sits outside below. */}
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="border-b border-neutral-400 text-left">
              <th className="w-[18%] border-r border-neutral-300 px-2 py-2 font-normal">
                <div>รหัส</div>
                <div className="text-[9px] text-neutral-500">ID no.</div>
              </th>
              <th className="border-r border-neutral-300 px-2 py-2 font-normal">
                <div>คำอธิบาย</div>
                <div className="text-[9px] text-neutral-500">Description</div>
              </th>
              <th className="w-[14%] px-2 py-2 text-right font-normal">
                <div>จำนวน</div>
                <div className="text-[9px] text-neutral-500">Quantity</div>
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.map((ln, idx) => {
              const isLast = padRows === 0 && idx === lines.length - 1;
              return (
                <tr
                  key={`${ln.code}-${ln.i}`}
                  className={isLast ? "border-b border-neutral-400" : undefined}
                >
                  <td className="border-r border-neutral-300 px-2 py-2.5 align-top font-mono">
                    {ln.code}
                  </td>
                  <td className="border-r border-neutral-300 px-2 py-2.5 align-top">
                    {ln.name}
                  </td>
                  <td className="px-2 py-2.5 text-right align-top tabular-nums">
                    {ln.qtyLabel}
                  </td>
                </tr>
              );
            })}
            {Array.from({ length: padRows }).map((_, i) => {
              const isLast = i === padRows - 1;
              return (
                <tr
                  key={`pad-${i}`}
                  className={isLast ? "border-b border-neutral-400" : undefined}
                >
                  <td className="border-r border-neutral-300 px-2 py-3.5">&nbsp;</td>
                  <td className="border-r border-neutral-300 px-2 py-3.5" />
                  <td className="px-2 py-3.5" />
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="mt-3 flex items-center justify-end gap-6 text-[11px]">
          <span className="text-neutral-600">
            {tr("รวม", "Total")} {lines.length} {tr("รายการ", "lines")}
          </span>
          <span className="tabular-nums font-semibold">
            {totalQty} {lang === "th" ? "แพ็ค" : "packs"}
          </span>
        </div>
      </div>
    </PrintSheet>
  );
}

/**
 * Compact PO strip for putaway: PO no + print, current line only.
 * Expand to see the full PO lines when needed.
 */
export function PoChecklistPanel({
  asnId,
  highlightSkuId,
}: {
  asnId: string;
  highlightSkuId?: string;
}) {
  const { tr, lang } = useT();
  const data = useWms((s) => s.data);
  const asn = data.asns.find((a) => a.id === asnId);
  if (!asn) return null;
  const po = data.pos.find((p) => p.id === asn.poId);
  const lines = (po?.lines ?? asn.lines.map((ln) => ({ skuId: ln.skuId, qty: ln.expectedQty }))).map(
    (ln) => {
      const sku = data.skus.find((k) => k.id === ln.skuId);
      return {
        skuId: ln.skuId,
        code: sku?.code ?? ln.skuId,
        name: skuLabel(sku, lang),
        qty: ln.qty,
        qtyLabel: poQtyLabel(sku, ln.qty, lang),
      };
    },
  );
  const current = highlightSkuId ? lines.find((ln) => ln.skuId === highlightSkuId) : undefined;
  const muted = "text-ink";
  const more = Math.max(0, lines.length - (current ? 1 : 0));
  const receipts = data.receipts.filter((r) => r.asnId === asnId);
  const putawayDone = (skuId: string) => {
    const tasks = data.putaway.filter(
      (t) =>
        t.skuId === skuId &&
        t.status !== "cancelled" &&
        receipts.some((r) => r.skuId === t.skuId && r.lotNo === t.lotNo),
    );
    return tasks.length > 0 && tasks.every((t) => t.status === "completed");
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 text-sm font-semibold">
          <span className={muted}>{tr("PO", "PO")}</span>{" "}
          <span className="font-mono">{po?.poNo ?? "-"}</span>
        </div>
        <PoChecklistPrintButton asnId={asnId} onDark={false} />
      </div>
      {current ? (
        <div className="rounded-lg border border-gold/50 bg-gold/20 px-3 py-2 text-sm">
          <div className="flex items-center gap-1.5 font-semibold text-gold-deep">
            {putawayDone(current.skuId) ? <span aria-hidden>✓</span> : null}
            {current.name}
          </div>
          <div className={`tabular-nums ${muted}`}>
            {current.qtyLabel}
            {more > 0 ? (
              <>
                <span className="mx-1.5">·</span>
                {tr(`อีก ${more} รายการใน PO`, `${more} more on PO`)}
              </>
            ) : null}
          </div>
        </div>
      ) : null}
      <details className="text-sm">
        <summary className={`cursor-pointer select-none font-semibold ${muted}`}>
          {tr("ดูใบ PO ทั้งหมด", "Full PO")}
        </summary>
        <ul className="mt-2 divide-y divide-silver rounded-lg border border-silver-metal">
          {lines.map((ln) => {
            const active = highlightSkuId === ln.skuId;
            const done = putawayDone(ln.skuId);
            return (
              <li
                key={ln.skuId}
                className={`flex items-start justify-between gap-2 px-3 py-2 ${
                  active ? "bg-gold/25" : ""
                }`}
              >
                <div className="flex min-w-0 items-center gap-1.5 font-semibold leading-snug">
                  {done ? <span aria-hidden>✓</span> : null}
                  {ln.name}
                </div>
                <div className="shrink-0 tabular-nums">
                  {done ? (
                    <span className="text-gold-deep">
                      ✓ {tr("เข้าคลังแล้ว", "Put away")}
                    </span>
                  ) : (
                    ln.qtyLabel
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </details>
    </div>
  );
}

/** Screen button + print sheet armed only for this click (avoids printing every ASN sheet). */
export function PoChecklistPrintButton({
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
  const po = asn ? data.pos.find((p) => p.id === asn.poId) : undefined;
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
        title={po ? `${tr("พิมพ์ / บันทึก PDF", "Print / Save PDF")} · ${po.poNo}` : undefined}
      >
        🖨 {tr("ใบ PO", "PO")}
      </Button>
      {printing ? <PoChecklistSheet asnId={asnId} /> : null}
    </>
  );
}
