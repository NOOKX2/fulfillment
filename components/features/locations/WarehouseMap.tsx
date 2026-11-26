"use client";

import { useMemo } from "react";
import type { AppState, Bin, ZoneType } from "@/lib/domain/types";
import { binCapacityFor } from "@/lib/domain/core";
import { skuLabel, skuVariant } from "@/lib/domain/format";
import { useT } from "@/lib/i18n/useT";

/** Main stock map - sellable / pickable warehouse floor. */
const MAIN_ZONES: ZoneType[] = ["pickface", "storage"];

/** Support areas - collapsed so the map stays stock-first. */
const SPECIAL_ZONES: ZoneType[] = [
  "receiving",
  "quarantine",
  "qc",
  "pack",
  "staging",
  "returns",
  "repack",
  "destroy",
  "rtv",
];

const ZONE_LABEL: Record<ZoneType, { th: string; en: string }> = {
  receiving: { th: "รับสินค้า", en: "Receiving" },
  qc: { th: "QC", en: "QC" },
  quarantine: { th: "กักกัน", en: "Quarantine" },
  storage: { th: "จัดเก็บ", en: "Storage" },
  pickface: { th: "หน้าหยิบ", en: "Pick face" },
  pack: { th: "แพ็ก", en: "Pack" },
  staging: { th: "พักรอส่ง", en: "Staging" },
  returns: { th: "ตีกลับ", en: "Returns" },
  repack: { th: "แพ็กใหม่", en: "Repack" },
  destroy: { th: "ทำลาย", en: "Destroy" },
  rtv: { th: "RTV", en: "RTV" },
};

export function binFillStats(data: AppState, bin: Bin) {
  const rows = data.stock.filter((r) => r.binId === bin.id && r.qty > 0);
  const used = rows.reduce((n, r) => n + r.qty, 0);
  const bound = data.bindings.find((y) => y.binId === bin.id);
  const topSkuId = [...rows].sort((x, y) => y.qty - x.qty)[0]?.skuId;
  const main =
    (bound ? data.skus.find((k) => k.id === bound.skuId) : undefined) ??
    data.skus.find((k) => k.id === topSkuId);
  if (!main) return { used: 0, capacity: 0, pct: 0, skuId: undefined as string | undefined, skuCount: 0 };
  const capacity = Math.max(used + binCapacityFor(data, bin, main), 1);
  const shown = Math.min(used, capacity);
  const skuIds = new Set(rows.map((r) => r.skuId));
  return {
    used: shown,
    capacity,
    pct: Math.min(100, Math.max(0, (shown / capacity) * 100)),
    skuId: main.id,
    skuCount: skuIds.size,
  };
}

function shortStockLabel(data: AppState, bin: Bin, lang: "th" | "en"): string | null {
  const rows = data.stock.filter((r) => r.binId === bin.id && r.qty > 0);
  if (rows.length === 0) return null;
  const bySku = new Map<string, number>();
  for (const r of rows) bySku.set(r.skuId, (bySku.get(r.skuId) ?? 0) + r.qty);
  const [skuId, qty] = [...bySku.entries()].sort((a, b) => b[1] - a[1])[0]!;
  const sku = data.skus.find((k) => k.id === skuId);
  if (!sku) return `×${qty}`;
  const variant = skuVariant(sku, lang);
  const name = variant || sku.name[lang];
  const clipped = name.length > 14 ? `${name.slice(0, 13)}…` : name;
  const more = bySku.size > 1 ? ` +${bySku.size - 1}` : "";
  return `${clipped} ×${qty}${more}`;
}

function fillClass(pct: number, active: boolean, golden: boolean): string {
  if (!active) return "border-dashed border-silver-metal bg-silver/40 text-muted opacity-60";
  if (pct >= 95) return "border-danger/70 bg-danger/15 text-ink";
  if (pct >= 60) return "border-gold bg-gold/35 text-ink";
  if (pct > 0) return "border-gold/70 bg-gold/15 text-ink";
  return golden
    ? "border-gold bg-white text-ink ring-1 ring-gold/40"
    : "border-silver-metal bg-white text-ink";
}

type Props = {
  data: AppState;
  bins: Bin[];
  onOpen: (binId: string) => void;
  /** Suggested / target bins for putaway — shown with rank rings on the map. */
  highlightBinIds?: string[];
  /** Hide receiving/quarantine/etc. (putaway staff guide). */
  stockOnly?: boolean;
  /** Dark surface (PDA). */
  dark?: boolean;
};

/** Stock-first warehouse schematic: pick face + storage up front; other zones collapsed. */
export function WarehouseMap({
  data,
  bins,
  onOpen,
  highlightBinIds = [],
  stockOnly = false,
  dark = false,
}: Props) {
  const { tr, lang } = useT();
  const highlightRank = useMemo(() => {
    const m = new Map<string, number>();
    highlightBinIds.forEach((id, i) => m.set(id, i + 1));
    return m;
  }, [highlightBinIds]);

  const { main, special } = useMemo(() => {
    const map = new Map<ZoneType, Bin[]>();
    for (const b of bins) {
      const list = map.get(b.zoneType) ?? [];
      list.push(b);
      map.set(b.zoneType, list);
    }
    const group = (order: ZoneType[]) =>
      order.filter((z) => map.has(z)).map((z) => ({ zoneType: z, bins: map.get(z)! }));
    return { main: group(MAIN_ZONES), special: stockOnly ? [] : group(SPECIAL_ZONES) };
  }, [bins, stockOnly]);

  if (main.length === 0 && special.length === 0) {
    return (
      <p className={`text-sm ${dark ? "text-silver-metal" : "text-muted"}`}>
        {tr("ไม่พบตำแหน่ง", "No locations found")}
      </p>
    );
  }

  const specialStocked = special.reduce(
    (n, z) => n + z.bins.filter((b) => data.stock.some((r) => r.binId === b.id && r.qty > 0)).length,
    0,
  );
  const legend = dark ? "text-silver-metal" : "text-muted";

  return (
    <div className="space-y-4">
      <div className={`flex flex-wrap items-center gap-3 text-xs ${legend}`}>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm border border-silver-metal bg-white" />
          {tr("ว่าง", "Empty")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm border border-gold/70 bg-gold/15" />
          {tr("มีของ", "In use")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm border border-gold bg-gold/35" />
          {tr("ใกล้เต็ม", "Nearly full")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm border border-danger/70 bg-danger/15" />
          {tr("เต็ม", "Full")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm border border-gold bg-white ring-1 ring-gold/40" />
          {tr("ชั้นทอง", "Golden")}
        </span>
        {highlightBinIds.length > 0 ? (
          <span className="inline-flex items-center gap-1.5 font-semibold text-gold-deep">
            <span className="flex size-3 items-center justify-center rounded-full bg-gold text-[8px] font-bold text-ink">
              1
            </span>
            {tr("ตำแหน่งแนะนำ", "Suggested")}
          </span>
        ) : null}
      </div>

      {main.length > 0 ? (
        <div className="space-y-4">
          {main.map(({ zoneType, bins: zoneBins }) => (
            <ZoneBlock
              key={zoneType}
              zoneType={zoneType}
              label={ZONE_LABEL[zoneType][lang]}
              bins={zoneBins}
              data={data}
              onOpen={onOpen}
              aisleLabel={tr("ทางเดิน", "Aisle")}
              rackLabel={tr("แร็ค", "Rack")}
              shelfLabel={tr("ชั้น", "Shelf")}
              stockFirst
              highlightRank={highlightRank}
              dark={dark}
            />
          ))}
        </div>
      ) : (
        <p
          className={`rounded-lg border border-dashed border-silver-metal p-4 text-sm ${
            dark ? "text-silver-metal" : "text-muted"
          }`}
        >
          {tr(
            "ไม่มีช่องหน้าหยิบ/จัดเก็บในตัวกรองนี้ – เลือกโซนอื่นหรือดูโซนพิเศษด้านล่าง",
            "No pick-face/storage bins in this filter - pick another zone or open special areas below.",
          )}
        </p>
      )}

      {special.length > 0 ? (
        <details
          className={`rounded-lg border border-silver-metal open:bg-white ${
            dark ? "bg-white/5" : "bg-silver/20"
          }`}
          open={main.length === 0 ? true : undefined}
        >
          <summary
            className={`cursor-pointer select-none px-4 py-3 text-sm font-semibold hover:text-ink ${
              dark ? "text-silver-metal" : "text-muted"
            }`}
          >
            {tr("โซนพิเศษ (รับของ / กักกัน / แพ็ก / อื่น ๆ)", "Special areas (receiving / quarantine / pack / more)")}
            <span className="ml-2 font-normal">
              · {special.reduce((n, z) => n + z.bins.length, 0)} {tr("ช่อง", "bins")}
              {specialStocked > 0
                ? ` · ${specialStocked} ${tr("มีของ", "with stock")}`
                : ""}
            </span>
          </summary>
          <div className="space-y-3 border-t border-silver-metal p-4">
            <p className={`text-xs ${dark ? "text-silver-metal" : "text-muted"}`}>
              {tr(
                "พื้นที่พักของและงานหลังบ้าน – ไม่ใช่ชั้นวางสต็อกหลักที่หยิบขาย",
                "Holding and back-of-house areas - not the main sellable pick faces.",
              )}
            </p>
            {special.map(({ zoneType, bins: zoneBins }) => (
              <ZoneBlock
                key={zoneType}
                zoneType={zoneType}
                label={ZONE_LABEL[zoneType][lang]}
                bins={zoneBins}
                data={data}
                onOpen={onOpen}
                aisleLabel={tr("ทางเดิน", "Aisle")}
                rackLabel={tr("แร็ค", "Rack")}
                shelfLabel={tr("ชั้น", "Shelf")}
                stockFirst
                compact
                highlightRank={highlightRank}
                dark={dark}
              />
            ))}
          </div>
        </details>
      ) : null}
    </div>
  );
}

function ZoneBlock({
  zoneType,
  label,
  bins,
  data,
  onOpen,
  aisleLabel,
  rackLabel,
  shelfLabel,
  stockFirst,
  compact: forceCompact,
  highlightRank,
  dark = false,
}: {
  zoneType: ZoneType;
  label: string;
  bins: Bin[];
  data: AppState;
  onOpen: (id: string) => void;
  aisleLabel: string;
  rackLabel: string;
  shelfLabel: string;
  stockFirst?: boolean;
  compact?: boolean;
  highlightRank: Map<string, number>;
  dark?: boolean;
}) {
  const { tr } = useT();
  const aisles = useMemo(() => {
    const aisleMap = new Map<string, Map<string, Map<string, Bin[]>>>();
    for (const b of bins) {
      if (!aisleMap.has(b.aisle)) aisleMap.set(b.aisle, new Map());
      const racks = aisleMap.get(b.aisle)!;
      if (!racks.has(b.rack)) racks.set(b.rack, new Map());
      const shelves = racks.get(b.rack)!;
      if (!shelves.has(b.shelf)) shelves.set(b.shelf, []);
      shelves.get(b.shelf)!.push(b);
    }
    return [...aisleMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([aisle, racks]) => ({
        aisle,
        racks: [...racks.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([rack, shelves]) => ({
            rack,
            shelves: [...shelves.entries()]
              .sort(([a], [b]) => b.localeCompare(a, undefined, { numeric: true }))
              .map(([shelf, shelfBins]) => ({
                shelf,
                bins: shelfBins.sort((x, y) => x.bin.localeCompare(y.bin)),
              })),
          })),
      }));
  }, [bins]);

  const compact = forceCompact ?? (zoneType !== "pickface" && zoneType !== "storage");
  const stocked = bins.filter((b) => data.stock.some((r) => r.binId === b.id && r.qty > 0)).length;

  const muted = dark ? "text-silver-metal" : "text-muted";

  return (
    <section
      className={`rounded-lg border border-silver-metal p-4 ${dark ? "bg-white/5" : "bg-white"}`}
      aria-labelledby={`zone-${zoneType}`}
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={`zone-${zoneType}`} className="text-base font-semibold">
          {label}
        </h2>
        <span className={`text-xs ${muted}`}>
          {stocked > 0
            ? tr(`${stocked} ช่องมีของ · ${bins.length} ช่องทั้งหมด`, `${stocked} with stock · ${bins.length} bins`)
            : `${bins.length} ${tr("ช่อง", "bins")}`}
        </span>
      </div>

      {compact ? (
        <div className="flex flex-wrap gap-1.5">
          {bins
            .slice()
            .sort((a, b) => {
              const aRank = highlightRank.get(a.id) ?? 99;
              const bRank = highlightRank.get(b.id) ?? 99;
              if (aRank !== bRank) return aRank - bRank;
              if (stockFirst) {
                const aStock = data.stock.some((r) => r.binId === a.id && r.qty > 0) ? 0 : 1;
                const bStock = data.stock.some((r) => r.binId === b.id && r.qty > 0) ? 0 : 1;
                if (aStock !== bStock) return aStock - bStock;
              }
              return a.pickSeq - b.pickSeq;
            })
            .map((b) => (
              <BinCell
                key={b.id}
                bin={b}
                data={data}
                onOpen={onOpen}
                compact
                rank={highlightRank.get(b.id)}
              />
            ))}
        </div>
      ) : (
        <div className="space-y-4">
          {aisles.map(({ aisle, racks }) => (
            <div
              key={aisle}
              className={`rounded-md border border-silver p-3 ${dark ? "bg-white/5" : "bg-silver/30"}`}
            >
              <div className={`mb-2 text-xs font-semibold uppercase tracking-wide ${muted}`}>
                {aisleLabel} {aisle}
              </div>
              <div className="flex flex-wrap gap-3">
                {racks.map(({ rack, shelves }) => (
                  <div
                    key={rack}
                    className={`min-w-[12rem] flex-1 rounded-md border border-silver-metal p-2 ${
                      dark ? "bg-ink/40" : "bg-white"
                    }`}
                  >
                    <div className={`mb-1.5 text-xs font-semibold ${muted}`}>
                      {rackLabel} {rack}
                    </div>
                    <div className="space-y-1">
                      {shelves.map(({ shelf, bins: shelfBins }) => (
                        <div key={shelf} className="flex items-start gap-2">
                          <span className={`mt-1.5 w-10 shrink-0 text-[11px] tabular-nums ${muted}`}>
                            {shelfLabel} {shelf}
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {shelfBins.map((b) => (
                              <BinCell
                                key={b.id}
                                bin={b}
                                data={data}
                                onOpen={onOpen}
                                rank={highlightRank.get(b.id)}
                              />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function BinCell({
  bin,
  data,
  onOpen,
  compact = false,
  rank,
}: {
  bin: Bin;
  data: AppState;
  onOpen: (id: string) => void;
  compact?: boolean;
  rank?: number;
}) {
  const { tr, lang } = useT();
  const fill = binFillStats(data, bin);
  const stockLine = shortStockLabel(data, bin, lang);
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
      className={`relative rounded border px-1.5 py-1 text-left leading-tight transition hover:brightness-95 ${
        compact ? "min-w-[5.5rem] max-w-[9rem]" : "min-w-[4.5rem] max-w-[8rem]"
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
          <div className="text-[11px] font-semibold">{stockLine}</div>
          {fill.capacity > 0 ? (
            <div className="tabular-nums text-[10px] opacity-70">{Math.round(fill.pct)}%</div>
          ) : null}
        </>
      ) : (
        <div className="text-[11px] text-muted">{tr("ว่าง", "Empty")}</div>
      )}
    </button>
  );
}
