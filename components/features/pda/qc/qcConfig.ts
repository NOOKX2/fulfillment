import type { Asn, QcCheckKey, ReceiptLine } from "@/lib/domain/types";

export const CHECKS: { key: QcCheckKey; th: string; en: string }[] = [
  { key: "packaging", th: "บรรจุภัณฑ์สมบูรณ์", en: "Packaging intact" },
  { key: "label", th: "ฉลาก/บาร์โค้ดตรงตาม PO", en: "Label / barcode matches PO" },
  { key: "quantity", th: "รายการตรงตามใบ PO", en: "Lines match the PO" },
  { key: "damage", th: "ไม่มีรอยชำรุด", en: "No visible damage" },
  { key: "expiry", th: "วันหมดอายุเพียงพอ", en: "Enough shelf life" },
];

export const REASONS = [
  { code: "damaged", th: "ชำรุด/เสียหาย", en: "Damaged" },
  { code: "label_wrong", th: "ฉลากผิด / ไม่ตรง PO", en: "Wrong label / not on PO" },
  { code: "short_shelf_life", th: "อายุสินค้าสั้น", en: "Short shelf life" },
  { code: "suspect_fake", th: "สงสัยของไม่แท้", en: "Suspected counterfeit" },
  { code: "other", th: "อื่น ๆ", en: "Other" },
];

export const allChecksPassing = (): Record<QcCheckKey, boolean> => ({
  packaging: true,
  label: true,
  quantity: true,
  damage: true,
  expiry: true,
});

export function asnPending(a: Asn, receipts: ReceiptLine[]) {
  return receipts.filter((r) => r.asnId === a.id && r.qty - r.qcDone > 0);
}

export function asnFinished(a: Asn, receipts: ReceiptLine[]) {
  return receipts.filter((r) => r.asnId === a.id && r.qty > 0 && r.qcDone >= r.qty);
}
