import { skuLabel } from "@/lib/domain/format";
import type { AppState, ID } from "@/lib/domain/types";

/** Per-order lines to pick for a wave (qty summed by SKU). */
export function waveOrderPickLists(
  data: AppState,
  orderIds: ID[],
  lang: "th" | "en" = "th",
) {
  return orderIds
    .map((orderId) => {
      const order = data.orders.find((o) => o.id === orderId);
      if (!order) return null;
      const bySku = new Map<ID, number>();
      for (const a of data.allocations) {
        if (a.orderId !== orderId || a.status === "cancelled") continue;
        bySku.set(a.skuId, (bySku.get(a.skuId) ?? 0) + a.qty);
      }
      // Fall back to order lines before release (no allocations linked to pick yet).
      if (bySku.size === 0) {
        for (const l of order.lines) bySku.set(l.skuId, (bySku.get(l.skuId) ?? 0) + l.qty);
      }
      const lines = [...bySku.entries()]
        .map(([skuId, qty]) => ({
          skuId,
          qty,
          label: skuLabel(data.skus.find((k) => k.id === skuId), lang),
        }))
        .sort((a, b) => a.label.localeCompare(b.label, lang));
      return { order, lines, totalQty: lines.reduce((n, l) => n + l.qty, 0) };
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
}
