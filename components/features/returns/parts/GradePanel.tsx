"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/form";
import type { ReturnLine } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { GRADE_HELP, GRADES } from "../returnFlowLogic";

type GradeC = { disp: "destroy" | "rtv_claim"; reason: string };

/** Grade A/B/C buttons; grade C asks for a disposition (destroy / RTV claim) first. */
export function GradePanel({
  returnId,
  line,
  dark,
}: {
  returnId: string;
  line: ReturnLine;
  dark: boolean;
}) {
  const { tr, lang, st } = useT();
  const [gc, setGc] = useState<GradeC | null>(null);
  const sub = dark ? "text-silver-metal" : "text-muted";
  const rule = dark ? "border-silver-metal/50" : "border-silver-metal";

  return (
    <div className="mt-3 space-y-2">
      <div className="text-sm font-semibold">{tr("ประเมินสภาพสินค้า", "Grade the condition")}</div>
      <div className="grid gap-2 sm:grid-cols-3">
        {GRADES.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => {
              if (g === "C_unusable") setGc({ disp: "destroy", reason: "" });
              else {
                setGc(null);
                actions.grade({ returnId, lineId: line.id, grade: g });
              }
            }}
            className={`min-h-14 rounded-lg border-2 p-2 text-left text-sm hover:border-gold ${
              gc && g === "C_unusable" ? "border-gold" : rule
            }`}
          >
            <b className="block">{st(g)}</b>
            <span className={`text-xs ${sub}`}>{GRADE_HELP[g][lang]}</span>
          </button>
        ))}
      </div>
      {line.receivedQty < line.expectedQty ? (
        <p className={`text-xs ${sub}`}>
          {tr("ยังรับไม่ครบ – ประเมินตอนนี้จะนับเฉพาะที่รับแล้ว", "Not fully counted - grading now covers only what was received.")}
        </p>
      ) : null}
      {gc ? (
        <div className={`space-y-2 rounded-lg border-2 border-dashed p-3 ${rule}`}>
          <div className="flex flex-wrap gap-4 text-sm">
            {(["destroy", "rtv_claim"] as const).map((d) => (
              <label key={d} className="flex min-h-11 cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name={`disp-${line.id}`}
                  className="size-5 accent-gold"
                  checked={gc.disp === d}
                  onChange={() => setGc({ ...gc, disp: d })}
                />
                {d === "destroy" ? tr("ทำลาย", "Destroy") : tr("เคลมซัพพลายเออร์ (RTV)", "RTV claim")}
              </label>
            ))}
          </div>
          <div className={dark ? "text-ink" : ""}>
            <Field label={gc.disp === "rtv_claim" ? tr("เหตุผลเคลม (จำเป็น)", "Claim reason (required)") : tr("หมายเหตุ", "Note")}>
              <Input value={gc.reason} onChange={(e) => setGc({ ...gc, reason: e.target.value })} />
            </Field>
          </div>
          <Button
            size="sm"
            disabled={gc.disp === "rtv_claim" && !gc.reason.trim()}
            onClick={() => {
              const res = actions.grade({
                returnId,
                lineId: line.id,
                grade: "C_unusable",
                disposition: gc.disp,
                reason: gc.reason,
              });
              if (res.ok) setGc(null);
            }}
          >
            {tr("ยืนยันผลประเมิน", "Confirm grade")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
