"use client";

import { skuLabel } from "@/lib/domain/format";
import type { AppState, Bin } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { binFillStats, fillClass, shortStockLabel, shortStockMeta } from "./mapModel";

export function BinCell({
  bin,
  data,
  onOpen,
  rank,
  fluid = false,
}: {
  bin: Bin;
  data: AppState;
  onOpen: (id: string) => void;
  /** Kept for call sites; map cells use fluid width in zone columns. */
  compact?: boolean;
  rank?: number;
  /** Stretch to grid track instead of fixed 6.75rem. */
  fluid?: boolean;
}) {
  const { tr, lang } = useT();
  const fill = binFillStats(data, bin);
  const stockLine = shortStockLabel(data, bin, lang);
  const stockMeta = shortStockMeta(data, bin, fill.pct);
  const golden = bin.ergonomics === "golden";
  const sku = fill.skuId ? data.skus.find((k) => k.id === fill.skuId) : undefined;
  const title = [
    bin.path,
    rank ? `${tr("แนะนำ", "Suggested")} #${rank}` : null,
    sku ? skuLabel(sku, lang) : null,
    fill.capacity > 0 ? `${fill.used}/${fill.capacity}` : tr("ว่าง", "Empty"),
    golden ? tr("ชั้นทอง", "Golden") : null,
    !bin.active ? tr("ปิดใช้", "Inactive") : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <button
      type="button"
      title={title}
      onClick={() => onOpen(bin.id)}
      className={`relative box-border flex h-[3.75rem] flex-col overflow-hidden rounded border px-1.5 py-1 text-left leading-tight transition hover:brightness-95 ${
        fluid ? "w-full min-w-0" : "w-[6.75rem] shrink-0"
      } ${fillClass(fill.pct, bin.active, golden)} ${
        rank
          ? "z-[1] border-gold-deep bg-gold/40 ring-2 ring-gold-deep ring-offset-1"
          : ""
      }`}
    >
      {rank ? (
        <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-gold-deep text-[10px] font-bold text-white">
          {rank}
        </span>
      ) : null}
      <div className="font-mono text-[10px] text-muted">{bin.bin}</div>
      {stockLine ? (
        <>
          <div className="min-w-0 truncate text-[11px] font-semibold">{stockLine}</div>
          {stockMeta ? (
            <div className="mt-auto truncate text-[10px] tabular-nums opacity-70">{stockMeta}</div>
          ) : null}
        </>
      ) : (
        <div className="mt-auto text-[11px] text-muted">{tr("ว่าง", "Empty")}</div>
      )}
    </button>
  );
}
