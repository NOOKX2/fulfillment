import type { Order, OrderStatus } from "@/lib/domain/types";

const CLOSED: OrderStatus[] = ["cancelled", "handed_over", "return_in_progress", "returned"];

export type Urgency = "none" | "soon" | "overdue";

export interface ShipUrgency {
  level: Urgency;
  /** Minutes until ship-by (negative = overdue). */
  minutes: number;
}

/** Ship-by urgency for an open order. `nowIso` must come from state/effect, not render-time Date. */
export function shipUrgency(order: Order, nowIso: string): ShipUrgency {
  const minutes = Math.round((Date.parse(order.shipBy) - Date.parse(nowIso)) / 60000);
  if (CLOSED.includes(order.status)) return { level: "none", minutes };
  if (minutes < 0) return { level: "overdue", minutes };
  if (minutes <= 120) return { level: "soon", minutes };
  return { level: "none", minutes };
}

export function formatDuration(minutes: number, tr: (th: string, en: string) => string): string {
  const abs = Math.abs(minutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  if (h === 0) return tr(`${m} น.`, `${m}m`);
  if (m === 0) return tr(`${h} ชม.`, `${h}h`);
  return tr(`${h} ชม. ${m} น.`, `${h}h ${m}m`);
}

/** Orders that need an admin decision (exceptions). */
export function needsAttention(order: Order, urgency: ShipUrgency): boolean {
  return (
    order.status === "awaiting_payment" ||
    order.status === "awaiting_stock" ||
    urgency.level === "overdue"
  );
}

/** Outbound progress shown on the order detail page (not inbound QC). */
export type StepKey = "packing" | "shipping";

export const STEPS: StepKey[] = ["packing", "shipping"];

/**
 * How many outbound steps are complete (the next one is "current").
 * Pack covers everything until the parcel is ready; shipping covers label → handover.
 */
export function stepsDone(status: OrderStatus): number {
  switch (status) {
    case "cancelled":
      return 0;
    case "packed":
    case "ready_to_ship":
      return 1;
    case "handed_over":
    case "return_in_progress":
    case "returned":
      return 2;
    default:
      // awaiting_*, reserved, allocated, wave, picking, packing → still packing
      return 0;
  }
}

/**
 * Simplified status for the orders list — matches the pack/ship pipeline,
 * while keeping exception statuses (payment, stock, cancel, return) explicit.
 */
export function listFulfillmentStatus(status: OrderStatus): {
  /** Key used for StatusPill tone/icon. */
  status: string;
  /** When set, overrides the default status dictionary label. */
  label?: { th: string; en: string };
} {
  switch (status) {
    case "awaiting_payment":
    case "awaiting_stock":
    case "cancelled":
    case "return_in_progress":
    case "returned":
    case "handed_over":
      return { status };
    case "packed":
    case "ready_to_ship":
      return { status: "ready_to_ship", label: { th: "จัดส่ง", en: "Shipping" } };
    default:
      // paid_reserved, allocated, in_wave, picking, picked, packing
      return { status: "packing", label: { th: "กำลังแพ็ก", en: "Packing" } };
  }
}

/** Primary next action the admin can take for this status, if any. */
export type NextAction = "markPaid" | "retry" | "allocate" | null;
export function nextAction(status: OrderStatus): NextAction {
  if (status === "awaiting_payment") return "markPaid";
  if (status === "awaiting_stock") return "retry";
  if (status === "paid_reserved") return "allocate";
  return null;
}

export const NOT_CANCELLABLE: OrderStatus[] = [
  "cancelled",
  "packed",
  "ready_to_ship",
  "handed_over",
  "return_in_progress",
  "returned",
];
