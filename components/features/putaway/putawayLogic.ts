import { binCapacityFor } from "@/lib/domain/core";
import { skuLabel } from "@/lib/domain/format";
import type { AppState, Asn, L10n, PutawayTask } from "@/lib/domain/types";

export type TabState = "open" | "done";

export const isOpen = (t: PutawayTask) => t.status === "suggested" || t.status === "in_progress";

export const binPath = (data: AppState, id?: string) =>
  data.bins.find((b) => b.id === id)?.path ?? "-";

export const targetBin = (data: AppState, t: PutawayTask) =>
  data.bins.find((b) => b.id === (t.status === "completed" ? t.chosenBinId : t.suggestions[0]?.binId));

/** Putaway tasks created from an ASN's receipts, with how many are completed. */
export function asnProgress(data: AppState, a: Asn) {
  const receipts = data.receipts.filter((r) => r.asnId === a.id);
  const tasks = data.putaway.filter(
    (t) =>
      t.status !== "cancelled" &&
      receipts.some((r) => r.skuId === t.skuId && r.lotNo === t.lotNo),
  );
  const done = tasks.filter((t) => t.status === "completed").length;
  return { total: tasks.length, done };
}

/** Does the top suggested bin have room for the task quantity? */
export function suggestedFit(data: AppState, t: PutawayTask) {
  const sku = data.skus.find((k) => k.id === t.skuId);
  const bin = targetBin(data, t);
  if (!sku || !bin || t.status === "completed") return null;
  const free = binCapacityFor(data, bin, sku);
  return { free, fits: free >= t.qty };
}

export function filterAsnRows(
  data: AppState,
  tab: TabState,
  query: string,
  l: (x: L10n) => string,
) {
  const needle = query.trim().toLowerCase();
  return data.asns
    .filter((a) => a.qcApproved)
    .filter((a) => (tab === "open" ? !a.putawayApproved : !!a.putawayApproved))
    .filter((a) => {
      if (!needle) return true;
      const po = data.pos.find((p) => p.id === a.poId);
      const sup = data.suppliers.find((s) => s.id === a.supplierId);
      return [a.asnNo, po?.poNo ?? "", sup ? l(sup.name) : ""].join(" ").toLowerCase().includes(needle);
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function filterTaskRows(
  data: AppState,
  f: { tab: TabState; status: string; zone: string; query: string; lang: "th" | "en" },
) {
  const needle = f.query.trim().toLowerCase();
  return data.putaway
    .filter((t) => (f.tab === "open" ? isOpen(t) : !isOpen(t)))
    .filter((t) => f.status === "all" || t.status === f.status)
    .filter((t) => f.zone === "all" || targetBin(data, t)?.zone === f.zone)
    .filter((t) => {
      if (!needle) return true;
      const sku = data.skus.find((k) => k.id === t.skuId);
      return [
        t.id,
        t.lotNo,
        sku?.code ?? "",
        skuLabel(sku, f.lang),
        binPath(data, t.fromBinId),
        targetBin(data, t)?.path ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function taskZones(data: AppState) {
  return [
    ...new Set(data.putaway.map((t) => targetBin(data, t)?.zone).filter((z): z is string => !!z)),
  ].sort();
}
