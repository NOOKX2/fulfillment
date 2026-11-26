"use client";

import { useEffect, useState } from "react";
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

/** Putaway-specific status copy - clearer than the generic "in progress" label. */
export function putawayStatusLabel(
  status: PutawayTask["status"],
  tr: (th: string, en: string) => string,
): string {
  switch (status) {
    case "suggested":
      return tr("รอจัดเก็บ", "Awaiting putaway");
    case "in_progress":
      return tr("รอเลือกช่อง", "Waiting for bin");
    case "completed":
      return tr("เสร็จสิ้น", "Completed");
    case "cancelled":
      return tr("ยกเลิก", "Cancelled");
  }
}

function fmtKg(g: number): string {
  return `${(g / 1000).toFixed(g >= 1000 ? 1 : 2)} kg`;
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

/** Table-directed putaway: open task → pick shelf/bin from the location table (no floor scan). */
export function PutawayFlow({ taskId, pda = false }: { taskId: string; pda?: boolean }) {
  const { tr, lang } = useT();
  const data = useWms((s) => s.data);
  const task = data.putaway.find((t) => t.id === taskId);
  const bins = data.bins;
  const [confirmBinId, setConfirmBinId] = useState<string | null>(null);

  const sku = data.skus.find((k) => k.id === task?.skuId);
  const finished = task?.status === "completed" || task?.status === "cancelled";
  const confirmBin = confirmBinId ? bins.find((b) => b.id === confirmBinId) : undefined;
  const confirmFill =
    confirmBin && sku && task ? binFill(data, confirmBin, sku, task.qty) : null;

  // Domain still expects item confirmation before bin write — auto-mark when opening the task.
  useEffect(() => {
    if (!task || !sku || finished || task.scannedItemOk) return;
    const raw = sku.barcodes[0];
    if (raw) actions.putawayItem({ taskId, raw });
  }, [task, sku, finished, taskId]);

  if (!task || !sku) return null;
  const dark = pda;
  const chosen = bins.find((b) => b.id === task.chosenBinId);
  const sectionGap = pda ? "space-y-2" : "space-y-4";
  const cardPad = pda ? "!p-3" : "";
  const ready = !!task.scannedItemOk;

  const confirmPick = (bin: Bin) => {
    actions.putawayBin({ taskId, raw: bin.barcode });
    setConfirmBinId(null);
  };

  return (
    <div className={sectionGap}>
      <Card dark={dark} className={cardPad}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="text-lg font-bold">{skuLabel(sku, lang)}</div>
            <div className={`text-sm ${dark ? "text-silver-metal" : "text-muted"}`}>
              {tr("ล็อต", "Lot")} <span className="font-mono">{task.lotNo}</span>
              {task.expiryDate ? ` · ${tr("หมดอายุ", "exp")} ${task.expiryDate}` : ""} · {tr("จาก", "from")}{" "}
              <span className="font-mono">{bins.find((b) => b.id === task.fromBinId)?.path}</span>
            </div>
          </div>
          <Badge tone="accent">
            {tr("จำนวน", "Qty")} {task.qty}
          </Badge>
        </div>
      </Card>

      {finished ? (
        <Card dark={dark} className={cardPad}>
          {task.status === "completed" ? (
            <div role="status" className="space-y-1">
              <div className="font-semibold">✓ {tr("จัดเก็บเรียบร้อย", "Put away")}</div>
              <PathBreadcrumb bin={chosen} large />
              {task.overrideReason ? (
                <div className="text-sm">
                  {tr("เหตุผลที่เปลี่ยนตำแหน่ง", "Override reason")}: {task.overrideReason}
                </div>
              ) : null}
            </div>
          ) : (
            <div>{tr("งานนี้ถูกยกเลิก", "This task was cancelled")}</div>
          )}
        </Card>
      ) : (
        <>
          <Card dark={dark} className={cardPad}>
            <p className={`mb-3 text-sm ${dark ? "text-silver-metal" : "text-muted"}`}>
              {tr(
                "กดช่องแนะนำด้านล่างเพื่อเก็บเข้าตำแหน่งนั้น",
                "Tap a suggested slot below to put the item in that location.",
              )}
            </p>
            {ready ? (
              <PutawayMapGuide
                data={data}
                task={task}
                sku={sku}
                pda={pda}
                onPickBin={(binId) => {
                  const b = bins.find((y) => y.id === binId);
                  if (!b) return;
                  const fill = binFill(data, b, sku, task.qty);
                  if (!fill.fits) return;
                  setConfirmBinId(b.id);
                }}
              />
            ) : (
              <p className={`text-sm ${dark ? "text-silver-metal" : "text-muted"}`}>
                {tr("กำลังเตรียมตำแหน่งที่แนะนำ…", "Preparing suggested locations…")}
              </p>
            )}
            {ready &&
            task.suggestions.length > 0 &&
            task.suggestions.every((x) => {
              const b = bins.find((y) => y.id === x.binId);
              return !b || !binFill(data, b, sku, task.qty).fits;
            }) ? (
              <p role="status" className={`mt-3 text-sm font-semibold ${dark ? "text-gold" : "text-gold-deep"}`}>
                {tr(
                  "ช่องที่แนะนำว่างไม่พอทั้งหมด – กดคำนวณใหม่เพื่อหาช่องอื่น",
                  "None of the suggested bins fit - tap Re-suggest to find others.",
                )}
              </p>
            ) : null}
            {ready ? (
              <div className="mt-3">
                <Button size="sm" variant="secondary" onDark={dark} onClick={() => actions.resuggest(taskId)}>
                  ↻ {tr("คำนวณใหม่", "Re-suggest")}
                </Button>
              </div>
            ) : null}
          </Card>

          <Dialog
            open={!!confirmBin}
            onClose={() => setConfirmBinId(null)}
            title={tr("ยืนยันเลือกช่อง", "Confirm this bin")}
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
                  {tr("ยืนยันเลือกช่องนี้", "Confirm bin")}
                </Button>
              </>
            }
          >
            {confirmBin && task && sku ? (
              <div className="space-y-3">
                <p className="text-sm">
                  {tr(
                    `ต้องการจัดเก็บ ${skuLabel(sku, lang)} จำนวน ${task.qty} ชิ้น เข้าช่องนี้หรือไม่?`,
                    `Put away ${skuLabel(sku, lang)} × ${task.qty} into this bin?`,
                  )}
                </p>
                <PathBreadcrumb bin={confirmBin} large />
                {confirmFill ? (
                  <p className="text-sm text-muted">
                    {tr("น้ำหนัก", "Weight")} {fmtKg(confirmFill.weightG)} / {fmtKg(confirmFill.maxWeightG)}
                    <span className="mx-1.5">·</span>
                    {tr("ว่าง", "Room")} {confirmFill.freeQty} {tr("ชิ้น", "pcs")}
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
