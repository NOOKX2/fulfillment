import type { Grade, ReturnLine, ReturnOrder } from "@/lib/domain/types";

export const GRADES: Grade[] = ["A_good", "B_box_damaged", "C_unusable"];

export const GRADE_HELP: Record<Grade, { th: string; en: string }> = {
  A_good: { th: "สินค้าและกล่องสมบูรณ์ → คืนเข้าสต็อกพร้อมขาย", en: "Item and box intact → back to sellable stock" },
  B_box_damaged: { th: "กล่องพัง สินค้าดี → แพ็กใหม่ก่อน แล้วคืนสต็อก", en: "Box damaged, item fine → repack, then restock" },
  C_unusable: { th: "เสียหายใช้ไม่ได้ → ทำลาย หรือเคลมซัพพลายเออร์", en: "Unusable → destroy or claim from the supplier" },
};

/** Lines still waiting to be counted in. */
export const countableLines = (ret: ReturnOrder): ReturnLine[] =>
  ret.lines.filter((l) => !l.grade && l.receivedQty < l.expectedQty);

/** The graded line that is ready to be scanned back into a bin (if any). */
export const restockableLine = (ret: ReturnOrder): ReturnLine | undefined =>
  ret.lines.find(
    (l) =>
      l.grade &&
      !l.resolved &&
      (l.disposition === "restock" || (l.disposition === "repack_restock" && l.repacked)),
  );

/** Current step in the flow stepper (1 intake … 5 completed). */
export function returnStep(ret: ReturnOrder): number {
  if (ret.status === "completed") return 5;
  if (ret.status === "expected") return 1;
  if (ret.status === "restock_pending" || ret.status === "repack_pending") return 4;
  return ret.lines.some((l) => l.grade) ? 3 : 2;
}

export function canCloseReturn(ret: ReturnOrder): boolean {
  const received = ret.lines.filter((l) => l.receivedQty > 0);
  return ret.status !== "completed" && received.length > 0 && received.every((l) => l.resolved);
}
