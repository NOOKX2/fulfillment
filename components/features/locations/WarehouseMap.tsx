"use client";

import { useMemo } from "react";
import type { AppState, Bin, ZoneType } from "@/lib/domain/types";
import { binCapacityFor } from "@/lib/domain/core";
import { skuLabel, skuVariant } from "@/lib/domain/format";
import { useT } from "@/lib/i18n/useT";

/** Sellable floor bins — shown as one warehouse (not split pickface vs storage). */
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

function isMainFloor(z: ZoneType): boolean {
  return MAIN_ZONES.includes(z);
}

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
  // Map cells stay scannable: short name only; qty/pct live on the meta line.
  const clipped = name.length > 10 ? `${name.slice(0, 9)}…` : name;
  const more = bySku.size > 1 ? "+" : "";
  return `${clipped}${more}`;
}

function shortStockMeta(data: AppState, bin: Bin, pct: number): string | null {
  const rows = data.stock.filter((r) => r.binId === bin.id && r.qty > 0);
  if (rows.length === 0) return null;
  const qty = rows.reduce((n, r) => n + r.qty, 0);
  return `×${qty} · ${Math.round(pct)}%`;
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

/** Stock-first warehouse schematic: one floor map; other zones collapsed. */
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

  const { mainBins, special } = useMemo(() => {
    const mainBins = bins.filter((b) => isMainFloor(b.zoneType));
    const map = new Map<ZoneType, Bin[]>();
    for (const b of bins) {
      if (isMainFloor(b.zoneType)) continue;
      const list = map.get(b.zoneType) ?? [];
      list.push(b);
      map.set(b.zoneType, list);
    }
    const special = stockOnly
      ? []
      : SPECIAL_ZONES.filter((z) => map.has(z)).map((z) => ({ zoneType: z, bins: map.get(z)! }));
    return { mainBins, special };
  }, [bins, stockOnly]);

  if (mainBins.length === 0 && special.length === 0) {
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

      {mainBins.length > 0 ? (
        <ZoneBlock
          zoneType="warehouse"
          label={tr("คลัง", "Warehouse")}
          bins={mainBins}
          data={data}
          onOpen={onOpen}
          zoneColLabel={tr("โซน", "Zone")}
          levelLabel={tr("ชั้นที่", "Level")}
          stockFirst
          highlightRank={highlightRank}
          dark={dark}
        />
      ) : (
        <p
          className={`rounded-lg border border-dashed border-silver-metal p-4 text-sm ${
            dark ? "text-silver-metal" : "text-muted"
          }`}
        >
          {tr(
            "ไม่มีช่องคลังในตัวกรองนี้ – เลือกโซนอื่นหรือดูโซนพิเศษด้านล่าง",
            "No warehouse bins in this filter - pick another zone or open special areas below.",
          )}
        </p>
      )}

      {special.length > 0 ? (
        <details
          className={`rounded-lg border border-silver-metal open:bg-white ${
            dark ? "bg-white/5" : "bg-silver/20"
          }`}
          open={mainBins.length === 0 ? true : undefined}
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
                zoneColLabel={tr("โซน", "Zone")}
                levelLabel={tr("ชั้นที่", "Level")}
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

/** Drop leading zeros so "01" reads as "1" on the floor map. */
function floorNum(code: string): string {
  const n = Number(code);
  return Number.isFinite(n) ? String(n) : code;
}

function ZoneBlock({
  zoneType,
  label,
  bins,
  data,
  onOpen,
  zoneColLabel,
  levelLabel,
  stockFirst,
  compact: forceCompact,
  highlightRank,
  dark = false,
}: {
  zoneType: ZoneType | "warehouse";
  label: string;
  bins: Bin[];
  data: AppState;
  onOpen: (id: string) => void;
  zoneColLabel: string;
  levelLabel: string;
  stockFirst?: boolean;
  compact?: boolean;
  highlightRank: Map<string, number>;
  dark?: boolean;
}) {
  const { tr } = useT();
  const rackLabel = tr("แร็คที่", "Rack");
  const aisleRowLabel = tr("แถวที่", "Row");

  /**
   * Columns = zone (A / B) so both zones stay on screen.
   * Inside each zone: aisle bands stacked → racks stacked → levels → bins.
   * No horizontal rack scroll — each rack uses the full zone column width.
   */
  const { zoneCols, slotsPerShelf } = useMemo(() => {
    type LevelMap = Map<string, Bin[]>;
    type RackMap = Map<string, LevelMap>;
    type AisleMap = Map<string, RackMap>;
    const zoneMap = new Map<string, AisleMap>();
    let slotsPerShelf = 1;
    for (const b of bins) {
      if (!zoneMap.has(b.zone)) zoneMap.set(b.zone, new Map());
      const aisles = zoneMap.get(b.zone)!;
      if (!aisles.has(b.aisle)) aisles.set(b.aisle, new Map());
      const racks = aisles.get(b.aisle)!;
      if (!racks.has(b.rack)) racks.set(b.rack, new Map());
      const levels = racks.get(b.rack)!;
      if (!levels.has(b.shelf)) levels.set(b.shelf, []);
      levels.get(b.shelf)!.push(b);
    }
    const zoneCols = [...zoneMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
      .map(([zone, aisles]) => {
        const aisleRows = [...aisles.entries()]
          .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
          .map(([aisle, racks]) => {
            const rackList = [...racks.entries()]
              .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
              .map(([rack, levels]) => {
                const levelList = [...levels.entries()]
                  .sort(([a], [b]) => b.localeCompare(a, undefined, { numeric: true }))
                  .map(([shelf, shelfBins]) => {
                    const sorted = shelfBins.slice().sort((x, y) => x.bin.localeCompare(y.bin));
                    slotsPerShelf = Math.max(slotsPerShelf, sorted.length);
                    return {
                      shelf,
                      levelNo: floorNum(shelf),
                      bins: sorted,
                    };
                  });
                return {
                  rack,
                  rackNo: floorNum(rack),
                  levels: levelList,
                };
              });
            return {
              aisle,
              aisleNo: floorNum(aisle),
              racks: rackList,
            };
          });
        const rackCount = aisleRows.reduce((n, a) => n + a.racks.length, 0);
        return { zone, aisleRows, rackCount };
      });
    return { zoneCols, slotsPerShelf };
  }, [bins]);

  const compact = forceCompact ?? zoneType !== "warehouse";
  const stocked = bins.filter((b) => data.stock.some((r) => r.binId === b.id && r.qty > 0)).length;

  const muted = dark ? "text-silver-metal" : "text-muted";
  const colRule = dark ? "border-white/20" : "border-ink/10";
  const bandTone = dark ? "border-white/15 bg-white/5" : "border-ink/10 bg-silver/15";

  return (
    <section className="space-y-4" aria-labelledby={`zone-${zoneType}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={`zone-${zoneType}`} className="text-lg font-semibold">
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
        <div
          className="grid gap-6"
          style={{
            gridTemplateColumns: `repeat(${Math.max(zoneCols.length, 1)}, minmax(0, 1fr))`,
          }}
        >
          {zoneCols.map((col) => (
            <div key={col.zone} className={`min-w-0 space-y-4 border-l-2 pl-4 ${colRule}`}>
              <div className="flex flex-wrap items-baseline gap-2">
                <h3 className={`text-base font-bold ${dark ? "text-gold" : "text-ink"}`}>
                  {zoneColLabel} {col.zone}
                </h3>
                <span className={`text-xs ${muted}`}>
                  {col.rackCount} {tr("แร็ค", "racks")} · {col.aisleRows.length}{" "}
                  {tr("แถว", "rows")}
                </span>
              </div>
              <div className="space-y-4">
                {col.aisleRows.map((aisle) => (
                  <div
                    key={`${col.zone}-${aisle.aisle}`}
                    className={`space-y-3 rounded-lg border px-3 py-3 ${bandTone}`}
                  >
                    <div className={`text-base font-bold tracking-tight ${dark ? "text-gold" : "text-ink"}`}>
                      {aisleRowLabel} {aisle.aisleNo}
                      <span className={`ml-2 text-xs font-normal ${muted}`}>
                        {aisle.racks.length} {tr("แร็ค", "racks")}
                      </span>
                    </div>
                    <div className="space-y-4">
                      {aisle.racks.map((rack) => (
                        <div key={`${col.zone}-${aisle.aisle}-${rack.rack}`} className="min-w-0 space-y-2">
                          <div
                            className={`text-sm font-semibold ${dark ? "text-silver-metal" : "text-ink/80"}`}
                          >
                            {rackLabel} {rack.rackNo}
                          </div>
                          <div className="space-y-1.5">
                            {rack.levels.map(({ shelf, levelNo, bins: shelfBins }) => (
                              <div key={shelf} className="flex min-w-0 items-start gap-2">
                                <span
                                  className={`mt-1.5 w-[3.5rem] shrink-0 text-xs tabular-nums ${muted}`}
                                >
                                  {levelLabel} {levelNo}
                                </span>
                                <div
                                  className="grid min-w-0 flex-1 gap-1"
                                  style={{
                                    gridTemplateColumns: `repeat(${slotsPerShelf}, minmax(0, 1fr))`,
                                  }}
                                >
                                  {Array.from({ length: slotsPerShelf }, (_, i) => {
                                    const b = shelfBins[i];
                                    return b ? (
                                      <BinCell
                                        key={b.id}
                                        bin={b}
                                        data={data}
                                        onOpen={onOpen}
                                        rank={highlightRank.get(b.id)}
                                        fluid
                                      />
                                    ) : (
                                      <div
                                        key={`pad-${shelf}-${i}`}
                                        className="h-[3.75rem] min-w-0 rounded border border-dashed border-transparent"
                                        aria-hidden
                                      />
                                    );
                                  })}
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
