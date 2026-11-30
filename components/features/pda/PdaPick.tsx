"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { PickFlow } from "@/components/features/pick/PickFlow";
import { waveOrderPickLists } from "@/lib/domain/pickLists";
import { Badge, StatusPill } from "@/components/ui/Badge";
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
      <p className="mb-3 text-sm text-silver-metal">
        {tr(
          `พร้อมหยิบ ${activeCount} · ทั้งหมด ${waves.length}`,
          `${activeCount} ready · ${waves.length} total`,
        )}
      </p>
      {waves.length === 0 ? (
        <p className="text-silver-metal">
          {tr(
            "ยังไม่มีออเดอร์พร้อมหยิบ – รับชำระและล็อกสต็อกที่คอนโซลก่อน",
            "No orders ready to pick – mark paid and reserve stock in the console first.",
          )}{" "}
          <Link href="/console/orders" className="text-gold underline underline-offset-2">
            ← {tr("ไปคำสั่งซื้อ", "Go to orders")}
          </Link>
        </p>
      ) : null}
      <ul className="space-y-3">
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
            <li key={w.id}>
              <Link
                href={`/pda/pick/${w.id}`}
                className={`block rounded-lg border p-4 hover:border-gold ${
                  finished ? "border-gold/50 bg-gold/10" : "border-silver-metal/50"
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="text-lg font-bold">{w.name}</span>
                  {finished ? (
                    <Badge tone="accent" icon="✓">
                      {tr("หยิบครบแล้ว", "Picked")}
                    </Badge>
                  ) : (
                    <StatusPill status={w.status} />
                  )}
                </div>
                <div className="mb-2 text-sm text-silver-metal">
                  {st(w.strategy)} · {w.carrier ? st(w.carrier) : ""} · {w.orderIds.length}{" "}
                  {tr("ออเดอร์", "orders")} · {skuCount} {tr("สินค้า", "SKUs")}
                </div>
                <ul className="mb-3 space-y-1 text-sm">
                  {lists.slice(0, 3).map(({ order, lines, totalQty }) => {
                    const orderDone = order.status !== "in_wave" && order.status !== "picking";
                    return (
                      <li key={order.id} className="flex justify-between gap-2 text-silver-metal">
                        <span className="flex min-w-0 items-center gap-1.5 font-mono text-xs text-gold">
                          {orderDone ? <span aria-hidden>✓</span> : null}
                          {order.channelOrderNo}
                        </span>
                        <span className="tabular-nums">
                          {lines.length} {tr("รายการ", "lines")} · ×{totalQty}
                        </span>
                      </li>
                    );
                  })}
                  {lists.length > 3 ? (
                    <li className="text-xs text-silver-metal">
                      +{lists.length - 3} {tr("ออเดอร์", "orders")}
                    </li>
                  ) : null}
                </ul>
                <div className="mb-1 flex justify-between gap-2 text-sm tabular-nums">
                  <span>
                    {done} / {tasks.length} {tr("จุดหยิบ", "stops")}
                  </span>
                  <span className="text-silver-metal">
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
    <div>
      <Link href="/pda/pick" className="mb-2 inline-block text-sm text-gold underline underline-offset-2">
        ← {tr("รอบหยิบ", "Waves")}
      </Link>
      <PickFlow waveId={waveId} pda />
    </div>
  );
}
