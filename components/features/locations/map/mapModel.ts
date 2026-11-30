import { binCapacityFor } from "@/lib/domain/core";
import { skuVariant } from "@/lib/domain/format";
import type { AppState, Bin, ZoneType } from "@/lib/domain/types";

/** Sellable floor bins — shown as one warehouse (not split pickface vs storage). */
export const MAIN_ZONES: ZoneType[] = ["pickface", "storage"];

/** Support areas - collapsed so the map stays stock-first. */
export const SPECIAL_ZONES: ZoneType[] = [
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

export const ZONE_LABEL: Record<ZoneType, { th: string; en: string }> = {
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

export function isMainFloor(z: ZoneType): boolean {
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

export function shortStockLabel(data: AppState, bin: Bin, lang: "th" | "en"): string | null {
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

export function shortStockMeta(data: AppState, bin: Bin, pct: number): string | null {
  const rows = data.stock.filter((r) => r.binId === bin.id && r.qty > 0);
  if (rows.length === 0) return null;
  const qty = rows.reduce((n, r) => n + r.qty, 0);
  return `×${qty} · ${Math.round(pct)}%`;
}

export function fillClass(pct: number, active: boolean, golden: boolean): string {
  if (!active) return "border-dashed border-silver-metal bg-silver/40 text-muted opacity-60";
  if (pct >= 95) return "border-danger/70 bg-danger/15 text-ink";
  if (pct >= 60) return "border-gold bg-gold/35 text-ink";
  if (pct > 0) return "border-gold/70 bg-gold/15 text-ink";
  return golden
    ? "border-gold bg-white text-ink ring-1 ring-gold/40"
    : "border-silver-metal bg-white text-ink";
}


/** Drop leading zeros so "01" reads as "1" on the floor map. */
export function floorNum(code: string): string {
  const n = Number(code);
  return Number.isFinite(n) ? String(n) : code;
}

type LevelMap = Map<string, Bin[]>;
type RackMap = Map<string, LevelMap>;
type AisleMap = Map<string, RackMap>;

const byNumeric = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

/**
 * Columns = zone (A / B) so both zones stay on screen.
 * Inside each zone: aisle bands stacked → racks stacked → levels → bins.
 */
export function buildZoneColumns(bins: Bin[]) {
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
    .sort(([a], [b]) => byNumeric(a, b))
    .map(([zone, aisles]) => {
      const aisleRows = [...aisles.entries()]
        .sort(([a], [b]) => byNumeric(a, b))
        .map(([aisle, racks]) => {
          const rackList = [...racks.entries()]
            .sort(([a], [b]) => byNumeric(a, b))
            .map(([rack, levels]) => {
              const levelList = [...levels.entries()]
                .sort(([a], [b]) => byNumeric(b, a))
                .map(([shelf, shelfBins]) => {
                  const sorted = shelfBins.slice().sort((x, y) => x.bin.localeCompare(y.bin));
                  slotsPerShelf = Math.max(slotsPerShelf, sorted.length);
                  return { shelf, levelNo: floorNum(shelf), bins: sorted };
                });
              return { rack, rackNo: floorNum(rack), levels: levelList };
            });
          return { aisle, aisleNo: floorNum(aisle), racks: rackList };
        });
      const rackCount = aisleRows.reduce((n, a) => n + a.racks.length, 0);
      return { zone, aisleRows, rackCount };
    });
  return { zoneCols, slotsPerShelf };
}

/** Split bins into the main floor and the collapsed special areas (in display order). */
export function splitZones(bins: Bin[], stockOnly: boolean) {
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
}

export const hasStock = (data: AppState, bin: Bin) =>
  data.stock.some((r) => r.binId === bin.id && r.qty > 0);
