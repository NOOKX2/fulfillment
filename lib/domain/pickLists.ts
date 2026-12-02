import { skuLabel } from "@/lib/domain/format";
import type { AppState, ID } from "@/lib/domain/types";

export type OrderPickLine = {
  skuId: ID;
  qty: number;
  label: string;
  /** Stock location bin — set once the order is allocated. */
  binId?: ID;
  /** Human-facing path (e.g. A-01-02-03-01). */
  binPath?: string;
  /** Route order for walking the warehouse. */
  pickSeq: number;
};

/** Per-order lines to pick for a wave (qty summed by SKU + bin). */
export function waveOrderPickLists(
  data: AppState,
  orderIds: ID[],
  lang: "th" | "en" = "th",
) {
  return orderIds
    .map((orderId) => {
      const order = data.orders.find((o) => o.id === orderId);
      if (!order) return null;

      const byKey = new Map<string, Omit<OrderPickLine, "label">>();
      for (const a of data.allocations) {
        if (a.orderId !== orderId || a.status === "cancelled") continue;
        const bin = data.bins.find((b) => b.id === a.binId);
        const key = `${a.skuId}|${a.binId}`;
        const existing = byKey.get(key);
        if (existing) {
          existing.qty += a.qty;
        } else {
          byKey.set(key, {
            skuId: a.skuId,
            qty: a.qty,
            binId: a.binId,
            binPath: bin?.path,
            pickSeq: bin?.pickSeq ?? Number.MAX_SAFE_INTEGER,
          });
        }
      }

      // Fall back to order lines before release (no allocations linked to pick yet).
      if (byKey.size === 0) {
        for (const l of order.lines) {
          const key = `${l.skuId}|`;
          const existing = byKey.get(key);
          if (existing) existing.qty += l.qty;
          else {
            byKey.set(key, {
              skuId: l.skuId,
              qty: l.qty,
              pickSeq: Number.MAX_SAFE_INTEGER,
            });
          }
        }
      }

      const lines: OrderPickLine[] = [...byKey.values()]
        .map((row) => ({
          ...row,
          label: skuLabel(data.skus.find((k) => k.id === row.skuId), lang),
        }))
        .sort((a, b) => {
          if (a.pickSeq !== b.pickSeq) return a.pickSeq - b.pickSeq;
          return a.label.localeCompare(b.label, lang);
        });

      return { order, lines, totalQty: lines.reduce((n, l) => n + l.qty, 0) };
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
}
