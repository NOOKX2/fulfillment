"use client";

import { WaveOrdersPrintButton } from "@/components/shared/orders/OrderPrintButtons";
import { StatusPill } from "@/components/ui/Badge";
import { Card, ProgressBar } from "@/components/ui/Card";
import type { Wave } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";

export function PickHeader({
  wave,
  pda,
  pickedOrderCount,
  doneCount,
  taskCount,
}: {
  wave: Wave;
  pda: boolean;
  pickedOrderCount: number;
  doneCount: number;
  taskCount: number;
}) {
  const { tr } = useT();
  const dark = false; // PDA uses the light theme (see .pda-light)
  const muted = dark ? "text-silver-metal" : "text-muted";
  return (
    <Card dark={dark}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-lg font-bold">{wave.name}</div>
          <div className={`text-sm ${muted}`}>
            {tr("หยิบรวมสินค้าเดียวกัน", "Batch same SKU")} · {wave.orderIds.length}{" "}
            {tr("ออเดอร์", "orders")}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!pda && wave.orderIds.length > 0 ? (
            <WaveOrdersPrintButton orderIds={wave.orderIds} onDark={dark} />
          ) : null}
          <StatusPill status={wave.status} />
        </div>
      </div>
      <div className="mt-3">
        <div className="mb-1 text-sm tabular-nums">
          {pickedOrderCount} / {wave.orderIds.length} {tr("ออเดอร์", "orders")}
          <span className={`mx-2 ${muted}`}>·</span>
          {doneCount} / {taskCount} {tr("จุดหยิบ", "stops")}
        </div>
        <ProgressBar value={pickedOrderCount} max={wave.orderIds.length || 1} />
      </div>
    </Card>
  );
}
