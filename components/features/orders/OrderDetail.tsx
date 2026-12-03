"use client";

import Link from "next/link";
import { useState } from "react";
import { OrderPrintButton } from "@/components/shared/orders/OrderPrintButtons";
import { Badge, StatusPill } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle, EmptyState } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { localDate, localHM, nowISO } from "@/lib/clock";
import { atp } from "@/lib/domain/core";
import { skuLabel } from "@/lib/domain/format";
import type { Allocation, OrderLine } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";
import { useToday } from "@/lib/useToday";
import {
  formatDuration,
  NOT_CANCELLABLE,
  nextAction,
  shipUrgency,
  stepsDone,
} from "./orderUtil";

type StepState = "done" | "active" | "todo";

export function OrderDetail({ orderId }: { orderId: string }) {
  const { tr, lang, st } = useT();
  const data = useWms((s) => s.data);
  const today = useToday();
  const [now] = useState(() => nowISO());
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [copied, setCopied] = useState(false);
  const order = data.orders.find((o) => o.id === orderId);

  if (!order) {
    return (
      <EmptyState>
        {tr("ไม่พบออเดอร์", "Order not found")}{" "}
        <Link href="/admin/orders" className="text-gold-deep underline">
          {tr("กลับรายการ", "Back to list")}
        </Link>
      </EmptyState>
    );
  }

  const total = order.lines.reduce((n, l) => n + l.qty * l.unitPrice, 0);
  const qtyTotal = order.lines.reduce((n, l) => n + l.qty, 0);
  const canCancel = !NOT_CANCELLABLE.includes(order.status);
  const na = nextAction(order.status);
  const urgency = shipUrgency(order, now);
  const showAtp = order.status === "awaiting_stock";

  const wave = order.waveId ? data.waves.find((w) => w.id === order.waveId) : undefined;
  const shipment =
    data.shipments.find((s) => s.id === order.shipmentId) ?? data.shipments.find((s) => s.orderId === order.id);
  const pack = [...data.packSessions].reverse().find((p) => p.orderId === order.id);
  const manifest = shipment?.manifestId ? data.manifests.find((m) => m.id === shipment.manifestId) : undefined;
  const allocs = data.allocations.filter((a) => a.orderId === order.id && a.status !== "cancelled");
  const hasAlloc = allocs.length > 0;
  const binOf = (a: Allocation) => data.bins.find((b) => b.id === a.binId)?.barcode ?? a.binId;

  const fullAddress = [order.buyerName, order.phone, order.address].join("\n");
  const copyAddress = () => {
    void navigator.clipboard?.writeText(fullAddress).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  const done = stepsDone(order.status);
  const packingState: StepState = done >= 1 ? "done" : "active";
  const shippingState: StepState = done >= 2 ? "done" : done === 1 ? "active" : "todo";

  const packingSub =
    packingState === "done"
      ? tr("แพ็กแล้ว", "Packed")
      : order.status === "packing"
        ? tr("กำลังแพ็กที่โต๊ะ", "Packing on bench")
        : order.status === "picking" || order.status === "in_wave" || order.status === "picked"
          ? wave
            ? `${st(order.status)} · ${wave.name}`
            : st(order.status)
          : order.status === "awaiting_payment" || order.status === "awaiting_stock"
            ? st(order.status)
            : st(order.status);

  const shippingSub =
    shippingState === "todo"
      ? tr("ต้องแพ็กก่อน", "Pack first")
      : shippingState === "done"
        ? shipment?.trackingNo
          ? `${tr("ส่งมอบแล้ว", "Handed over")} · ${shipment.trackingNo}`
          : tr("ส่งมอบแล้ว", "Handed over")
        : shipment
          ? `${shipment.trackingNo} · ${st(shipment.status)}`
          : tr("รอออกใบปะหน้า / ส่งมอบ", "Awaiting label / handover");

  const pipelineSteps: { title: string; sub: string; state: StepState; href?: string }[] = [
    {
      title: tr("1. กำลังแพ็ก", "1. Packing"),
      sub: packingSub,
      state: packingState,
      href: pack ? "/admin/pack" : undefined,
    },
    {
      title: tr("2. จัดส่ง", "2. Shipping"),
      sub: shippingSub,
      state: shippingState,
      href: manifest ? `/admin/shipping/manifests/${manifest.id}` : undefined,
    },
  ];

  const events: { at: string; label: string }[] = [
    { at: order.createdAt, label: tr("สร้างออเดอร์", "Order created") },
    ...(order.paidAt ? [{ at: order.paidAt, label: tr("ชำระเงินแล้ว", "Payment received") }] : []),
    ...(wave?.releasedAt ? [{ at: wave.releasedAt, label: `${tr("ปล่อยรอบหยิบ", "Wave released")} ${wave.name}` }] : []),
    ...(pack ? [{ at: pack.startedAt, label: tr("เริ่มแพ็ก", "Packing started") }] : []),
    ...(shipment ? [{ at: shipment.labelPrintedAt, label: `${tr("ออกใบปะหน้า", "Label printed")} ${shipment.trackingNo}` }] : []),
    ...(shipment?.handedOverAt ? [{ at: shipment.handedOverAt, label: tr("ส่งมอบขนส่ง", "Handed to carrier") }] : []),
    ...(order.cancelledAt ? [{ at: order.cancelledAt, label: tr("ยกเลิกออเดอร์", "Order cancelled") }] : []),
  ].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));

  const lineCols: Column<OrderLine>[] = [
    { key: "sku", header: tr("สินค้า", "SKU"), cell: (l) => skuLabel(data.skus.find((k) => k.id === l.skuId), lang) },
    { key: "qty", header: tr("จำนวน", "Qty"), align: "right", cell: (l) => <b>{l.qty}</b> },
    { key: "price", header: tr("ราคา/หน่วย", "Unit price"), align: "right", cell: (l) => `฿${l.unitPrice.toLocaleString()}` },
    {
      key: "sub",
      header: tr("รวม", "Subtotal"),
      align: "right",
      cell: (l) => <span className="tabular-nums">฿{(l.qty * l.unitPrice).toLocaleString()}</span>,
    },
    ...(hasAlloc
      ? ([
          {
            key: "alloc",
            header: tr("ล็อต / ตำแหน่ง", "Lot / bin"),
            cell: (l: OrderLine) => {
              const rows = allocs.filter((a) => a.lineId === l.id);
              if (rows.length === 0) return <span className="text-muted">-</span>;
              return (
                <ul className="space-y-0.5 text-xs">
                  {rows.map((a) => (
                    <li key={a.id} className="whitespace-nowrap">
                      <span className="font-mono">{a.lotNo}</span> · {binOf(a)}
                      {a.picked > 0 ? ` · ${a.picked}/${a.qty}` : ""}
                    </li>
                  ))}
                </ul>
              );
            },
          },
        ] as Column<OrderLine>[])
      : []),
    ...(showAtp
      ? ([
          {
            key: "atp",
            header: tr("พร้อมขาย", "ATP"),
            align: "right" as const,
            cell: (l: OrderLine) => {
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
        ] as Column<OrderLine>[])
      : []),
  ];

  const flowLinks = [
    wave ? (
      <Link key="wave" href="/admin/waves" className="text-gold-deep underline">
        {wave.name}
      </Link>
    ) : null,
    pack ? (
      <Link key="pack" href="/admin/pack" className="text-gold-deep underline">
        {tr("โต๊ะแพ็ก", "Pack bench")}
      </Link>
    ) : null,
    manifest ? (
      <Link key="manifest" href={`/admin/shipping/manifests/${manifest.id}`} className="text-gold-deep underline">
        {manifest.manifestNo}
      </Link>
    ) : null,
  ].filter(Boolean);

  return (
    <div className="space-y-8">
      <div>
        <Link href="/admin/orders" className="text-sm text-gold-deep underline">
          ← {tr("กลับรายการ", "Back to orders")}
        </Link>
      </div>

      {/* Identity + actions — no box */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{order.channelOrderNo}</h1>
            <StatusPill status={order.status} />
            <StatusPill status={order.paymentStatus} />
            {urgency.level === "overdue" ? (
              <Badge tone="danger" icon="⚠">
                {tr(`เกิน ${formatDuration(urgency.minutes, tr)}`, `${formatDuration(urgency.minutes, tr)} late`)}
              </Badge>
            ) : urgency.level === "soon" ? (
              <Badge tone="accent" icon="◔">
                {tr(`เหลือ ${formatDuration(urgency.minutes, tr)}`, `${formatDuration(urgency.minutes, tr)} left`)}
              </Badge>
            ) : null}
          </div>
          <p className="text-sm text-muted">
            {st(order.channel)} · {tr("ส่งภายใน", "Ship by")}{" "}
            <span className="tabular-nums text-ink">{localHM(order.shipBy)}</span>
            <span className="mx-1.5 text-silver-metal">·</span>
            {tr("สร้าง", "Created")} {localDate(order.createdAt)} {localHM(order.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {na === "markPaid" ? <Button onClick={() => actions.markPaid(order.id)}>{tr("รับชำระ", "Mark paid")}</Button> : null}
          {na === "retry" ? <Button onClick={() => actions.retryOrder(order.id)}>↻ {tr("ลองจองใหม่", "Retry reserve")}</Button> : null}
          {na === "allocate" ? <Button onClick={() => actions.allocate(order.id)}>{tr("จัดสรรล็อต", "Allocate lots")}</Button> : null}
          <OrderPrintButton orderId={order.id} />
          {canCancel ? (
            confirmCancel ? (
              <>
                <span className="text-sm font-semibold">{tr("ยืนยันยกเลิก?", "Confirm cancel?")}</span>
                <Button
                  variant="danger"
                  onClick={() => {
                    actions.cancelOrder(order.id);
                    setConfirmCancel(false);
                  }}
                >
                  {tr("ยืนยัน", "Confirm")}
                </Button>
                <Button variant="secondary" onClick={() => setConfirmCancel(false)}>
                  {tr("ไม่", "No")}
                </Button>
              </>
            ) : (
              <Button variant="ghost" onClick={() => setConfirmCancel(true)}>
                {tr("ยกเลิกออเดอร์", "Cancel")}
              </Button>
            )
          ) : null}
        </div>
      </header>

      {order.status === "cancelled" ? (
        <p className="text-sm text-muted">✕ {tr("ออเดอร์ถูกยกเลิก", "Order cancelled")}</p>
      ) : (
        <Card>
          <CardTitle>{tr("ภาพรวมขั้นตอน", "Pipeline overview")}</CardTitle>
          <ol className="flex flex-col gap-2 md:flex-row md:items-center">
            {pipelineSteps.map((s, i) => (
              <li
                key={s.title}
                className="flex flex-1 items-center gap-2"
                aria-current={s.state === "active" ? "step" : undefined}
              >
                <div
                  className={`flex-1 rounded-md border-2 px-3 py-1.5 ${
                    s.state === "done"
                      ? "border-gold-deep bg-gold text-ink"
                      : s.state === "active"
                        ? "border-gold bg-white text-ink"
                        : "border-dashed border-muted bg-white text-muted"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-sm font-semibold">
                    <span aria-hidden>{s.state === "done" ? "✓" : s.state === "active" ? "●" : "○"}</span>
                    {s.title}
                  </div>
                  <div className={`text-[11px] leading-tight ${s.state === "active" ? "text-muted" : ""}`}>
                    {s.sub}
                  </div>
                  {s.href ? (
                    <Link
                      href={s.href}
                      className="mt-1 inline-block text-xs font-semibold text-gold-deep underline underline-offset-2"
                    >
                      {tr("เปิดหน้านี้ →", "Open page →")}
                    </Link>
                  ) : null}
                </div>
                {i < pipelineSteps.length - 1 ? (
                  <span aria-hidden className="hidden text-base text-muted md:inline">
                    →
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        </Card>
      )}

      {order.status === "awaiting_stock" ? (
        <div role="status" className="rounded-lg border-2 border-dashed border-ink bg-silver p-4 text-sm">
          <b>{tr("สต็อกขายได้ไม่พอ", "Not enough sellable stock")}</b>
          {" — "}
          {tr(
            "จะล็อกอัตโนมัติเมื่อผ่าน QC และจัดเก็บ หรือกดลองจองใหม่",
            "Reserved automatically after QC + putaway, or retry manually.",
          )}
          {order.shortBy && Object.keys(order.shortBy).length > 0 ? (
            <ul className="mt-2 list-disc pl-5">
              {Object.entries(order.shortBy).map(([skuId, n]) => (
                <li key={skuId}>
                  {skuLabel(data.skus.find((k) => k.id === skuId), lang)} — <b>{tr(`ขาด ${n}`, `short ${n}`)}</b>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.7fr)_minmax(16rem,0.9fr)]">
        {/* Lines */}
        <section>
          <h2 className="mb-3 text-base font-semibold">
            {tr("รายการสินค้า", "Lines")}
            <span className="ml-2 text-sm font-normal text-muted">
              {order.lines.length} {tr("รายการ", "lines")} · {qtyTotal} {tr("ชิ้น", "pcs")}
            </span>
          </h2>
          <DataTable dense columns={lineCols} rows={order.lines} rowKey={(l) => l.id} />
          <div className="mt-3 text-right text-sm">
            {tr("รวม", "Total")} <b className="text-lg tabular-nums">฿{total.toLocaleString()}</b>
            {order.codAmount ? (
              <span className="ml-2 text-muted">
                ({tr("COD", "COD")} ฿{order.codAmount.toLocaleString()})
              </span>
            ) : null}
          </div>
        </section>

        {/* Context — typography only, no cards */}
        <aside className="space-y-7 text-sm">
          <section>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h2 className="text-xs font-semibold tracking-wide text-muted uppercase">
                {tr("ลูกค้า", "Customer")}
              </h2>
              <button
                type="button"
                onClick={copyAddress}
                className="text-xs font-medium text-gold-deep hover:underline"
              >
                {copied ? `✓ ${tr("คัดลอกแล้ว", "Copied")}` : tr("คัดลอกที่อยู่", "Copy address")}
              </button>
            </div>
            <p className="font-semibold">{order.buyerName}</p>
            <p className="text-muted">{order.phone}</p>
            <p className="mt-1.5 leading-relaxed text-ink/90">{order.address}</p>
          </section>

          <section>
            <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">
              {tr("ขนส่ง", "Shipping")}
            </h2>
            <p>
              {st(order.carrier)}
              {shipment?.late ? (
                <Badge tone="outline" icon="!" className="ml-2">
                  {shipment.lateNote ?? tr("ส่งล่าช้า", "Late")}
                </Badge>
              ) : null}
            </p>
            {shipment ? (
              <div className="mt-1.5 space-y-1">
                <p>
                  <span className="font-mono text-xs font-semibold">{shipment.trackingNo}</span>
                  <span className="mx-1.5 text-silver-metal">·</span>
                  <StatusPill status={shipment.status} />
                </p>
                <p className="text-muted">
                  {[
                    shipment.weightG ? `${shipment.weightG.toLocaleString()} g` : null,
                    shipment.boxSize,
                    shipment.stagingLane ? `${tr("เลน", "Lane")} ${shipment.stagingLane}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            ) : (
              <p className="mt-1 text-muted">{tr("ยังไม่ออกใบปะหน้า", "No shipping label yet")}</p>
            )}
          </section>

          {flowLinks.length > 0 ? (
            <section>
              <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">
                {tr("ในคลัง", "In warehouse")}
              </h2>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1">{flowLinks}</p>
            </section>
          ) : null}
        </aside>
      </div>

      {/* History collapsed by default */}
      <details className="border-t border-silver pt-4">
        <summary className="cursor-pointer text-sm font-semibold text-muted hover:text-ink">
          {tr("ประวัติ", "History")} ({events.length})
        </summary>
        <ol className="mt-3 space-y-2 pl-1">
          {events.map((e, i) => (
            <li key={`${e.at}-${i}`} className="flex gap-3 text-sm">
              <span className="w-28 shrink-0 tabular-nums text-muted">
                {localDate(e.at)} {localHM(e.at)}
              </span>
              <span>{e.label}</span>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}
