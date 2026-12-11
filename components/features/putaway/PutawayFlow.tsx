"use client";

import { useState } from "react";
import { PoChecklistPanel } from "@/components/features/inbound/PoChecklistSheet";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { PathBreadcrumb } from "@/components/ui/PathBreadcrumb";
import { binCapacityFor, binLoad } from "@/lib/domain/core";
import { poQtyLabel, skuLabel } from "@/lib/domain/format";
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
  const qtyLabel = poQtyLabel(sku, task.qty, lang);
  const noRoom =
    !finished &&
    task.suggestions.length > 0 &&
    task.suggestions.every((x) => {
      const b = bins.find((y) => y.id === x.binId);
      return !b || !binFill(data, b, sku, task.qty).fits;
    });

  const confirmPick = (bin: Bin) => {
    actions.putawayBin({ taskId, raw: bin.barcode });
    setConfirmBinId(null);
  };

  const productCard = (
    <Card dark={dark} className={cardPad}>
      <div className="text-xs font-semibold text-muted">
        {tr("งานนี้", "This task")}
      </div>
      <div className="mt-1 text-lg font-bold leading-snug text-ink">{skuLabel(sku, lang)}</div>
      <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-sm text-ink">
        <span className="font-mono">{sku.code}</span>
        <span className="text-muted" aria-hidden>
          ·
        </span>
        <span>
          <span className="text-muted">{tr("ล็อต", "Lot")}</span>{" "}
          <span className="font-mono">{task.lotNo}</span>
        </span>
      </div>
      <div className="mt-2 text-base font-bold tabular-nums text-gold-deep">
        {tr(`ต้องเก็บ ${qtyLabel}`, `Put away ${qtyLabel}`)}
      </div>
    </Card>
  );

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
        onResuggest={() => actions.resuggest(taskId)}
      />
      {noRoom ? (
        <p role="status" className={`mt-3 text-sm font-semibold ${dark ? "text-gold" : "text-gold-deep"}`}>
          {tr("ว่างไม่พอ — กดคำนวณใหม่", "No room — tap Re-suggest")}
        </p>
      ) : null}
    </Card>
  ) : null;

  const poCard =
    asnId && !finished ? (
      <Card dark={dark} className={`${cardPad} border-dashed`}>
        <PoChecklistPanel asnId={asnId} highlightSkuId={sku.id} />
      </Card>
    ) : null;

  return (
    <div className={sectionGap}>
      {finished ? (
        task.status === "completed" ? (
          <div
            role="status"
            className={`putaway-done rounded-lg border-2 border-gold bg-gold/15 ${pda ? "p-4" : "p-5"}`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gold text-lg font-bold text-ink"
                aria-hidden
              >
                ✓
              </span>
              <div className="text-lg font-bold text-gold-deep">
                {tr("จัดเก็บเรียบร้อย", "Put away")}
              </div>
            </div>
            <div className="mt-4">
              <PathBreadcrumb bin={chosen} hero />
            </div>
            <p className="mt-4 border-t border-gold/40 pt-3 text-sm leading-snug text-ink">
              <span className="font-semibold">{skuLabel(sku, lang)}</span>
              <span className="mx-1.5 text-muted" aria-hidden>
                ·
              </span>
              <span className="tabular-nums">
                {tr(`เก็บแล้ว ${qtyLabel}`, `Stored ${qtyLabel}`)}
              </span>
            </p>
          </div>
        ) : (
          <div className={`rounded-lg border-2 border-dashed border-muted bg-silver/40 ${pda ? "p-4" : "p-5"}`}>
            {tr("งานนี้ถูกยกเลิก", "This task was cancelled")}
          </div>
        )
      ) : (
        <>
          {/* What → Where → PO reference (single column on all breakpoints) */}
          <div className={sectionGap}>
            {productCard}
            {binsCard}
            {poCard}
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
                  {tr(`ต้องเก็บ ${qtyLabel}`, `Put away ${qtyLabel}`)}
                </p>
                <PathBreadcrumb bin={confirmBin} large />
                {confirmFill ? (
                  <p className="text-sm text-muted">
                    {confirmFill.fits
                      ? tr(
                          `ว่าง ${confirmFill.freeQty} · พอใส่ได้`,
                          `Room for ${confirmFill.freeQty} · fits`,
                        )
                      : tr(
                          `ว่าง ${confirmFill.freeQty} · ไม่พอ`,
                          `Room for ${confirmFill.freeQty} · short`,
                        )}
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
