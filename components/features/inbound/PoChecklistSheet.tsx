"use client";

import { useState } from "react";
import { PrintSheet } from "@/components/print/PrintSheet";
import { Button } from "@/components/ui/Button";
import { localDate } from "@/lib/clock";
import { skuLabel } from "@/lib/domain/format";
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
                    {ln.qty.toFixed(2)}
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
          <span className="tabular-nums font-semibold">{totalQty.toFixed(2)}</span>
        </div>
      </div>
    </PrintSheet>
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
        🖨 {tr("พิมพ์ใบ PO", "Print PO")}
      </Button>
      {printing ? <PoChecklistSheet asnId={asnId} /> : null}
    </>
  );
}
