"use client";

import { useState } from "react";
import { StatusPill } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { localDate, localHM } from "@/lib/clock";
import { skuLabel } from "@/lib/domain/format";
import { useT } from "@/lib/i18n/useT";
import { useWms } from "@/lib/store/store";

/** Opens a modal so floor staff can verify each line, then approve to confirm pick. */
export function OrderCheckButton({
  orderId,
  onDark = false,
  className = "",
  onConfirmed,
}: {
  orderId: string;
  onDark?: boolean;
  className?: string;
  /** Called when the operator approves; return false to keep the dialog open. */
  onConfirmed?: (orderId: string) => boolean | void;
}) {
  const { tr, st, lang } = useT();
  const data = useWms((s) => s.data);
  const [open, setOpen] = useState(false);
  const [checkedSkuIds, setCheckedSkuIds] = useState<Set<string>>(() => new Set());
  const order = data.orders.find((o) => o.id === orderId);
  if (!order) return null;

  const lines = order.lines.map((ln) => {
    const sku = data.skus.find((k) => k.id === ln.skuId);
    return {
      skuId: ln.skuId,
      name: skuLabel(sku, lang),
      code: sku?.code ?? ln.skuId,
      qty: ln.qty,
    };
  });
  const totalQty = lines.reduce((n, x) => n + x.qty, 0);
  const allChecked = lines.length > 0 && lines.every((ln) => checkedSkuIds.has(ln.skuId));

  const openDialog = () => {
    setCheckedSkuIds(new Set());
    setOpen(true);
  };

  const closeDialog = () => {
    setOpen(false);
    setCheckedSkuIds(new Set());
  };

  const toggleLine = (skuId: string) => {
    setCheckedSkuIds((prev) => {
      const next = new Set(prev);
      if (next.has(skuId)) next.delete(skuId);
      else next.add(skuId);
      return next;
    });
  };

  const approve = () => {
    if (!allChecked) return;
    const ok = onConfirmed?.(orderId);
    if (ok === false) return;
    closeDialog();
  };

  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        onDark={onDark}
        className={className}
        onClick={openDialog}
        title={`${tr("ตรวจและอนุมัติหยิบ", "Check & approve pick")} · ${order.channelOrderNo}`}
      >
        ✓ {tr("ตรวจ", "Check")}
      </Button>
      <Dialog
        open={open}
        onClose={closeDialog}
        title={tr("ตรวจออเดอร์", "Check order")}
        footer={
          <>
            <Button variant="secondary" onClick={closeDialog}>
              {tr("ยกเลิก", "Cancel")}
            </Button>
            <Button disabled={!allChecked} onClick={approve}>
              {tr("อนุมัติ", "Approve")}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono text-lg font-bold text-gold-deep">{order.channelOrderNo}</div>
            <StatusPill status={order.status} />
          </div>
          <dl className="grid gap-1 text-ink sm:grid-cols-2">
            <div>
              <dt className="text-muted">{tr("ช่องทาง", "Channel")}</dt>
              <dd>{st(order.channel)}</dd>
            </div>
            <div>
              <dt className="text-muted">{tr("ขนส่ง", "Carrier")}</dt>
              <dd>{st(order.carrier)}</dd>
            </div>
            <div>
              <dt className="text-muted">{tr("ผู้ซื้อ", "Buyer")}</dt>
              <dd>{order.buyerName}</dd>
            </div>
            <div>
              <dt className="text-muted">{tr("โทร", "Phone")}</dt>
              <dd className="font-mono">{order.phone}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-muted">{tr("ที่อยู่", "Address")}</dt>
              <dd>{order.address}</dd>
            </div>
            <div>
              <dt className="text-muted">{tr("ส่งภายใน", "Ship by")}</dt>
              <dd className="tabular-nums">
                {localDate(order.shipBy)} {localHM(order.shipBy)}
              </dd>
            </div>
            {order.codAmount ? (
              <div>
                <dt className="text-muted">{tr("เก็บปลายทาง", "COD")}</dt>
                <dd className="tabular-nums">฿{order.codAmount.toLocaleString()}</dd>
              </div>
            ) : null}
          </dl>
          <div>
            <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
              <div className="font-semibold">
                {tr("ตรวจสินค้า", "Check items")}{" "}
                <span className="font-normal text-muted">
                  · {lines.length} {tr("รายการ", "lines")} · {totalQty} {tr("ชิ้น", "pcs")}
                </span>
              </div>
              <div className="text-xs tabular-nums text-muted">
                {checkedSkuIds.size}/{lines.length} {tr("ตรวจแล้ว", "checked")}
              </div>
            </div>
            <ul className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-silver-metal px-2 py-1.5">
              {lines.map((ln) => {
                const checked = checkedSkuIds.has(ln.skuId);
                return (
                  <li key={ln.skuId}>
                    <label
                      className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-control px-2 py-2 ${
                        checked ? "bg-gold/10" : ""
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="mt-1 size-5 shrink-0 accent-gold-deep"
                        checked={checked}
                        onChange={() => toggleLine(ln.skuId)}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold leading-snug">{ln.name}</span>
                        <span className="block font-mono text-xs text-muted">{ln.code}</span>
                      </span>
                      <span className="shrink-0 tabular-nums font-semibold">×{ln.qty}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
            {!allChecked ? (
              <p className="mt-2 text-xs text-muted">
                {tr(
                  "ติ๊กตรวจครบทุกรายการก่อนกดอนุมัติ",
                  "Check every line before approving",
                )}
              </p>
            ) : null}
          </div>
        </div>
      </Dialog>
    </>
  );
}
