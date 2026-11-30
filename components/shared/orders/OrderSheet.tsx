"use client";

import { PrintSheet } from "@/components/print/PrintSheet";
import { localDate, localHM } from "@/lib/clock";
import { skuLabel } from "@/lib/domain/format";
import { useT } from "@/lib/i18n/useT";
import { useWms } from "@/lib/store/store";


/** Printable sales order slip for warehouse / packing staff. */
export function OrderSheet({
  orderId,
  className = "",
}: {
  orderId: string;
  className?: string;
}) {
  const { tr, st, lang } = useT();
  const data = useWms((s) => s.data);
  const order = data.orders.find((o) => o.id === orderId);
  if (!order) return null;

  const lines = order.lines.map((ln, i) => {
    const sku = data.skus.find((k) => k.id === ln.skuId);
    return {
      i: i + 1,
      code: sku?.code ?? ln.skuId,
      name: skuLabel(sku, lang),
      qty: ln.qty,
      unitPrice: ln.unitPrice,
      lineTotal: ln.qty * ln.unitPrice,
    };
  });
  const totalQty = lines.reduce((n, x) => n + x.qty, 0);
  const total = lines.reduce((n, x) => n + x.lineTotal, 0);
  const printed = localDate(new Date().toISOString());
  const minBodyRows = 10;
  const padRows = Math.max(0, minBodyRows - lines.length);

  return (
    <PrintSheet page="a4" className={className}>
      <div className="bg-white px-4 py-3 text-[12px] text-black">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <div className="text-xl font-bold">ใบคำสั่งซื้อ</div>
            <div className="text-[11px] text-neutral-600">Sales Order</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-medium uppercase tracking-wide text-neutral-500">
              เลขที่ออเดอร์ / Order No.
            </div>
            <div className="mt-0.5 font-mono text-2xl font-bold tracking-tight text-black">
              {order.channelOrderNo}
            </div>
          </div>
        </div>

        <div className="mb-3 grid gap-x-6 gap-y-1 text-[11px] text-neutral-700 sm:grid-cols-2">
          <div>
            <span className="text-neutral-400">{tr("ช่องทาง", "Channel")} </span>
            {st(order.channel)}
          </div>
          <div>
            <span className="text-neutral-400">{tr("วันที่พิมพ์", "Printed")} </span>
            {printed}
          </div>
          <div>
            <span className="text-neutral-400">{tr("ผู้ซื้อ", "Buyer")} </span>
            {order.buyerName}
          </div>
          <div>
            <span className="text-neutral-400">{tr("โทร", "Phone")} </span>
            {order.phone}
          </div>
          <div>
            <span className="text-neutral-400">{tr("ขนส่ง", "Carrier")} </span>
            {st(order.carrier)}
          </div>
          <div>
            <span className="text-neutral-400">{tr("ส่งภายใน", "Ship by")} </span>
            {localDate(order.shipBy)} {localHM(order.shipBy)}
          </div>
          <div className="sm:col-span-2">
            <span className="text-neutral-400">{tr("ที่อยู่", "Address")} </span>
            {order.address}
          </div>
          {order.codAmount ? (
            <div>
              <span className="text-neutral-400">{tr("เก็บปลายทาง", "COD")} </span>
              ฿{order.codAmount.toLocaleString()}
            </div>
          ) : null}
        </div>

        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="border-b border-neutral-400 text-left">
              <th className="w-[6%] border-r border-neutral-300 px-2 py-2 font-normal">#</th>
              <th className="w-[18%] border-r border-neutral-300 px-2 py-2 font-normal">
                <div>รหัส</div>
                <div className="text-[9px] text-neutral-500">SKU</div>
              </th>
              <th className="border-r border-neutral-300 px-2 py-2 font-normal">
                <div>สินค้า</div>
                <div className="text-[9px] text-neutral-500">Item</div>
              </th>
              <th className="w-[10%] border-r border-neutral-300 px-2 py-2 text-right font-normal">
                <div>จำนวน</div>
                <div className="text-[9px] text-neutral-500">Qty</div>
              </th>
              <th className="w-[14%] border-r border-neutral-300 px-2 py-2 text-right font-normal">
                <div>ราคา/หน่วย</div>
                <div className="text-[9px] text-neutral-500">Unit</div>
              </th>
              <th className="w-[14%] px-2 py-2 text-right font-normal">
                <div>รวม</div>
                <div className="text-[9px] text-neutral-500">Amount</div>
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
                  <td className="border-r border-neutral-300 px-2 py-2.5 align-top tabular-nums">
                    {ln.i}
                  </td>
                  <td className="border-r border-neutral-300 px-2 py-2.5 align-top font-mono">
                    {ln.code}
                  </td>
                  <td className="border-r border-neutral-300 px-2 py-2.5 align-top">{ln.name}</td>
                  <td className="border-r border-neutral-300 px-2 py-2.5 text-right align-top tabular-nums">
                    {ln.qty}
                  </td>
                  <td className="border-r border-neutral-300 px-2 py-2.5 text-right align-top tabular-nums">
                    ฿{ln.unitPrice.toLocaleString()}
                  </td>
                  <td className="px-2 py-2.5 text-right align-top tabular-nums">
                    ฿{ln.lineTotal.toLocaleString()}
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
                  <td className="border-r border-neutral-300 px-2 py-3.5" />
                  <td className="border-r border-neutral-300 px-2 py-3.5" />
                  <td className="border-r border-neutral-300 px-2 py-3.5" />
                  <td className="px-2 py-3.5" />
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="mt-3 flex items-center justify-end gap-6 text-[11px]">
          <span className="text-neutral-600">
            {tr("รวม", "Total")} {lines.length} {tr("รายการ", "lines")} · {totalQty}{" "}
            {tr("ชิ้น", "pcs")}
          </span>
          <span className="tabular-nums text-base font-semibold">฿{total.toLocaleString()}</span>
        </div>
      </div>
    </PrintSheet>
  );
}
