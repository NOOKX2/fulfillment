"use client";

import Link from "next/link";
import { SkuThumb } from "@/components/features/products/SkuThumb";
import { OrderCheckButton } from "@/components/shared/orders/OrderCheckButton";
import { OrderPrintButton } from "@/components/shared/orders/OrderPrintButtons";
import { Badge } from "@/components/ui/Badge";
import type { waveOrderPickLists } from "@/lib/domain/pickLists";
import { useT } from "@/lib/i18n/useT";
import { useWms } from "@/lib/store/store";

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
  const skus = useWms((s) => s.data.skus);
  const muted = dark ? "text-silver-metal" : "text-muted";
  const rule = dark ? "border-silver-metal/40" : "border-silver-metal/50";
  const pendingCount = lists.filter(({ order }) => isPending(order.status)).length;
  const allChecked = lists.length > 0 && pendingCount === 0;

  if (lists.length > 0) {
    return (
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-ink">
            {tr("รายการที่ต้องหยิบต่อออเดอร์", "Pick list by order")}
          </h2>
          <div className={`text-sm tabular-nums ${muted}`}>
            {lists.length - pendingCount}/{lists.length} {tr("ตรวจแล้ว", "checked")}
          </div>
        </div>

        <ul className="space-y-5">
          {lists.map(({ order, lines, totalQty }) => {
            const checked = !isPending(order.status);
            return (
              <li
                key={order.id}
                className={`rounded-lg border-2 border-l-8 border-l-gold px-4 py-3.5 ${
                  checked
                    ? dark
                      ? "border-gold/40 bg-gold/10"
                      : "border-gold/40 bg-gold/5"
                    : dark
                      ? "border-silver-metal/40"
                      : "border-silver-metal/50"
                }`}
              >
                <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className={`font-mono text-base font-bold ${dark ? "text-gold" : "text-ink"}`}>
                      {order.channelOrderNo}
                    </div>
                    <div className={`mt-0.5 text-sm tabular-nums ${muted}`}>
                      {lines.length} {tr("รายการ", "lines")} · {totalQty} {tr("ชิ้น", "pcs")}
                    </div>
                  </div>
                  {checked ? (
                    <Badge tone="accent" icon="✓">
                      {tr("ตรวจแล้ว", "Checked")}
                    </Badge>
                  ) : null}
                </div>

                <ul className={`divide-y ${rule}`}>
                  {lines.map((ln) => {
                    const sku = skus.find((k) => k.id === ln.skuId);
                    return (
                      <li
                        key={`${ln.skuId}|${ln.binId ?? ""}`}
                        className="flex items-center gap-3 py-3 first:pt-1"
                      >
                        <SkuThumb sku={sku} size={48} />
                        <div className="min-w-0 flex-1">
                          {ln.binPath ? (
                            <div
                              className={`font-mono text-lg font-bold tracking-wide ${
                                dark ? "text-gold" : "text-gold-deep"
                              }`}
                            >
                              {ln.binPath}
                            </div>
                          ) : (
                            <div className={`text-sm font-medium ${muted}`}>
                              {tr("ยังไม่ระบุตำแหน่ง", "Location pending")}
                            </div>
                          )}
                          <div className={`mt-0.5 text-sm leading-snug ${dark ? "text-white" : "text-ink"}`}>
                            {ln.label}
                          </div>
                        </div>
                        <span className="shrink-0 tabular-nums text-xl font-bold text-ink">×{ln.qty}</span>
                      </li>
                    );
                  })}
                </ul>

                <div className={`mt-2 flex flex-wrap items-center justify-end gap-2 border-t pt-3 ${rule}`}>
                  {checked ? null : (
                    <OrderCheckButton orderId={order.id} onDark={dark} onConfirmed={onConfirm} />
                  )}
                  <OrderPrintButton orderId={order.id} onDark={dark} />
                </div>
              </li>
            );
          })}
        </ul>

        {!pda && allChecked && active ? (
          <div className={`mt-5 border-t pt-3 ${rule}`}>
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
      </section>
    );
  }

  if (!active || pda) return null;
  return (
    <section>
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
    </section>
  );
}
