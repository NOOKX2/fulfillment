import { ERROR_MESSAGES, type ErrorCode } from "./errors";
import type { AppState, Asn, Lang, MismatchReason, Sku } from "./types";

export function skuVariant(k: Sku, lang: Lang): string {
  return [k.color?.[lang], k.size].filter(Boolean).join(" / ");
}

export function skuLabel(k: Sku | undefined, lang: Lang): string {
  if (!k) return "?";
  const v = skuVariant(k, lang);
  return v ? `${k.name[lang]} (${v})` : k.name[lang];
}

/** Sachets/bottles packed inside one sellable unit, parsed from the SKU name. */
export function unitsPerPack(sku: Sku | undefined): number | undefined {
  if (!sku) return undefined;
  const th = sku.name.th.match(/(\d+)\s*(ซอง|ขวด)/);
  if (th) return Number(th[1]);
  const en = sku.name.en.match(/(\d+)\s*(sachets?|bottles?|pack)/i);
  if (en) return Number(en[1]);
  return undefined;
}

/** PO/ASN qty is packs; append total sachets/bottles when the pack size is known. */
export function poQtyLabel(sku: Sku | undefined, packQty: number, lang: Lang): string {
  const per = unitsPerPack(sku);
  const packWord = lang === "th" ? "แพ็ค" : "packs";
  if (!per) return `${packQty} ${packWord}`;
  const unit = lang === "th"
    ? (sku!.name.th.includes("ซอง") ? "ซอง" : "ขวด")
    : (sku!.name.en.toLowerCase().includes("sachet") ? "sachets" : "bottles");
  return `${packQty} ${packWord} (${packQty * per} ${unit})`;
}

/** Product-set title for an ASN: shared category, else brand, else supplier / ASN no. */
export function asnSetLabel(data: AppState, asn: Asn, lang: Lang): string {
  const skus = asn.lines
    .map((ln) => data.skus.find((k) => k.id === ln.skuId))
    .filter((k): k is Sku => !!k);
  const catIds = [...new Set(skus.map((k) => k.categoryId).filter(Boolean))];
  if (catIds.length === 1) {
    const cat = data.categories.find((c) => c.id === catIds[0]);
    if (cat) return cat.name[lang];
  }
  const brandIds = [...new Set(skus.map((k) => k.brandId).filter(Boolean))];
  if (brandIds.length === 1) {
    const brand = data.brands.find((b) => b.id === brandIds[0]);
    if (brand) return brand.name[lang];
  }
  const supplier = data.suppliers.find((s) => s.id === asn.supplierId);
  return supplier?.name[lang] ?? asn.asnNo;
}

export const MISMATCH_LABELS: Record<MismatchReason, { th: string; en: string }> = {
  unknown_barcode: { th: "ไม่รู้จักบาร์โค้ด", en: "Unknown barcode" },
  wrong_model: { th: "ผิดรุ่น", en: "Wrong model" },
  wrong_color: { th: "ผิดสี", en: "Wrong color" },
  wrong_size: { th: "ผิดไซส์", en: "Wrong size" },
  wrong_sku: { th: "ผิดสินค้า", en: "Wrong item" },
  over_qty: { th: "สแกนเกินจำนวน", en: "Scanned more than ordered" },
  not_in_order: { th: "ไม่อยู่ในออเดอร์นี้", en: "Not in this order" },
};

export interface MismatchDetail {
  reason: MismatchReason;
  expectedSkuId?: string;
  scannedSkuId?: string;
}

export function mismatchText(s: AppState, d: MismatchDetail, lang: Lang): string {
  const label = MISMATCH_LABELS[d.reason][lang];
  const exp = s.skus.find((k) => k.id === d.expectedSkuId);
  const got = s.skus.find((k) => k.id === d.scannedSkuId);
  if (exp && got) {
    return lang === "th"
      ? `${label} (คาดว่า ${skuVariant(exp, lang) || exp.name.th} สแกนได้ ${skuVariant(got, lang) || got.name.th})`
      : `${label} (expected ${skuVariant(exp, lang) || exp.name.en}, scanned ${skuVariant(got, lang) || got.name.en})`;
  }
  return label;
}

export function errorText(
  s: AppState,
  code: ErrorCode,
  detail: string | undefined,
  lang: Lang,
): string {
  if (code === "PACK_MISMATCH" && detail) {
    try {
      return mismatchText(s, JSON.parse(detail) as MismatchDetail, lang);
    } catch {
      /* fall through */
    }
  }
  const base = ERROR_MESSAGES[code][lang];
  if (detail && !detail.startsWith("{") && detail.length < 80) return `${base} (${detail})`;
  return base;
}
