import { addDays, localDate } from "../clock";
import { DEFAULT_CARRIERS } from "../domain/carriers";
import { addStock, binCapacityFor, nextId, pushLedger, type Ctx } from "../domain/core";
import { createOrder } from "../domain/orders";
import { ORDER_POOL } from "../domain/orderPool";
import { assignPickSeq } from "../domain/routing";
import type {
  AppState,
  Bin,
  Brand,
  Category,
  Dims,
  Ergonomics,
  ID,
  LocationNode,
  Sku,
  StoragePolicy,
  Supplier,
  ZoneType,
} from "../domain/types";
import { emptyState } from "./empty";

/* ----------------------------- locations ----------------------------- */

interface ZoneSpec {
  zone: string;
  zoneType: ZoneType;
  aisles: string[];
  racks: string[];
  shelves: string[];
  bins: string[];
  maxWeightG: number;
  maxVolumeCm3: number;
  maxDimsCm: Dims;
  ergo: (shelf: string) => Ergonomics;
}

const big = { maxWeightG: 500000, maxVolumeCm3: 3000000, maxDimsCm: { l: 120, w: 100, h: 100 } };
const one = ["01"];

const ZONES: ZoneSpec[] = [
  { zone: "R", zoneType: "receiving", aisles: one, racks: one, shelves: ["1"], bins: ["01", "02", "03", "04"], ...big, ergo: () => "floor" },
  { zone: "Q", zoneType: "quarantine", aisles: one, racks: one, shelves: ["1"], bins: ["01", "02", "03", "04"], ...big, ergo: () => "floor" },
  {
    zone: "A", zoneType: "pickface", aisles: ["01", "02"], racks: ["01", "02"], shelves: ["1", "2", "3"], bins: ["01", "02", "03"],
    maxWeightG: 12000, maxVolumeCm3: 100000, maxDimsCm: { l: 60, w: 40, h: 40 },
    ergo: (sh) => (sh === "2" ? "golden" : sh === "3" ? "high" : "normal"),
  },
  {
    zone: "B", zoneType: "storage", aisles: ["01", "02"], racks: ["01", "02"], shelves: ["1", "2", "3"], bins: ["01", "02", "03"],
    maxWeightG: 30000, maxVolumeCm3: 250000, maxDimsCm: { l: 80, w: 60, h: 60 },
    ergo: (sh) => (sh === "1" ? "floor" : sh === "3" ? "high" : "normal"),
  },
  { zone: "P", zoneType: "pack", aisles: one, racks: one, shelves: ["1"], bins: ["01", "02"], ...big, ergo: () => "normal" },
  { zone: "S", zoneType: "staging", aisles: one, racks: one, shelves: ["1"], bins: ["01", "02", "03", "04"], ...big, ergo: () => "floor" },
  { zone: "T", zoneType: "returns", aisles: one, racks: one, shelves: ["1"], bins: ["01", "02", "03"], ...big, ergo: () => "floor" },
  { zone: "X", zoneType: "repack", aisles: one, racks: one, shelves: ["1"], bins: ["01", "02"], ...big, ergo: () => "normal" },
  { zone: "D", zoneType: "destroy", aisles: one, racks: one, shelves: ["1"], bins: ["01"], ...big, ergo: () => "floor" },
  { zone: "V", zoneType: "rtv", aisles: one, racks: one, shelves: ["1"], bins: ["01"], ...big, ergo: () => "floor" },
];

function buildLocations(s: AppState): void {
  const nodes = new Map<string, LocationNode>();
  const node = (kind: LocationNode["kind"], key: string, code: string, parentKey: string | null) => {
    let n = nodes.get(key);
    if (!n) {
      n = { id: `node:${key}`, kind, parentId: parentKey ? `node:${parentKey}` : null, code };
      nodes.set(key, n);
    }
    return n;
  };
  for (const z of ZONES) {
    for (const aisle of z.aisles)
      for (const rack of z.racks)
        for (const shelf of z.shelves)
          for (const bin of z.bins) {
            const zk = z.zone;
            const ak = `${zk}-${aisle}`;
            const rk = `${ak}-${rack}`;
            const sk = `${rk}-${shelf}`;
            const bk = `${sk}-${bin}`;
            node("zone", zk, zk, null);
            node("aisle", ak, aisle, zk);
            node("rack", rk, rack, ak);
            node("shelf", sk, shelf, rk);
            const bn = node("bin", bk, bin, sk);
            const b: Bin = {
              id: `bin:${bk}`,
              nodeId: bn.id,
              barcode: `LOC:${bk}`,
              zone: z.zone,
              aisle,
              rack,
              shelf,
              bin,
              path: bk,
              zoneType: z.zoneType,
              maxWeightG: z.maxWeightG,
              maxVolumeCm3: z.maxVolumeCm3,
              maxDimsCm: z.maxDimsCm,
              ergonomics: z.ergo(shelf),
              pickSeq: 0,
              active: true,
            };
            s.bins.push(b);
          }
  }
  s.nodes = [...nodes.values()];
  assignPickSeq(s.bins, ZONES.map((z) => z.zone));
}

/* -------------------------------- SKUs -------------------------------- */

interface ModelSpec {
  model: string;
  nameTh: string;
  nameEn: string;
  variants: { key?: string; color?: [string, string]; size?: string }[];
  dims: Dims;
  weightG: number;
  sizeClass: Sku["sizeClass"];
  packClass: Sku["packClass"];
  velocity: Sku["velocity"];
  supplier: ID;
  brand: ID;
  category: ID;
  expiry?: number; // min shelf life days when the SKU tracks lot + expiry
  /** Path under /public for the product photo. */
  imageUrl: string;
}

const BRANDS: Brand[] = [
  { id: "brand-bonback", code: "BONBACK", name: { th: "บอนแบค", en: "Bonback" } },
  { id: "brand-happytrend", code: "HAPPYTREND", name: { th: "แฮปปี้เทรนด์", en: "Happy Trend" } },
];

const CATEGORIES: Category[] = [
  { id: "cat-bb-original", code: "BB-ORIGINAL", name: { th: "บอนแบค ออริจินัล", en: "Bonback Original" } },
  { id: "cat-bb-collagen", code: "BB-COLLAGEN", name: { th: "บอนแบค คอลลาเจน", en: "Bonback Collagen" } },
  { id: "cat-bb-ginseng", code: "BB-GINSENG", name: { th: "บอนแบค โสม", en: "Bonback Ginseng" } },
  { id: "cat-ht-coffee", code: "HT-COFFEE", name: { th: "กาแฟ Happy Trend", en: "Happy Trend Coffee" } },
];

const STORAGE_POLICIES: StoragePolicy[] = [
  { id: "pol-bb-original", brandId: "brand-bonback", categoryId: "cat-bb-original", preferredZones: ["A"], priority: 10 },
  { id: "pol-bb-collagen", brandId: "brand-bonback", categoryId: "cat-bb-collagen", preferredZones: ["B"], priority: 10 },
  { id: "pol-bb-ginseng", brandId: "brand-bonback", categoryId: "cat-bb-ginseng", preferredZones: ["B"], priority: 8 },
  { id: "pol-ht-coffee", brandId: "brand-happytrend", categoryId: "cat-ht-coffee", preferredZones: ["A", "B"], priority: 5 },
];

/** Bonback / Happy Trend catalog — beverages arrive in lots with expiry. */
const MODELS: ModelSpec[] = [
  { model: "BB-ORG-42-6P", nameTh: "บอนแบค ออริจินัล 42 มล. (6 ขวด)", nameEn: "Bonback Original 42 ml (6-pack)", variants: [{}], dims: { l: 18, w: 12, h: 10 }, weightG: 900, sizeClass: "M", packClass: "box", velocity: "A", supplier: "sup-1", brand: "brand-bonback", category: "cat-bb-original", expiry: 180, imageUrl: "/products/bb-org-42.jpg" },
  { model: "BB-ORG-75-6P", nameTh: "บอนแบค ออริจินัล 75 มล. (6 ขวด)", nameEn: "Bonback Original 75 ml (6-pack)", variants: [{}], dims: { l: 20, w: 14, h: 12 }, weightG: 1400, sizeClass: "M", packClass: "box", velocity: "A", supplier: "sup-1", brand: "brand-bonback", category: "cat-bb-original", expiry: 180, imageUrl: "/products/bb-org-75.jpg" },
  { model: "BB-ORG-200-3P", nameTh: "บอนแบค ออริจินัล 200 มล. (3 ขวด)", nameEn: "Bonback Original 200 ml (3-pack)", variants: [{}], dims: { l: 22, w: 16, h: 14 }, weightG: 1800, sizeClass: "L", packClass: "box", velocity: "B", supplier: "sup-1", brand: "brand-bonback", category: "cat-bb-original", expiry: 180, imageUrl: "/products/bb-org-200.jpg" },
  { model: "BB-COL-42-6P", nameTh: "บอนแบค คอลลาเจน 42 มล. (6 ขวด)", nameEn: "Bonback Collagen 42 ml (6-pack)", variants: [{}], dims: { l: 18, w: 12, h: 10 }, weightG: 920, sizeClass: "M", packClass: "box", velocity: "A", supplier: "sup-1", brand: "brand-bonback", category: "cat-bb-collagen", expiry: 180, imageUrl: "/products/bb-col-42.jpg" },
  { model: "BB-COL-200-3P", nameTh: "บอนแบค คอลลาเจน 200 มล. (3 ขวด)", nameEn: "Bonback Collagen 200 ml (3-pack)", variants: [{}], dims: { l: 22, w: 16, h: 14 }, weightG: 1850, sizeClass: "L", packClass: "box", velocity: "A", supplier: "sup-1", brand: "brand-bonback", category: "cat-bb-collagen", expiry: 180, imageUrl: "/products/bb-col-200.jpg" },
  { model: "BB-COL-200-6P", nameTh: "บอนแบค คอลลาเจน 200 มล. (6 ขวด)", nameEn: "Bonback Collagen 200 ml (6-pack)", variants: [{}], dims: { l: 28, w: 20, h: 16 }, weightG: 3600, sizeClass: "L", packClass: "box", velocity: "B", supplier: "sup-1", brand: "brand-bonback", category: "cat-bb-collagen", expiry: 180, imageUrl: "/products/bb-col-200-6pack.jpg" },
  { model: "BB-COL-250-3P", nameTh: "บอนแบค คอลลาเจน 250 มล. (3 ขวด)", nameEn: "Bonback Collagen 250 ml (3-pack)", variants: [{}], dims: { l: 24, w: 16, h: 15 }, weightG: 2100, sizeClass: "L", packClass: "box", velocity: "B", supplier: "sup-1", brand: "brand-bonback", category: "cat-bb-collagen", expiry: 180, imageUrl: "/products/bb-col-250.jpg" },
  { model: "BB-GIN-42-6P", nameTh: "บอนแบค โสม 42 มล. (6 ขวด)", nameEn: "Bonback Ginseng 42 ml (6-pack)", variants: [{}], dims: { l: 18, w: 12, h: 10 }, weightG: 910, sizeClass: "M", packClass: "box", velocity: "A", supplier: "sup-1", brand: "brand-bonback", category: "cat-bb-ginseng", expiry: 180, imageUrl: "/products/bb-gin-42.jpg" },
  { model: "BB-GIN-42-12P", nameTh: "บอนแบค โสม 42 มล. (12 ขวด)", nameEn: "Bonback Ginseng 42 ml (12-pack)", variants: [{}], dims: { l: 28, w: 18, h: 12 }, weightG: 1800, sizeClass: "L", packClass: "box", velocity: "B", supplier: "sup-1", brand: "brand-bonback", category: "cat-bb-ginseng", expiry: 180, imageUrl: "/products/bb-gin-42-12.jpg" },
  { model: "BB-GIN-75-6P", nameTh: "บอนแบค โสม 75 มล. (6 ขวด)", nameEn: "Bonback Ginseng 75 ml (6-pack)", variants: [{}], dims: { l: 20, w: 14, h: 12 }, weightG: 1450, sizeClass: "M", packClass: "box", velocity: "B", supplier: "sup-1", brand: "brand-bonback", category: "cat-bb-ginseng", expiry: 180, imageUrl: "/products/bb-gin-75.jpg" },
  // Happy Trend retail packs are 20 sachets (often sold as 5-pack sets on PO).
  { model: "HT-CF-ORIG-20S", nameTh: "กาแฟ Happy Trend สูตรดั้งเดิม (20 ซอง)", nameEn: "Happy Trend Coffee Original (20 sachets)", variants: [{}], dims: { l: 18, w: 12, h: 8 }, weightG: 420, sizeClass: "S", packClass: "envelope", velocity: "A", supplier: "sup-2", brand: "brand-happytrend", category: "cat-ht-coffee", expiry: 180, imageUrl: "/products/ht-orig.jpg" },
  { model: "HT-CF-LATTE-20S", nameTh: "กาแฟ Happy Trend ลาเต้ (20 ซอง)", nameEn: "Happy Trend Latte (20 sachets)", variants: [{}], dims: { l: 18, w: 12, h: 8 }, weightG: 430, sizeClass: "S", packClass: "envelope", velocity: "B", supplier: "sup-2", brand: "brand-happytrend", category: "cat-ht-coffee", expiry: 180, imageUrl: "/products/ht-latte.jpg" },
  { model: "HT-CF-MOCHA-20S", nameTh: "กาแฟ Happy Trend มอคค่า (20 ซอง)", nameEn: "Happy Trend Mocha (20 sachets)", variants: [{}], dims: { l: 18, w: 12, h: 8 }, weightG: 430, sizeClass: "S", packClass: "envelope", velocity: "C", supplier: "sup-2", brand: "brand-happytrend", category: "cat-ht-coffee", expiry: 180, imageUrl: "/products/ht-mocha.jpg" },
];

function buildSkus(s: AppState): void {
  let i = 0;
  for (const m of MODELS) {
    for (const v of m.variants) {
      i += 1;
      const code = [m.model, v.key, v.size].filter(Boolean).join("-");
      const zone =
        m.category === "cat-bb-original" || m.category === "cat-ht-coffee"
          ? m.velocity === "A"
            ? "A"
            : "B"
          : "B";
      s.skus.push({
        id: `sku-${String(i).padStart(3, "0")}`,
        code,
        modelCode: m.model,
        name: { th: m.nameTh, en: m.nameEn },
        color: v.color ? { th: v.color[0], en: v.color[1] } : undefined,
        size: v.size,
        barcodes: [`88500010${String(i).padStart(5, "0")}`],
        dimsCm: m.dims,
        weightG: m.weightG,
        sizeClass: m.sizeClass,
        packClass: m.packClass,
        velocity: m.velocity,
        tracksLot: true,
        tracksExpiry: true,
        minShelfLifeDays: m.expiry,
        supplierId: m.supplier,
        brandId: m.brand,
        categoryId: m.category,
        location: zone,
        minQty: m.velocity === "A" ? 10 : m.velocity === "B" ? 5 : 2,
        maxQty: m.velocity === "A" ? 120 : m.velocity === "B" ? 60 : 30,
        active: true,
        imageUrl: m.imageUrl,
      });
    }
  }
}

const SUPPLIERS: Supplier[] = [
  { id: "sup-1", name: { th: "บจก. บอนแบค", en: "Bonback Co., Ltd." }, rtvContact: "claims@bonback.example" },
  { id: "sup-2", name: { th: "บจก. แฮปปี้เทรนด์", en: "Happy Trend Co., Ltd." }, rtvContact: "rtv@happytrend.example" },
];

/* ------------------------------- stock ------------------------------- */

function seedStock(s: AppState, ctx: Ctx, date: string): void {
  const at = (daysAgo: number) => `${addDays(date, -daysAgo)}T03:00:00.000Z`;
  const bins = (pred: (b: Bin) => boolean) => s.bins.filter((b) => b.active && pred(b));
  const pools = {
    A: bins((b) => b.zone === "A" && b.ergonomics === "golden"),
    B: [
      ...bins((b) => b.zone === "A" && b.ergonomics === "normal"),
      ...bins((b) => b.zone === "B" && b.ergonomics === "normal"),
    ],
    C: bins((b) => b.zone === "B" && b.ergonomics === "floor"),
  };
  const cursor = { A: 0, B: 0, C: 0 };
  const allStorable = bins((b) => b.zone === "A" || b.zone === "B");
  /**
   * Pick a bin that really has room (used never exceeds capacity). Prefer the velocity pool,
   * then any storable bin; if nothing fits the full quantity, use the roomiest bin and
   * shrink the quantity to what fits. Returns undefined when the SKU fits nowhere.
   */
  const place = (v: "A" | "B" | "C", sku: Sku, qty: number): { bin: Bin; qty: number } | undefined => {
    const pool = pools[v];
    for (let tries = 0; tries < pool.length; tries++) {
      const b = pool[cursor[v] % pool.length];
      cursor[v] += 1;
      if (binCapacityFor(s, b, sku) >= qty) return { bin: b, qty };
    }
    const anyFit = allStorable.find((b) => binCapacityFor(s, b, sku) >= qty);
    if (anyFit) return { bin: anyFit, qty };
    let best: Bin | undefined;
    let bestCap = 0;
    for (const b of allStorable) {
      const c = binCapacityFor(s, b, sku);
      if (c > bestCap) {
        best = b;
        bestCap = c;
      }
    }
    return best ? { bin: best, qty: bestCap } : undefined;
  };
  /** Scarce SKU for allocation “awaiting stock” demos. */
  const override: Record<string, number> = {
    "HT-CF-LATTE-20S": 1,
    "HT-CF-MOCHA-20S": 3,
    "BB-ORG-200-3P": 4,
  };

  // Place scarce overrides first so bins still have room for demo ATP.
  const orderedSkus = [...s.skus].sort((a, b) => {
    const ao = a.code in override ? 0 : 1;
    const bo = b.code in override ? 0 : 1;
    return ao - bo;
  });
  for (const sku of orderedSkus) {
    const prefix = sku.modelCode.replace(/[^A-Z]/gi, "").slice(0, 2).toUpperCase() || "BB";
    const lots =
      sku.code === "BB-COL-42-6P"
        ? [
            { lot: "BC-2606A", exp: addDays(date, 30), qty: 10, ago: 120 },
            { lot: "BC-2611B", exp: addDays(date, 150), qty: 36, ago: 60 },
            { lot: "BC-2704C", exp: addDays(date, 300), qty: 36, ago: 20 },
          ]
        : sku.code in override
          ? [{ lot: `${prefix}-2610`, exp: addDays(date, 500), qty: override[sku.code], ago: 12 }]
          : [
              { lot: `${prefix}-2606A`, exp: addDays(date, 45), qty: 12, ago: 150 },
              { lot: `${prefix}-2701B`, exp: addDays(date, 200), qty: 30, ago: 70 },
              { lot: `${prefix}-2705C`, exp: addDays(date, 400), qty: 25, ago: 15 },
            ];
    for (const l of lots) {
      const spot = place(sku.velocity, sku, l.qty);
      if (!spot) continue;
      addStock(s, {
        skuId: sku.id,
        lotNo: l.lot,
        expiryDate: l.exp,
        receivedAt: at(l.ago),
        binId: spot.bin.id,
        status: "sellable",
        qty: spot.qty,
      });
    }
  }

  // Held / quarantined stock from earlier inspections.
  const qBins = bins((b) => b.zoneType === "quarantine");
  const org = s.skus.find((k) => k.code === "BB-ORG-75-6P")!;
  const coffee = s.skus.find((k) => k.code === "HT-CF-ORIG-20S")!;
  addStock(s, {
    skuId: org.id,
    lotNo: "BB-2608Q",
    expiryDate: addDays(date, 120),
    receivedAt: at(30),
    binId: qBins[0].id,
    status: "quarantine",
    qty: 6,
  });
  addStock(s, {
    skuId: coffee.id,
    lotNo: "HT-2610H",
    expiryDate: addDays(date, 200),
    receivedAt: at(9),
    binId: qBins[1].id,
    status: "hold",
    qty: 4,
  });

  for (const r of s.stock.filter((x) => x.status === "sellable")) {
    pushLedger(s, ctx, { type: "putaway", skuId: r.skuId, lotNo: r.lotNo, toBinId: r.binId, qty: r.qty, note: "seed" });
  }
}

/* -------------------------------- ASNs -------------------------------- */

function seedInbound(s: AppState, ctx: Ctx, date: string): void {
  const sku = (code: string) => s.skus.find((k) => k.code === code)!.id;
  const defs: {
    asnNo: string;
    supplier: ID;
    day: number;
    dock: string;
    lines: { code: string; qty: number; lot?: string; exp?: number }[];
  }[] = [
    {
      asnNo: "ASN-2611-001",
      supplier: "sup-1",
      day: 0,
      dock: "D1",
      lines: [
        { code: "BB-ORG-42-6P", qty: 40, lot: "BB-ORG-2711A", exp: 300 },
        { code: "BB-ORG-75-6P", qty: 60, lot: "BB-ORG-2711B", exp: 300 },
        { code: "BB-ORG-200-3P", qty: 30, lot: "BB-ORG-2711C", exp: 280 },
      ],
    },
    {
      asnNo: "ASN-2611-002",
      supplier: "sup-1",
      day: 0,
      dock: "D2",
      lines: [
        { code: "BB-COL-42-6P", qty: 48, lot: "BB-COL-2711A", exp: 300 },
        { code: "BB-COL-200-3P", qty: 36, lot: "BB-COL-2711B", exp: 280 },
        { code: "BB-COL-250-3P", qty: 24, lot: "BB-COL-2711C", exp: 280 },
      ],
    },
    {
      asnNo: "ASN-2611-003",
      supplier: "sup-1",
      day: 0,
      dock: "D1",
      lines: [
        { code: "BB-GIN-42-6P", qty: 48, lot: "BB-GIN-2711A", exp: 300 },
        { code: "BB-GIN-75-6P", qty: 36, lot: "BB-GIN-2711B", exp: 280 },
      ],
    },
    {
      asnNo: "ASN-2611-004",
      supplier: "sup-2",
      day: 0,
      dock: "D3",
      // PO qty = packs; each pack is 20 sachets (e.g. 25 packs = 500 sachets).
      lines: [
        { code: "HT-CF-ORIG-20S", qty: 25, lot: "HT-ORIG-2711A", exp: 400 },
        { code: "HT-CF-LATTE-20S", qty: 15, lot: "HT-LAT-2711A", exp: 400 },
        { code: "HT-CF-MOCHA-20S", qty: 10, lot: "HT-MOC-2711A", exp: 400 },
      ],
    },
    {
      asnNo: "ASN-2611-005",
      supplier: "sup-1",
      day: 1,
      dock: "D2",
      lines: [
        { code: "BB-COL-200-6P", qty: 20, lot: "BB-COL-2712A", exp: 320 },
        { code: "BB-GIN-42-12P", qty: 20, lot: "BB-GIN-2712A", exp: 320 },
        { code: "BB-ORG-42-6P", qty: 50, lot: "BB-ORG-2712A", exp: 320 },
      ],
    },
    {
      asnNo: "ASN-2611-006",
      supplier: "sup-2",
      day: 1,
      dock: "D3",
      lines: [
        { code: "HT-CF-MOCHA-20S", qty: 20, lot: "HT-MOC-2712A", exp: 420 },
        { code: "HT-CF-ORIG-20S", qty: 15, lot: "HT-ORIG-2712A", exp: 420 },
      ],
    },
  ];
  for (const d of defs) {
    const poId = nextId(s, "po");
    s.pos.push({
      id: poId,
      poNo: `PO-${d.asnNo.slice(-3)}-${date.slice(2, 4)}`,
      supplierId: d.supplier,
      lines: d.lines.map((l) => ({ skuId: sku(l.code), qty: l.qty })),
    });
    const asnId = nextId(s, "asn");
    s.asns.push({
      id: asnId,
      asnNo: d.asnNo,
      poId,
      supplierId: d.supplier,
      expectedAt: addDays(date, d.day),
      dockDoor: d.dock,
      status: "expected",
      createdAt: ctx.now,
      lines: d.lines.map((l, i) => ({
        id: `${asnId}-L${i + 1}`,
        skuId: sku(l.code),
        expectedQty: l.qty,
        receivedQty: 0,
        lotNo: l.lot,
        expiryDate: l.exp ? addDays(date, l.exp) : undefined,
      })),
    });
  }
}

/* ------------------------------- public ------------------------------- */

/** Build the complete demo dataset. `now` comes from an effect/handler, never render. */
export function buildSeed(now: string, lang: AppState["settings"]["lang"] = "th"): AppState {
  const s = emptyState();
  const ctx: Ctx = { now };
  const date = localDate(now);
  s.seeded = true;
  s.settings.lang = lang;
  s.settings.carriers = structuredClone(DEFAULT_CARRIERS);
  s.suppliers = structuredClone(SUPPLIERS);
  s.brands = structuredClone(BRANDS);
  s.categories = structuredClone(CATEGORIES);
  s.storagePolicies = structuredClone(STORAGE_POLICIES);
  buildLocations(s);
  buildSkus(s);
  seedStock(s, ctx, date);
  seedInbound(s, ctx, date);
  for (let i = 0; i < 14; i++) createOrder(s, ctx, ORDER_POOL[i]);
  s.simCursor = 14;
  return s;
}
