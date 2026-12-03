"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { PickFlow } from "@/components/features/pick/PickFlow";
import { waveOrderPickLists } from "@/lib/domain/pickLists";
import { StatusPill } from "@/components/ui/Badge";
import { ProgressBar } from "@/components/ui/Card";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";

function isWaveDone(status: string) {
  return status === "picked" || status === "closed";
}

function isWaveActive(status: string) {
  return status === "released" || status === "picking";
}

export function PdaPickList() {
  const { tr, st, lang } = useT();
  const data = useWms((s) => s.data);

  // Auto-build + release waves from paid/allocated orders so the floor can pick
  // without a separate console "release wave" step.
  useEffect(() => {
    actions.ensureReleasedWaves();
  }, []);

  const waves = useMemo(() => {
    return data.waves
      .filter((w) => isWaveActive(w.status) || isWaveDone(w.status))
      .slice()
      .sort((a, b) => {
        const ar = isWaveDone(a.status) ? 1 : 0;
        const br = isWaveDone(b.status) ? 1 : 0;
        if (ar !== br) return ar - br;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [data.waves]);

  const activeCount = waves.filter((w) => isWaveActive(w.status)).length;

  return (
    <div>
      <h1 className="mb-1 text-xl font-bold">{tr("รอบหยิบ", "Pick waves")}</h1>
      <p className="mb-3 text-sm text-muted">
        {tr(
          `พร้อมหยิบ ${activeCount} · ทั้งหมด ${waves.length}`,
          `${activeCount} ready · ${waves.length} total`,
        )}
      </p>
      {waves.length === 0 ? (
        <p className="text-muted">
          {tr(
            "ยังไม่มีออเดอร์พร้อมหยิบ – รอรับชำระและล็อกสต็อกจากคอนโซลก่อน",
            "No orders ready to pick – waiting for paid orders with reserved stock.",
          )}
        </p>
      ) : null}
      <ul className="space-y-4">
        {waves.map((w) => {
          const tasks = data.pickTasks.filter((t) => t.waveId === w.id);
          const done = tasks.filter((t) => t.status !== "pending").length;
          const lists = waveOrderPickLists(data, w.orderIds, lang);
          const skuCount = new Set(lists.flatMap((x) => x.lines.map((l) => l.skuId))).size;
          const finished = isWaveDone(w.status);
          const checkedOrders = lists.filter(
            ({ order }) => order.status !== "in_wave" && order.status !== "picking",
          ).length;
          return (
            <li key={w.id} className="rounded-lg border-2 border-silver-metal/40">
              <Link
                href={`/staff/pick/${w.id}`}
                className={`block min-h-14 border-l-8 py-4 pl-3.5 pr-3 hover:bg-white/5 ${
                  finished ? "border-gold/50 bg-gold/10" : "border-gold"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-lg font-bold leading-snug text-ink">
                      {finished ? (
                        <span aria-hidden className="text-gold-deep">
                          ✓
                        </span>
                      ) : null}
                      {w.name}
                    </div>
                    <div className="mt-0.5 text-sm text-muted">
                      {st(w.strategy)}
                      {w.carrier ? ` · ${st(w.carrier)}` : ""} · {w.orderIds.length}{" "}
                      {tr("ออเดอร์", "orders")} · {skuCount} {tr("สินค้า", "SKUs")}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 pt-1 text-sm font-semibold ${finished ? "text-muted" : "text-gold-deep"}`}
                  >
                    {finished ? tr("หยิบครบแล้ว", "Picked") : <StatusPill status={w.status} />}
                  </span>
                </div>
                <ul className="mt-3 space-y-3">
                  {lists.slice(0, 3).map(({ order, lines, totalQty }) => {
                    const orderDone = order.status !== "in_wave" && order.status !== "picking";
                    return (
                      <li
                        key={order.id}
                        className={`flex items-center justify-between gap-3 rounded-control border px-3 py-3 ${
                          orderDone
                            ? "border-gold/40 bg-gold/10"
                            : "border-silver-metal/50 bg-white"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            aria-hidden
                            className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                              orderDone
                                ? "bg-gold text-ink"
                                : "border border-silver-metal/60 text-muted"
                            }`}
                          >
                            {orderDone ? "✓" : "○"}
                          </span>
                          <span className="min-w-0">
                            <span className="block font-mono text-sm font-semibold text-ink">
                              {order.channelOrderNo}
                            </span>
                            <span className="block text-xs text-muted">{st(order.channel)}</span>
                          </span>
                        </span>
                        <span className="shrink-0 text-right text-sm tabular-nums text-muted">
                          <span className="block font-medium text-ink">
                            {lines.length} {tr("รายการ", "lines")}
                          </span>
                          <span className="block text-xs">×{totalQty}</span>
                        </span>
                      </li>
                    );
                  })}
                  {lists.length > 3 ? (
                    <li className="px-1 text-xs font-medium text-muted">
                      +{lists.length - 3} {tr("ออเดอร์", "orders")}
                    </li>
                  ) : null}
                </ul>
                <div className="mt-2 mb-1 flex justify-between gap-2 text-sm tabular-nums">
                  <span>
                    {done} / {tasks.length} {tr("จุดหยิบ", "stops")}
                  </span>
                  <span className="text-muted">
                    {checkedOrders}/{lists.length} {tr("ตรวจแล้ว", "checked")}
                  </span>
                </div>
                <ProgressBar value={done} max={Math.max(tasks.length, 1)} />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function PdaPick({ waveId }: { waveId: string }) {
  const { tr } = useT();
  return (
    <div className="w-full">
      <Link href="/staff/pick" className="mb-2 inline-block text-sm text-gold-deep underline underline-offset-2">
        ← {tr("รอบหยิบ", "Waves")}
      </Link>
      <PickFlow waveId={waveId} pda />
    </div>
  );
}
