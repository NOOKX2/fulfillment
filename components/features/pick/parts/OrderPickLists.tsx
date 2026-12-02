"use client";

import Link from "next/link";
import { OrderCheckButton } from "@/components/shared/orders/OrderCheckButton";
import { OrderPrintButton } from "@/components/shared/orders/OrderPrintButtons";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import type { waveOrderPickLists } from "@/lib/domain/pickLists";
import { useT } from "@/lib/i18n/useT";

type OrderLists = ReturnType<typeof waveOrderPickLists>;

function isPending(status: string) {
  return status === "in_wave" || status === "picking";
}

export function OrderPickLists({
  lists,
  active,
  pda,
  dark,
  packListHref,
  onConfirm,
}: {
  lists: OrderLists;
  active: boolean;
  pda: boolean;
  dark: boolean;
  packListHref: string;
  onConfirm: (orderId: string) => boolean;
}) {
  const { tr } = useT();
  const muted = dark ? "text-silver-metal" : "text-muted";
  const border = dark ? "border-silver-metal/40" : "border-silver-metal";
  const pendingCount = lists.filter(({ order }) => isPending(order.status)).length;
  const allChecked = lists.length > 0 && pendingCount === 0;

  if (lists.length > 0) {
    return (
      <Card dark={dark}>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold">
            {tr("รายการที่ต้องหยิบต่อออเดอร์", "Pick list by order")}
          </div>
          <div className={`text-xs tabular-nums ${muted}`}>
            {lists.length - pendingCount}/{lists.length} {tr("ตรวจแล้ว", "checked")}
          </div>
        </div>
        <ul className="space-y-3">
          {lists.map(({ order, lines, totalQty }) => {
            const checked = !isPending(order.status);
            return (
              <li
                key={order.id}
                className={`rounded-lg border px-3 py-2 ${
                  checked
                    ? dark
                      ? "border-gold/50 bg-gold/10"
                      : "border-gold bg-gold/10"
                    : border
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div
                      className={`font-mono text-sm font-semibold ${
                        dark ? "text-gold" : "text-gold-deep"
                      }`}
                    >
                      {order.channelOrderNo}
                    </div>
                    <div className={`mt-0.5 text-xs tabular-nums ${muted}`}>
                      {lines.length} {tr("รายการ", "lines")} · {totalQty} {tr("ชิ้น", "pcs")}
                    </div>
                  </div>
                  {checked ? (
                    <Badge tone="accent" icon="✓">
                      {tr("ตรวจแล้ว", "Checked")}
                    </Badge>
                  ) : null}
                </div>
                <ul className="mt-2 space-y-2 text-sm">
                  {lines.map((ln) => (
                    <li
                      key={`${ln.skuId}|${ln.binId ?? ""}`}
                      className={`flex items-start justify-between gap-2 ${
                        checked ? muted : ""
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                          <span className={`text-[11px] ${muted}`}>
                            {tr("ช่อง", "Bin")}
                          </span>
                          {ln.binPath ? (
                            <span
                              className={`font-mono text-base font-bold tracking-wide ${
                                checked
                                  ? muted
                                  : dark
                                    ? "text-gold"
                                    : "text-gold-deep"
                              }`}
                            >
                              {ln.binPath}
                            </span>
                          ) : (
                            <span className={`text-xs ${muted}`}>
                              {tr("ยังไม่ระบุตำแหน่ง", "Location pending")}
                            </span>
                          )}
                        </div>
                        <div className={`mt-0.5 leading-snug ${checked ? muted : ""}`}>
                          {ln.label}
                        </div>
                      </div>
                      <span className="shrink-0 pt-0.5 tabular-nums text-base font-bold">
                        ×{ln.qty}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className={`mt-2 flex flex-wrap items-center justify-end gap-2 border-t pt-2 ${border}`}>
                  {checked ? (
                    <span className={`text-sm font-semibold ${dark ? "text-gold" : "text-gold-deep"}`}>
                      ✓ {tr("ตรวจแล้ว", "Checked")}
                    </span>
                  ) : (
                    <OrderCheckButton orderId={order.id} onDark={dark} onConfirmed={onConfirm} />
                  )}
                  <OrderPrintButton orderId={order.id} onDark={dark} />
                </div>
              </li>
            );
          })}
        </ul>
        {/* Console only — PDA keeps just the order cards. */}
        {!pda && allChecked && active ? (
          <div className={`mt-3 border-t pt-3 ${border}`}>
            <p className={`text-sm ${muted}`}>
              {tr("ตรวจครบทุกออเดอร์แล้ว — ไปโต๊ะแพ็กได้", "All orders checked — ready for the pack bench.")}
            </p>
            <Link
              href={packListHref}
              className="mt-2 inline-flex min-h-11 items-center rounded-control bg-gold px-4 text-sm font-semibold text-ink"
            >
              {tr("ไปโต๊ะแพ็ก", "Go to pack bench")}
            </Link>
          </div>
        ) : null}
      </Card>
    );
  }

  if (!active || pda) return null;
  return (
    <Card dark={dark}>
      <p className={`text-sm ${muted}`}>
        {tr(
          "ไม่มีออเดอร์ค้างในรอบนี้ — ไปแพ็กออเดอร์ที่ยืนยันแล้ว",
          "No orders left in this wave — pack the confirmed orders.",
        )}
      </p>
      <Link
        href={packListHref}
        className="mt-2 inline-flex min-h-11 items-center rounded-control bg-gold px-4 text-sm font-semibold text-ink"
      >
        {tr("ไปโต๊ะแพ็ก", "Go to pack bench")}
      </Link>
    </Card>
  );
}
