"use client";

import { useState } from "react";
import { PoChecklistPanel } from "@/components/features/inbound/PoChecklistSheet";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { PathBreadcrumb } from "@/components/ui/PathBreadcrumb";
import { binCapacityFor, binLoad } from "@/lib/domain/core";
import { skuLabel } from "@/lib/domain/format";
import type { AppState, Bin, PutawayTask, Sku } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";
import { PutawayMapGuide } from "./PutawayMapGuide";

/** Resolve ASN for a putaway task via matching receipt (sku + lot, else receiving bin). */
function asnIdForTask(data: AppState, task: PutawayTask): string | undefined {
  const byLot = data.receipts.find((r) => r.skuId === task.skuId && r.lotNo === task.lotNo);
  if (byLot) return byLot.asnId;
  const byBin = data.receipts.find(
    (r) => r.skuId === task.skuId && r.receivingBinId === task.fromBinId,
  );
  return byBin?.asnId;
}

/** Putaway-specific status copy - clearer than the generic "in progress" label. */
export function putawayStatusLabel(
  status: PutawayTask["status"],
  tr: (th: string, en: string) => string,
): string {
  switch (status) {
    case "suggested":
      return tr("รอเก็บ", "Ready");
    case "in_progress":
      return tr("รอช่อง", "Pick bin");
    case "completed":
      return tr("เสร็จสิ้น", "Completed");
    case "cancelled":
      return tr("ยกเลิก", "Cancelled");
  }
}

function binFill(data: AppState, bin: Bin, sku: Sku, needQty: number) {
  const load = binLoad(data, bin.id);
  const freeQty = binCapacityFor(data, bin, sku);
  const onHand = data.stock.filter((r) => r.binId === bin.id && r.qty > 0).reduce((n, r) => n + r.qty, 0);
  return {
    freeQty,
    onHand,
    weightG: load.weightG,
    maxWeightG: bin.maxWeightG,
    fits: freeQty >= needQty,
  };
}

/** After QC: pick the suggested shelf/bin — no product scan. */
export function PutawayFlow({ taskId, pda = false }: { taskId: string; pda?: boolean }) {
  const { tr, lang } = useT();
  const data = useWms((s) => s.data);
  const task = data.putaway.find((t) => t.id === taskId);
  const bins = data.bins;
  const skus = data.skus;
  const [confirmBinId, setConfirmBinId] = useState<string | null>(null);

  const sku = skus.find((k) => k.id === task?.skuId);
  const finished = task?.status === "completed" || task?.status === "cancelled";
  const confirmBin = confirmBinId ? bins.find((b) => b.id === confirmBinId) : undefined;
  const confirmFill =
    confirmBin && sku && task ? binFill(data, confirmBin, sku, task.qty) : null;

  if (!task || !sku) return null;
  const dark = false; // PDA uses the light theme (see .pda-light)
  const chosen = bins.find((b) => b.id === task.chosenBinId);
  const sectionGap = pda ? "space-y-2" : "space-y-4";
  const cardPad = pda ? "!p-3" : "";
  const asnId = asnIdForTask(data, task);

  const confirmPick = (bin: Bin) => {
    actions.putawayBin({ taskId, raw: bin.barcode });
    setConfirmBinId(null);
  };

  const productCard = (
    <Card dark={dark} className={cardPad}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-lg font-bold leading-snug text-ink">{skuLabel(sku, lang)}</div>
          <div className="mt-0.5 font-mono text-sm text-ink">{task.lotNo}</div>
        </div>
        <Badge tone="accent">×{task.qty}</Badge>
      </div>
    </Card>
  );

  const poCard =
    asnId && !finished ? (
      <Card dark={dark} className={cardPad}>
        <PoChecklistPanel asnId={asnId} highlightSkuId={sku.id} />
      </Card>
    ) : null;

  const binsCard = !finished ? (
    <Card dark={dark} className={cardPad}>
      <PutawayMapGuide
        data={data}
        task={task}
        sku={sku}
        onPickBin={(binId) => {
          const b = bins.find((y) => y.id === binId);
          if (!b) return;
          const fill = binFill(data, b, sku, task.qty);
          if (!fill.fits) return;
          setConfirmBinId(b.id);
        }}
      />
      {task.suggestions.length > 0 &&
      task.suggestions.every((x) => {
        const b = bins.find((y) => y.id === x.binId);
        return !b || !binFill(data, b, sku, task.qty).fits;
      }) ? (
        <p role="status" className={`mt-3 text-sm font-semibold ${dark ? "text-gold" : "text-gold-deep"}`}>
          {tr("ว่างไม่พอ — กดคำนวณใหม่", "No room — tap Re-suggest")}
        </p>
      ) : null}
      <div className="mt-3">
        <Button size="sm" variant="secondary" onDark={dark} onClick={() => actions.resuggest(taskId)}>
          ↻ {tr("คำนวณใหม่", "Re-suggest")}
        </Button>
      </div>
    </Card>
  ) : null;

  return (
    <div className={sectionGap}>
      {finished ? (
        <>
          {productCard}
          <Card dark={dark} className={cardPad}>
            {task.status === "completed" ? (
              <div role="status" className="space-y-1">
                <div className="font-semibold">✓ {tr("จัดเก็บเรียบร้อย", "Put away")}</div>
                <PathBreadcrumb bin={chosen} large />
              </div>
            ) : (
              <div>{tr("งานนี้ถูกยกเลิก", "This task was cancelled")}</div>
            )}
          </Card>
        </>
      ) : (
        <>
          <div className={pda ? "grid gap-3 lg:grid-cols-2 lg:items-start" : sectionGap}>
            <div className={sectionGap}>
              {productCard}
              {poCard}
            </div>
            {binsCard}
          </div>

          <Dialog
            open={!!confirmBin}
            onClose={() => setConfirmBinId(null)}
            title={tr("ยืนยันช่อง", "Confirm bin")}
            footer={
              <>
                <Button variant="secondary" onClick={() => setConfirmBinId(null)}>
                  {tr("ยกเลิก", "Cancel")}
                </Button>
                <Button
                  onClick={() => {
                    if (!confirmBin) return;
                    confirmPick(confirmBin);
                  }}
                >
                  {tr("ยืนยัน", "Confirm")}
                </Button>
              </>
            }
          >
            {confirmBin && task && sku ? (
              <div className="space-y-3">
                <p className="text-sm">
                  {skuLabel(sku, lang)} × {task.qty}
                </p>
                <PathBreadcrumb bin={confirmBin} large />
                {confirmFill ? (
                  <p className="text-sm text-muted">
                    {tr("ว่าง", "Room")} {confirmFill.freeQty}
                  </p>
                ) : null}
              </div>
            ) : null}
          </Dialog>
        </>
      )}
    </div>
  );
}
