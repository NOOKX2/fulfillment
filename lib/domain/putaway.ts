import { resolveBin, resolveSku } from "../scan/validate";
import {
  addStock,
  binById,
  binCapacityFor,
  fail,
  findRow,
  isPickableBin,
  nextId,
  ok,
  pushLedger,
  skuById,
  takeFromRow,
  type Ctx,
  type Result,
} from "./core";
import { assertTransition, putawayMachine } from "./machines";
import { retryAwaiting } from "./reservation";
import type {
  AppState,
  Bin,
  ID,
  PutawayReason,
  PutawaySuggestion,
  PutawayTask,
  Sku,
  StoragePolicy,
} from "./types";

/** Match brand+category > brand > category, then higher priority. */
export function resolveStoragePolicy(s: AppState, sku: Sku): StoragePolicy | undefined {
  const matches = s.storagePolicies.filter((p) => {
    if (!p.brandId && !p.categoryId) return false;
    if (p.brandId && p.brandId !== sku.brandId) return false;
    if (p.categoryId && p.categoryId !== sku.categoryId) return false;
    return true;
  });
  if (matches.length === 0) return undefined;
  const specificity = (p: StoragePolicy) => (p.brandId ? 2 : 0) + (p.categoryId ? 1 : 0);
  matches.sort((a, b) => specificity(b) - specificity(a) || b.priority - a.priority);
  return matches[0];
}

/**
 * Directed putaway scoring.
 *  - storage policy preferred zone/aisle (high boost)
 *  - velocity A: golden shelf +50, normal +20, bound pick face +40
 *  - velocity B: normal shelf +25
 *  - velocity C: high/floor +30, golden -20
 *  - same SKU already in bin +25
 *  - velocity A: nearer pickSeq up to +15
 */
export function suggestBins(
  s: AppState,
  sku: Sku,
  qty: number,
  exclude: ID[] = [],
  limit = 3,
): PutawaySuggestion[] {
  // Prefer bins that fit the whole qty; fall back to any bin that fits at least 1.
  const usable = (min: number) =>
    s.bins.filter((b) => isPickableBin(b) && !exclude.includes(b.id) && binCapacityFor(s, b, sku) >= min);
  const candidates = usable(qty).length > 0 ? usable(qty) : usable(1);
  const seqs = s.bins.filter((b) => isPickableBin(b)).map((b) => b.pickSeq);
  const minSeq = Math.min(...seqs);
  const maxSeq = Math.max(...seqs);
  const preferZone = sku.location?.trim() || undefined;
  const policy = preferZone ? undefined : resolveStoragePolicy(s, sku);
  const preferAisles = policy?.preferredAisles?.length ? policy.preferredAisles : undefined;
  const hasLocationRule = !!(preferZone || policy);

  const scored = candidates.map((b) => {
    let score = 0;
    const reasons: PutawayReason[] = ["fits_dims", "fits_weight"];
    const cap = binCapacityFor(s, b, sku);
    if (cap >= qty) score += 5;
    if (preferZone) {
      if (b.zone === preferZone) {
        score += 100;
        reasons.push("policy_zone");
      }
    } else if (policy && policy.preferredZones.includes(b.zone)) {
      const aisleOk = !preferAisles || preferAisles.includes(b.aisle);
      if (aisleOk) {
        score += preferAisles ? 120 : 100;
        reasons.push("policy_zone");
        if (preferAisles) reasons.push("policy_aisle");
      } else {
        score += 40;
        reasons.push("policy_zone");
      }
    }
    if (sku.velocity === "A") {
      if (b.ergonomics === "golden") {
        score += 50;
        reasons.push("velocity_golden");
      } else if (b.ergonomics === "normal") score += 20;
      const frac = maxSeq === minSeq ? 0 : (b.pickSeq - minSeq) / (maxSeq - minSeq);
      score += Math.round(15 * (1 - frac));
      reasons.push("nearest_pickseq");
    } else if (sku.velocity === "B") {
      if (b.ergonomics === "normal") score += 25;
      else if (b.ergonomics === "golden") score += 10;
    } else {
      if (b.ergonomics === "high" || b.ergonomics === "floor") {
        score += 30;
        reasons.push("slow_mover_high");
      } else if (b.ergonomics === "golden") score -= 20;
    }
    if (s.stock.some((r) => r.binId === b.id && r.skuId === sku.id && r.qty > 0)) {
      score += 25;
      reasons.push("same_sku_consolidate");
    }
    if (s.bindings.some((x) => x.binId === b.id && x.skuId === sku.id)) {
      score += 40;
      reasons.push("bound_pickface");
    }
    return { binId: b.id, score, reasons, pickSeq: b.pickSeq };
  });
  scored.sort((a, b) => b.score - a.score || a.pickSeq - b.pickSeq);
  const top = scored.slice(0, limit);
  const hitPolicy = top.some((x) => x.reasons.includes("policy_zone"));
  if (hasLocationRule && !hitPolicy) {
    for (const x of top) x.reasons.push("policy_fallback");
  }
  return top.map(({ binId, score, reasons }) => ({ binId, score, reasons }));
}

/** Create putaway task(s) for sellable stock sitting outside a storage bin. Splits by capacity. */
export function createPutawayTasks(
  s: AppState,
  ctx: Ctx,
  input: {
    skuId: ID;
    lotNo: string;
    expiryDate?: string;
    receivedAt: string;
    qty: number;
    fromBinId: ID;
    note?: string;
  },
): PutawayTask[] {
  const sku = skuById(s, input.skuId);
  if (!sku) return [];
  const created: PutawayTask[] = [];
  let remaining = input.qty;
  const used: ID[] = [];
  let guard = 0;
  while (remaining > 0 && guard++ < 20) {
    const suggestions = suggestBins(s, sku, remaining, used);
    const top = suggestions[0];
    const cap = top ? binCapacityFor(s, binById(s, top.binId)!, sku) : 0;
    const take = top && cap > 0 && cap < remaining ? cap : remaining;
    const task: PutawayTask = {
      id: nextId(s, "put"),
      skuId: input.skuId,
      lotNo: input.lotNo,
      expiryDate: input.expiryDate,
      receivedAt: input.receivedAt,
      qty: take,
      fromBinId: input.fromBinId,
      suggestions,
      status: "suggested",
      createdAt: ctx.now,
      note: input.note,
    };
    s.putaway.push(task);
    created.push(task);
    remaining -= take;
    if (top) used.push(top.binId);
    if (!top) break;
  }
  if (remaining > 0 && created.length) created[created.length - 1].qty += remaining;
  return created;
}

export function resuggest(s: AppState, taskId: ID): Result<void> {
  const task = s.putaway.find((t) => t.id === taskId);
  if (!task) return fail("TASK_NOT_FOUND");
  if (task.status === "completed" || task.status === "cancelled") return fail("TASK_DONE");
  const sku = skuById(s, task.skuId);
  if (!sku) return fail("SKU_NOT_FOUND");
  task.suggestions = suggestBins(s, sku, task.qty);
  return ok();
}

/** Optional item confirm (kept for callers that still verify SKU). Putaway itself only needs a bin. */
export function putawayScanItem(
  s: AppState,
  _ctx: Ctx,
  input: { taskId: ID; raw: string },
): Result<void> {
  const task = s.putaway.find((t) => t.id === input.taskId);
  if (!task) return fail("TASK_NOT_FOUND");
  if (task.status === "completed" || task.status === "cancelled") return fail("TASK_DONE");
  const bin = resolveBin(s, input.raw);
  if (bin.ok) return fail("SCAN_ORDER");
  const sku = resolveSku(s, input.raw);
  if (!sku.ok) return fail(sku.code, sku.detail);
  if (sku.entity.id !== task.skuId) return fail("WRONG_ITEM");
  if (task.status === "suggested") {
    assertTransition("putaway", putawayMachine, task.status, "in_progress");
    task.status = "in_progress";
  }
  task.scannedItemOk = true;
  return ok();
}

/** Confirm destination bin. Completes the task and writes the real location (no prior item scan). */
export function putawayScanBin(
  s: AppState,
  ctx: Ctx,
  input: { taskId: ID; raw: string; overrideReason?: string },
): Result<{ binId: ID }> {
  const task = s.putaway.find((t) => t.id === input.taskId);
  if (!task) return fail("TASK_NOT_FOUND");
  if (task.status === "completed" || task.status === "cancelled") return fail("TASK_DONE");
  const sku = skuById(s, task.skuId);
  if (!sku) return fail("SKU_NOT_FOUND");

  const r = resolveBin(s, input.raw);
  if (!r.ok) return fail(r.code, r.detail);
  const bin: Bin = r.entity;
  if (!isPickableBin(bin)) return fail("BIN_NOT_ALLOWED");

  const suggested = task.suggestions.some((x) => x.binId === bin.id);
  const reason = input.overrideReason?.trim();
  if (!suggested && !reason) return fail("NOT_SUGGESTED_BIN", bin.id);
  if (binCapacityFor(s, bin, sku) < task.qty) return fail("BIN_FULL", bin.id);

  const src = findRow(s, {
    skuId: task.skuId,
    lotNo: task.lotNo,
    binId: task.fromBinId,
    status: "sellable",
  });
  if (!src || src.qty < task.qty) return fail("ROW_NOT_FOUND");
  takeFromRow(s, src, task.qty);
  addStock(s, {
    skuId: task.skuId,
    lotNo: task.lotNo,
    expiryDate: task.expiryDate,
    receivedAt: task.receivedAt,
    binId: bin.id,
    status: "sellable",
    qty: task.qty,
  });
  pushLedger(s, ctx, {
    type: "putaway",
    skuId: task.skuId,
    lotNo: task.lotNo,
    fromBinId: task.fromBinId,
    toBinId: bin.id,
    qty: task.qty,
    refType: "putaway",
    refId: task.id,
    note: suggested ? undefined : reason,
  });
  assertTransition("putaway", putawayMachine, task.status, "completed");
  task.status = "completed";
  task.scannedBinOk = true;
  task.chosenBinId = bin.id;
  task.overrideReason = suggested ? undefined : reason;
  task.completedAt = ctx.now;

  // No admin sign-off: close inbound automatically when every putaway task of the ASN is done.
  for (const a of s.asns) {
    if (!a.qcApproved || a.putawayApproved) continue;
    const lots = s.receipts.filter((r) => r.asnId === a.id);
    if (!lots.some((r) => r.skuId === task.skuId && r.lotNo === task.lotNo)) continue;
    const tasks = s.putaway.filter(
      (t) =>
        t.status !== "cancelled" &&
        lots.some((r) => r.skuId === t.skuId && r.lotNo === t.lotNo),
    );
    if (tasks.length > 0 && tasks.every((t) => t.status === "completed")) {
      a.putawayApproved = true;
    }
  }
  retryAwaiting(s, ctx);
  return ok({ binId: bin.id });
}

export function cancelPutaway(s: AppState, taskId: ID): Result<void> {
  const task = s.putaway.find((t) => t.id === taskId);
  if (!task) return fail("TASK_NOT_FOUND");
  if (task.status === "completed" || task.status === "cancelled") return fail("TASK_DONE");
  assertTransition("putaway", putawayMachine, task.status, "cancelled");
  task.status = "cancelled";
  return ok();
}

/** Bin binding (fixed pick face for a SKU). */
export function bindBin(s: AppState, ctx: Ctx, input: { binId: ID; skuId: ID }): Result<void> {
  const bin = binById(s, input.binId);
  if (!bin) return fail("BIN_NOT_FOUND");
  if (!skuById(s, input.skuId)) return fail("SKU_NOT_FOUND");
  s.bindings = s.bindings.filter((b) => b.binId !== input.binId);
  s.bindings.push({ binId: input.binId, skuId: input.skuId, boundAt: ctx.now });
  return ok();
}

export function unbindBin(s: AppState, binId: ID): Result<void> {
  s.bindings = s.bindings.filter((b) => b.binId !== binId);
  return ok();
}
