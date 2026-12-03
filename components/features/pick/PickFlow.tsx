"use client";

import { ScanSimulator } from "@/components/scan/ScanSimulator";
import { Card } from "@/components/ui/Card";
import { useT } from "@/lib/i18n/useT";
import { HandoffCard } from "./parts/HandoffCard";
import { OrderPickLists } from "./parts/OrderPickLists";
import { PickHeader } from "./parts/PickHeader";
import { ScanPanel } from "./parts/ScanPanel";
import { StopCard } from "./parts/StopCard";
import { UpNextCard } from "./parts/UpNextCard";
import { WaveInactiveCard } from "./parts/WaveInactiveCard";
import { usePickFlow } from "./usePickFlow";

/** Route-ordered pick flow: scan the bin label, then each unit. Console and PDA share it. */
export function PickFlow({ waveId, pda = false }: { waveId: string; pda?: boolean }) {
  const { tr } = useT();
  const f = usePickFlow(waveId, pda);
  const { wave, task, sku, bin } = f;

  if (!wave) return <p>{tr("ไม่พบรอบหยิบ", "Wave not found")}</p>;
  const dark = false; // PDA uses the light theme (see .pda-light)
  const active = wave.status === "released" || wave.status === "picking";

  return (
    <div className="space-y-5">
      <PickHeader
        wave={wave}
        pda={pda}
        pickedOrderCount={f.pickedOrderCount}
        doneCount={f.doneCount}
        taskCount={f.tasks.length}
      />

      {/* PDA: only the order list (checked state stays on page). Console keeps handoff + pack CTA. */}
      {f.handoff && !pda ? (
        <HandoffCard handoff={f.handoff} dark={dark} onNext={f.clearHandoff} />
      ) : null}

      <OrderPickLists
        lists={f.orderLists}
        active={active}
        pda={pda}
        dark={dark}
        packListHref={f.packListHref}
        onConfirm={f.confirmOrder}
      />

      {/* PDA: pick list only — no per-stop scan UI / extra shipping CTAs. */}
      {!active && !(pda && f.orderLists.length > 0) ? (
        <WaveInactiveCard wave={wave} pda={pda} packListHref={f.packListHref} />
      ) : pda ? null : !task || !sku || !bin ? (
        <Card dark={dark}>{tr("ไม่มีจุดหยิบค้าง", "No pending stops")}</Card>
      ) : (
        <>
          <StopCard
            task={task}
            taskCount={f.tasks.length}
            sku={sku}
            bin={bin}
            toteId={f.tote?.id ?? task.toteId}
            orders={f.taskOrders}
            dark={dark}
          />
          <ScanPanel task={task} pda={pda} dark={dark} onScan={f.onScan} />
          {f.pending.length > 1 ? (
            <UpNextCard upcoming={f.pending.slice(1, 4)} data={f.data} dark={dark} />
          ) : null}
          <ScanSimulator chips={f.chips} onScan={f.onScan} dark={dark} />
        </>
      )}
    </div>
  );
}
