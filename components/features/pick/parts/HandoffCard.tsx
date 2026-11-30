"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useT } from "@/lib/i18n/useT";
import type { Handoff } from "../usePickFlow";

export function HandoffCard({
  handoff,
  dark,
  pda = false,
  onNext,
}: {
  handoff: Handoff;
  dark: boolean;
  pda?: boolean;
  onNext: () => void;
}) {
  const { tr } = useT();

  if (pda) {
    return (
      <Card dark={dark} className="border-2 !border-gold">
        <div role="status" className="space-y-2">
          <div className="text-lg font-semibold text-gold">
            ✓ {tr("เลือกเรียบร้อยแล้ว", "Selection complete")}
          </div>
          <p className="font-mono text-base font-semibold text-white">{handoff.channelOrderNo}</p>
          {handoff.trackingNo ? (
            <p className={`text-sm ${dark ? "text-silver-metal" : "text-muted"}`}>
              {tr("ใบปะหน้า", "Label")}:{" "}
              <span className="font-mono font-semibold text-gold">{handoff.trackingNo}</span>
            </p>
          ) : null}
          <p className={`text-sm ${dark ? "text-silver-metal" : "text-muted"}`}>
            {handoff.waveDone
              ? tr("หยิบครบรอบนี้แล้ว — ไปวางเลนขนส่งได้เมื่อพร้อม", "Wave done — stage to shipping when ready.")
              : tr("เลือกออเดอร์ถัดไปต่อได้ หรือไปขนส่งทีหลัง", "Continue with the next order, or ship later.")}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {!handoff.waveDone ? (
              <Button onClick={onNext}>{tr("หยิบออเดอร์ถัดไป", "Next order")}</Button>
            ) : null}
            {handoff.carrier ? (
              <Link
                href={`/pda/shipping/${handoff.carrier}`}
                className={`inline-flex min-h-11 items-center rounded-control px-4 text-sm font-semibold ${
                  handoff.waveDone
                    ? "bg-gold text-ink"
                    : "border border-white text-white hover:bg-white/10"
                }`}
              >
                {tr("ไปขนส่ง", "Go to shipping")}
              </Link>
            ) : null}
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card dark={dark} className="border-2 !border-gold">
      <div role="status" className="space-y-2">
        <div className="text-lg font-semibold">
          ✓ {tr("ยืนยันหยิบแล้ว", "Pick confirmed")}{" "}
          <span className="font-mono text-gold">{handoff.channelOrderNo}</span>
        </div>
        <p className={`text-sm ${dark ? "text-silver-metal" : "text-muted"}`}>
          {tr("นำตะกร้า", "Take tote")}{" "}
          <span className="font-mono font-semibold text-gold">{handoff.toteId}</span>{" "}
          {tr("ไปโต๊ะแพ็กเพื่อตรวจและแพ็ก", "to the pack bench to verify and pack")}
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link
            href="/console/pack/bench"
            className="inline-flex min-h-11 items-center rounded-control bg-gold px-4 text-sm font-semibold text-ink"
          >
            {tr("ไปโต๊ะแพ็ก", "Go to pack bench")}
          </Link>
          {!handoff.waveDone ? (
            <Button variant="secondary" onDark={dark} onClick={onNext}>
              {tr("หยิบออเดอร์ถัดไป", "Next order")}
            </Button>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
