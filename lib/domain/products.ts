import { fail, nextId, ok, skuById, type Ctx, type Result } from "./core";
import type { AppState, ID, L10n, StoragePolicy } from "./types";

export function upsertBrand(
  s: AppState,
  _ctx: Ctx,
  input: { id?: ID; code: string; name: L10n },
): Result<{ id: ID }> {
  const code = input.code.trim().toUpperCase();
  if (!code || !input.name.th.trim() || !input.name.en.trim()) return fail("INVALID_INPUT");
  if (input.id) {
    const existing = s.brands.find((b) => b.id === input.id);
    if (!existing) return fail("INVALID_INPUT", "brand");
    if (s.brands.some((b) => b.id !== input.id && b.code === code)) return fail("INVALID_INPUT", "code");
    existing.code = code;
    existing.name = { th: input.name.th.trim(), en: input.name.en.trim() };
    return ok({ id: existing.id });
  }
  if (s.brands.some((b) => b.code === code)) return fail("INVALID_INPUT", "code");
  const id = nextId(s, "brand");
  s.brands.push({ id, code, name: { th: input.name.th.trim(), en: input.name.en.trim() } });
  return ok({ id });
}

export function upsertCategory(
  s: AppState,
  _ctx: Ctx,
  input: { id?: ID; code: string; name: L10n },
): Result<{ id: ID }> {
  const code = input.code.trim().toUpperCase();
  if (!code || !input.name.th.trim() || !input.name.en.trim()) return fail("INVALID_INPUT");
  if (input.id) {
    const existing = s.categories.find((c) => c.id === input.id);
    if (!existing) return fail("INVALID_INPUT", "category");
    if (s.categories.some((c) => c.id !== input.id && c.code === code)) return fail("INVALID_INPUT", "code");
    existing.code = code;
    existing.name = { th: input.name.th.trim(), en: input.name.en.trim() };
    return ok({ id: existing.id });
  }
  if (s.categories.some((c) => c.code === code)) return fail("INVALID_INPUT", "code");
  const id = nextId(s, "cat");
  s.categories.push({ id, code, name: { th: input.name.th.trim(), en: input.name.en.trim() } });
  return ok({ id });
}

/** Seeded product photos keyed by model code (kept in sync with `lib/store/seed.ts`). */
const SEED_IMAGE_BY_MODEL: Record<string, string> = {
  "BB-ORG-42-6P": "/products/bb-org-42.jpg",
  "BB-ORG-75-6P": "/products/bb-org-75.jpg",
  "BB-ORG-200-3P": "/products/bb-org-200.jpg",
  "BB-COL-42-6P": "/products/bb-col-42.jpg",
  "BB-COL-200-3P": "/products/bb-col-200.jpg",
  "BB-COL-200-6P": "/products/bb-col-200-6pack.jpg",
  "BB-COL-250-3P": "/products/bb-col-250.jpg",
  "BB-GIN-42-6P": "/products/bb-gin-42.jpg",
  "BB-GIN-42-12P": "/products/bb-gin-42-12.jpg",
  "BB-GIN-75-6P": "/products/bb-gin-75.jpg",
  "HT-CF-ORIG-20S": "/products/ht-orig.jpg",
  "HT-CF-LATTE-20S": "/products/ht-latte.jpg",
  "HT-CF-MOCHA-20S": "/products/ht-mocha.jpg",
};

/** Fill missing location fields on older seeded SKUs. */
export function normalizeSkuLocations(s: AppState): void {
  for (const sku of s.skus) {
    if (!sku.location) sku.location = sku.velocity === "A" ? "A" : "B";
    if (sku.minQty == null || !Number.isFinite(sku.minQty)) sku.minQty = 5;
    if (sku.maxQty == null || !Number.isFinite(sku.maxQty)) sku.maxQty = 60;
    if (sku.minQty > sku.maxQty) sku.maxQty = sku.minQty;
    if (sku.active == null) sku.active = true;
    if (!sku.imageUrl && sku.modelCode && SEED_IMAGE_BY_MODEL[sku.modelCode]) {
      sku.imageUrl = SEED_IMAGE_BY_MODEL[sku.modelCode];
    }
  }
}

/** Create a product with location / min-max / status. Code is auto-generated as SKU-xxxx. */
export function createSkuLocation(
  s: AppState,
  _ctx: Ctx,
  input: {
    nameTh: string;
    nameEn: string;
    location: string;
    minQty: number;
    maxQty: number;
    active?: boolean;
    barcode?: string;
  },
): Result<{ id: ID }> {
  const nameTh = input.nameTh.trim();
  const nameEn = input.nameEn.trim() || nameTh;
  const location = input.location.trim().toUpperCase();
  if (!nameTh || !location) return fail("INVALID_INPUT");
  if (!Number.isFinite(input.minQty) || input.minQty < 0) return fail("INVALID_INPUT", "minQty");
  if (!Number.isFinite(input.maxQty) || input.maxQty < 0) return fail("INVALID_INPUT", "maxQty");
  if (input.minQty > input.maxQty) return fail("INVALID_INPUT", "minMax");
  const brandId = s.brands[0]?.id ?? "brand-bonback";
  const categoryId = s.categories[0]?.id ?? "cat-bb-original";
  const supplierId = s.suppliers[0]?.id ?? "sup-1";
  if (!s.brands.some((b) => b.id === brandId)) {
    s.brands.push({ id: brandId, code: "GEN", name: { th: "ทั่วไป", en: "General" } });
  }
  if (!s.categories.some((c) => c.id === categoryId)) {
    s.categories.push({ id: categoryId, code: "GEN", name: { th: "ทั่วไป", en: "General" } });
  }
  const id = nextId(s, "sku");
  const suffix = id.includes("-") ? id.slice(id.indexOf("-") + 1) : id;
  let code = `SKU-${suffix}`;
  let bump = 0;
  while (s.skus.some((k) => k.code === code)) {
    bump += 1;
    code = `SKU-${suffix}-${bump}`;
  }
  const barcode = input.barcode?.trim() || `885${suffix.replace(/\D/g, "").padStart(10, "0")}`.slice(0, 13);
  s.skus.push({
    id,
    code,
    modelCode: code,
    name: { th: nameTh, en: nameEn },
    barcodes: [barcode],
    dimsCm: { l: 20, w: 15, h: 10 },
    weightG: 200,
    sizeClass: "M",
    packClass: "box",
    velocity: "B",
    tracksLot: false,
    tracksExpiry: false,
    supplierId,
    brandId,
    categoryId,
    location,
    minQty: Math.floor(input.minQty),
    maxQty: Math.floor(input.maxQty),
    active: input.active !== false,
  });
  return ok({ id });
}

/** Update only product-location fields: zone, min/max, active. */
export function updateSkuMaster(
  s: AppState,
  _ctx: Ctx,
  input: {
    skuId: ID;
    location?: string;
    minQty?: number;
    maxQty?: number;
    active?: boolean;
  },
): Result<void> {
  const sku = skuById(s, input.skuId);
  if (!sku) return fail("SKU_NOT_FOUND");
  if (input.location !== undefined) {
    const loc = input.location.trim().toUpperCase();
    if (!loc) return fail("INVALID_INPUT", "location");
    sku.location = loc;
  }
  if (input.minQty !== undefined) {
    if (!Number.isFinite(input.minQty) || input.minQty < 0) return fail("INVALID_INPUT", "minQty");
    sku.minQty = Math.floor(input.minQty);
  }
  if (input.maxQty !== undefined) {
    if (!Number.isFinite(input.maxQty) || input.maxQty < 0) return fail("INVALID_INPUT", "maxQty");
    sku.maxQty = Math.floor(input.maxQty);
  }
  if (sku.minQty > sku.maxQty) return fail("INVALID_INPUT", "minMax");
  if (input.active !== undefined) sku.active = input.active;
  return ok();
}

export function upsertStoragePolicy(
  s: AppState,
  _ctx: Ctx,
  input: {
    id?: ID;
    brandId?: ID;
    categoryId?: ID;
    preferredZones: string[];
    preferredAisles?: string[];
    priority?: number;
  },
): Result<{ id: ID }> {
  if (!input.brandId && !input.categoryId) return fail("INVALID_INPUT", "match");
  if (input.brandId && !s.brands.some((b) => b.id === input.brandId)) return fail("INVALID_INPUT", "brand");
  if (input.categoryId && !s.categories.some((c) => c.id === input.categoryId))
    return fail("INVALID_INPUT", "category");
  const zones = [...new Set(input.preferredZones.map((z) => z.trim()).filter(Boolean))];
  if (zones.length === 0) return fail("INVALID_INPUT", "zones");
  const aisles = input.preferredAisles
    ? [...new Set(input.preferredAisles.map((a) => a.trim()).filter(Boolean))]
    : undefined;
  if (
    s.storagePolicies.some(
      (p) => p.id !== input.id && p.brandId === input.brandId && p.categoryId === input.categoryId,
    )
  )
    return fail("INVALID_INPUT", "duplicate");
  const existingPriority = s.storagePolicies.find((p) => p.id === input.id)?.priority;
  const priority = input.priority ?? existingPriority ?? 0;
  const row: Omit<StoragePolicy, "id"> = {
    brandId: input.brandId,
    categoryId: input.categoryId,
    preferredZones: zones,
    preferredAisles: aisles?.length ? aisles : undefined,
    priority,
  };
  if (input.id) {
    const existing = s.storagePolicies.find((p) => p.id === input.id);
    if (!existing) return fail("INVALID_INPUT", "policy");
    Object.assign(existing, row);
    return ok({ id: existing.id });
  }
  const id = nextId(s, "pol");
  s.storagePolicies.push({ id, ...row });
  return ok({ id });
}

export function deleteStoragePolicy(s: AppState, _ctx: Ctx, id: ID): Result<void> {
  const before = s.storagePolicies.length;
  s.storagePolicies = s.storagePolicies.filter((p) => p.id !== id);
  if (s.storagePolicies.length === before) return fail("INVALID_INPUT", "policy");
  return ok();
}
