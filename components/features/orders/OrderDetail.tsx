"use client";

import Link from "next/link";
import { useState } from "react";
import { OrderPrintButton } from "@/components/shared/orders/OrderPrintButtons";
import { Badge, StatusPill } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState, PageHeader } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { atp } from "@/lib/domain/core";
import { skuLabel } from "@/lib/domain/format";
import type { OrderLine } from "@/lib/domain/types";
import { localHM } from "@/lib/clock";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";
import { useToday } from "@/lib/useToday";

export function OrderDetail({ orderId }: { orderId: string }) {
  const { tr, lang, st } = useT();
  const data = useWms((s) => s.data);
  const today = useToday();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const order = data.orders.find((o) => o.id === orderId);

  if (!order) {
    return (
      <EmptyState>
        {tr("ไม่พบออเดอร์", "Order not found")}{" "}
        <Link href="/console/orders" className="text-gold-deep underline">
          {tr("กลับรายการ", "Back to list")}
        </Link>
      </EmptyState>
    );
  }

  const total = order.lines.reduce((n, l) => n + l.qty * l.unitPrice, 0);
  const canCancel = !["cancelled", "packed", "ready_to_ship", "handed_over", "return_in_progress", "returned"].includes(order.status);

  const lineCols: Column<OrderLine>[] = [
    { key: "sku", header: tr("สินค้า", "SKU"), cell: (l) => skuLabel(data.skus.find((k) => k.id === l.skuId), lang) },
    { key: "qty", header: tr("จำนวน", "Qty"), align: "right", cell: (l) => <b>{l.qty}</b> },
    { key: "price", header: tr("ราคา/หน่วย", "Unit price"), align: "right", cell: (l) => `฿${l.unitPrice.toLocaleString()}` },
    {
      key: "short",
      header: tr("สต็อกพร้อมขาย (ATP)", "Available (ATP)"),
      align: "right",
      cell: (l) => {
        const a = atp(data, l.skuId, today);
        const need = order.shortBy?.[l.skuId];
        return (
          <span className="inline-flex items-center gap-2">
            <span className="tabular-nums">{a}</span>
            {need ? <Badge tone="outline" icon="!">{tr(`ขาด ${need}`, `short ${need}`)}</Badge> : null}
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={order.channelOrderNo}
        subtitle={`${st(order.channel)} · ${order.buyerName} · ${order.phone} · ${st(order.carrier)} · ${tr("ส่งภายใน", "ship by")} ${localHM(order.shipBy)}`}
        actions={
          <>
            <StatusPill status={order.status} />
            <StatusPill status={order.paymentStatus} />
            <OrderPrintButton orderId={order.id} />
            {order.status === "awaiting_payment" ? <Button onClick={() => actions.markPaid(order.id)}>{tr("รับชำระ", "Mark paid")}</Button> : null}
            {order.status === "awaiting_stock" ? <Button variant="secondary" onClick={() => actions.retryOrder(order.id)}>↻ {tr("ลองจองใหม่", "Retry reserve")}</Button> : null}
            {order.status === "paid_reserved" ? <Button onClick={() => actions.allocate(order.id)}>{tr("จัดสรรล็อต", "Allocate lots")}</Button> : null}
            {canCancel ? (
              confirmCancel ? (
                <>
                  <Button
                    variant="danger"
                    onClick={() => {
                      actions.cancelOrder(order.id);
                      setConfirmCancel(false);
                    }}
                  >
                    {tr("ยืนยันยกเลิก", "Confirm cancel")}
                  </Button>
                  <Button variant="secondary" onClick={() => setConfirmCancel(false)}>
                    {tr("ไม่", "No")}
                  </Button>
                </>
              ) : (
                <Button variant="secondary" onClick={() => setConfirmCancel(true)}>
                  {tr("ยกเลิกออเดอร์", "Cancel order")}
                </Button>
              )
            ) : null}
          </>
        }
      />

      {order.status === "awaiting_stock" ? (
        <div role="status" className="rounded-lg border-2 border-dashed border-ink bg-silver p-4 text-sm">
          <b>{tr("สต็อกขายได้ไม่พอ", "Not enough sellable stock")}</b> -{" "}
          {tr(
            "ออเดอร์จะถูกล็อกอัตโนมัติเมื่อสินค้าผ่าน QC และจัดเก็บเข้าตำแหน่งแล้ว หรือกดลองจองใหม่",
            "The order is reserved automatically once stock passes QC and is put away, or retry manually.",
          )}
        </div>
      ) : null}

      <div>
        <h2 className="mb-3 text-base font-semibold">{tr("รายการสินค้า", "Lines")}</h2>
        <DataTable dense columns={lineCols} rows={order.lines} rowKey={(l) => l.id} />
        <div className="mt-2 text-right text-sm">
          {tr("รวม", "Total")} <b>฿{total.toLocaleString()}</b>
          {order.codAmount ? <span className="ml-2 text-muted">({tr("เก็บปลายทาง", "COD")} ฿{order.codAmount.toLocaleString()})</span> : null}
        </div>
        <div className="mt-2 text-sm text-muted">{order.address}</div>
      </div>
    </div>
  );
}
