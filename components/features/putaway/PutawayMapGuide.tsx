"use client";

import { useMemo, useState } from "react";
import { PrintSheet } from "@/components/print/PrintSheet";
import { Button } from "@/components/ui/Button";
import { binCapacityFor, binLoad } from "@/lib/domain/core";
import { localDate } from "@/lib/clock";
import { skuLabel } from "@/lib/domain/format";
import type { AppState, Bin, PutawayTask, Sku } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";

function fmtKg(g: number): string {
  return `${(g / 1000).toFixed(g >= 1000 ? 1 : 2)} kg`;
}

type Row = {
  rank: number;
  bin: Bin;
  freeQty: number;
  fits: boolean;
  weightG: number;
  maxWeightG: number;
};

/**
 * Putaway guide: each suggested bin as its own slot/card (not one dense table).
 * Printable as a simple PDF list for the floor.
 */
export function PutawayMapGuide({
  data,
  task,
  sku,
  pda = false,
  onPickBin,
}: {
  data: AppState;
  task: PutawayTask;
  sku: Sku;
  pda?: boolean;
  onPickBin: (binId: string) => void;
}) {
  const { tr, lang } = useT();
  const [printing, setPrinting] = useState(false);

  const rows = useMemo<Row[]>(() => {
    return task.suggestions.flatMap((s, i) => {
      const bin = data.bins.find((b) => b.id === s.binId);
      if (!bin) return [];
      const freeQty = binCapacityFor(data, bin, sku);
      const load = binLoad(data, bin.id);
      return [
        {
          rank: i + 1,
          bin,
          freeQty,
          fits: freeQty >= task.qty,
          weightG: load.weightG,
          maxWeightG: bin.maxWeightG,
        },
      ];
    });
  }, [task.suggestions, task.qty, data, sku]);

  const print = () => {
    setPrinting(true);
    requestAnimationFrame(() => {
      window.print();
      setTimeout(() => setPrinting(false), 400);
    });
  };

  const muted = pda ? "text-silver-metal" : "text-muted";

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 pr-2">
          <h2 className="mb-1 text-base font-semibold">
            {tr("ตำแหน่งที่แนะนำ", "Suggested locations")}
          </h2>
          <p className={`text-sm ${muted}`}>
            {skuLabel(sku, lang)}
            <span className="mx-1.5">·</span>
            {tr("จำนวน", "Qty")} {task.qty}
            {sku.location ? (
              <>
                <span className="mx-1.5">·</span>
                {tr("โซนบ้าน", "Home zone")}{" "}
                <span className={`font-semibold ${pda ? "text-gold" : "text-ink"}`}>{sku.location}</span>
              </>
            ) : null}
          </p>
        </div>
        <Button size="sm" variant="secondary" onDark={pda} onClick={print} className="shrink-0 self-start">
          ⎙ {tr("พิมพ์รายการ", "Print list")}
        </Button>
      </div>

      {rows.length === 0 ? (
        <p className={`text-sm ${muted}`}>{tr("ยังไม่มีตำแหน่งแนะนำ", "No suggested location yet")}</p>
      ) : (
        <ol className="space-y-2">
          {rows.map((r) => (
            <li key={r.bin.id}>
              <button
                type="button"
                disabled={!r.fits}
                onClick={() => {
                  if (!r.fits) return;
                  onPickBin(r.bin.id);
                }}
                className={`w-full rounded-lg border-2 px-3 py-3 text-left transition ${
                  !r.fits
                    ? pda
                      ? "cursor-not-allowed border-danger/50 opacity-75"
                      : "cursor-not-allowed border-danger/40 opacity-75"
                    : pda
                      ? "border-white bg-white/5 hover:border-gold hover:bg-white/10"
                      : "border-silver-metal bg-white hover:border-gold hover:bg-silver/40"
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                      r.fits ? "bg-gold text-ink" : "bg-silver text-muted"
                    }`}
                  >
                    {r.rank}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div
                      className={`font-mono text-xl font-bold tracking-wide ${
                        r.fits ? (pda ? "text-gold" : "text-gold-deep") : "text-danger"
                      }`}
                    >
                      {r.bin.path}
                    </div>
                    <div className={`flex flex-wrap gap-x-3 gap-y-1 text-sm ${muted}`}>
                      <span>
                        {tr("โซน", "Zone")} <span className="font-semibold text-inherit">{r.bin.zone}</span>
                      </span>
                      <span>
                        {tr("ทางเดิน", "Aisle")} <span className="font-mono font-semibold">{r.bin.aisle}</span>
                      </span>
                      <span>
                        {tr("ชั้น", "Shelf")} <span className="font-mono font-semibold">{r.bin.shelf}</span>
                      </span>
                      <span>
                        {tr("ช่อง", "Bin")} <span className="font-mono font-semibold">{r.bin.bin}</span>
                      </span>
                    </div>
                    <div className={`text-sm font-semibold ${r.fits ? muted : "text-danger"}`}>
                      {tr("ว่าง", "Room")}{" "}
                      <span className={`tabular-nums ${r.fits ? (pda ? "text-gold" : "text-gold-deep") : "text-danger"}`}>
                        {r.freeQty}
                      </span>
                      <span className={muted}> / {task.qty}</span>
                      <span className="mx-1.5 text-silver-metal">·</span>
                      {r.fits ? tr("พอวาง", "Fits") : tr("ว่างไม่พอ", "Not enough room")}
                    </div>
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ol>
      )}

      <p className={`text-xs ${muted}`}>
        {tr(
          "กดช่องที่ต้องการเพื่อเลือก — หรือพิมพ์รายการพกไปชั้นวาง",
          "Tap a slot to choose it — or print the list for the floor.",
        )}
      </p>

      {printing ? <PutawayLocationPrintSheet task={task} sku={sku} rows={rows} /> : null}
    </div>
  );
}

function PutawayLocationPrintSheet({
  task,
  sku,
  rows,
}: {
  task: PutawayTask;
  sku: Sku;
  rows: Row[];
}) {
  const { tr, lang } = useT();
  const printed = localDate(new Date().toISOString());

  return (
    <PrintSheet page="a4">
      <div className="p-6 text-ink">
        <header className="mb-4 border-b border-ink pb-3">
          <h1 className="text-xl font-bold">{tr("ใบที่เก็บสินค้าเข้าคลัง", "Putaway location sheet")}</h1>
          <p className="mt-1 text-sm">
            {tr(
              "พนักงาน: ดูตารางว่าสินค้าชิ้นนี้ควรเก็บที่ชั้น/ช่องไหน",
              "Staff: use this table to see which shelf/bin this item belongs on.",
            )}
          </p>
          <p className="mt-1 text-xs text-muted">
            {tr("พิมพ์เมื่อ", "Printed")} {printed}
          </p>
        </header>

        <section className="mb-4 text-sm">
          <div>
            <span className="text-muted">{tr("สินค้า", "Product")}</span>{" "}
            <span className="font-semibold">{skuLabel(sku, lang)}</span>
            <span className="mx-2 text-muted">·</span>
            <span className="font-mono">{sku.code}</span>
          </div>
          <div className="mt-1">
            <span className="text-muted">{tr("ล็อต", "Lot")}</span> {task.lotNo}
            <span className="mx-2 text-muted">·</span>
            <span className="text-muted">{tr("จำนวน", "Qty")}</span> {task.qty}
            {sku.location ? (
              <>
                <span className="mx-2 text-muted">·</span>
                <span className="text-muted">{tr("โซนบ้าน", "Home zone")}</span> {sku.location}
              </>
            ) : null}
          </div>
        </section>

        <table className="w-full border-collapse text-[12px]">
          <thead>
            <tr className="border-b-2 border-ink text-left">
              <th className="py-2 pr-2">#</th>
              <th className="py-2 pr-2">{tr("ตำแหน่ง", "Location")}</th>
              <th className="py-2 pr-2">{tr("โซน", "Zone")}</th>
              <th className="py-2 pr-2">{tr("ทางเดิน", "Aisle")}</th>
              <th className="py-2 pr-2">{tr("ชั้น", "Shelf")}</th>
              <th className="py-2 pr-2">{tr("ช่อง", "Bin")}</th>
              <th className="py-2 pr-2 text-right">{tr("ว่าง", "Room")}</th>
              <th className="py-2 text-right">{tr("น้ำหนัก", "Weight")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.bin.id} className="border-b border-silver-metal">
                <td className="py-2.5 pr-2 font-bold">{r.rank}</td>
                <td className="py-2.5 pr-2 font-mono text-sm font-bold">{r.bin.path}</td>
                <td className="py-2.5 pr-2">{r.bin.zone}</td>
                <td className="py-2.5 pr-2 font-mono">{r.bin.aisle}</td>
                <td className="py-2.5 pr-2 font-mono">{r.bin.shelf}</td>
                <td className="py-2.5 pr-2 font-mono">{r.bin.bin}</td>
                <td className="py-2.5 pr-2 text-right tabular-nums">
                  {r.freeQty} / {task.qty}
                  {!r.fits ? ` (${tr("ไม่พอ", "short")})` : ""}
                </td>
                <td className="py-2.5 text-right tabular-nums">
                  {fmtKg(r.weightG)} / {fmtKg(r.maxWeightG)}
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-4 text-muted">
                  {tr("ไม่มีตำแหน่งแนะนำ", "No suggested locations")}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </PrintSheet>
  );
}
