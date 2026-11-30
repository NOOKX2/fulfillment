"use client";

import { useState } from "react";
import { StatusPill } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { localDate, localHM } from "@/lib/clock";
import { skuLabel } from "@/lib/domain/format";
import { useT } from "@/lib/i18n/useT";
import { useWms } from "@/lib/store/store";

/** Opens a modal so floor staff can verify order details, then confirm pick. */
export function OrderCheckButton({
  orderId,
  onDark = false,
  className = "",
  onConfirmed,
}: {
  orderId: string;
  onDark?: boolean;
  className?: string;
  /** Called when the operator confirms; return false to keep the dialog open. */
  onConfirmed?: (orderId: string) => boolean | void;
}) {
  const { tr, st, lang } = useT();
  const data = useWms((s) => s.data);
  const [open, setOpen] = useState(false);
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

  const confirm = () => {
    const ok = onConfirmed?.(orderId);
    if (ok === false) return;
    setOpen(false);
  };

  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        onDark={onDark}
        className={className}
        onClick={() => setOpen(true)}
        title={`${tr("ตรวจและยืนยันหยิบ", "Check & confirm pick")} · ${order.channelOrderNo}`}
      >
        ✓ {tr("ตรวจ", "Check")}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={tr("ตรวจออเดอร์", "Check order")}
        footer={
          <>
            <Button onClick={confirm}>{tr("ยืนยัน", "Confirm picked")}</Button>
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
            <div className="mb-1 font-semibold">
              {tr("รายการสินค้า", "Items")}{" "}
              <span className="font-normal text-muted">
                · {lines.length} {tr("รายการ", "lines")} · {totalQty} {tr("ชิ้น", "pcs")}
              </span>
            </div>
            <ul className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-silver-metal px-3 py-2">
              {lines.map((ln) => (
                <li key={ln.skuId} className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold leading-snug">{ln.name}</div>
                    <div className="font-mono text-xs text-muted">{ln.code}</div>
                  </div>
                  <span className="shrink-0 tabular-nums font-semibold">×{ln.qty}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Dialog>
    </>
  );
}
