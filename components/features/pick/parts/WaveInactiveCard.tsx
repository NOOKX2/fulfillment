"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { Wave } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";

const linkCls =
  "inline-flex min-h-11 items-center rounded-control bg-gold px-4 text-sm font-semibold text-ink";

/** Shown when the wave is not in a pickable state (not released yet, or all stops done). */
export function WaveInactiveCard({
  wave,
  pda,
  packListHref,
}: {
  wave: Wave;
  pda: boolean;
  packListHref: string;
}) {
  const { tr } = useT();
  const dark = false; // PDA uses the light theme (see .pda-light)
  const muted = dark ? "text-silver-metal" : "text-muted";
  const state = wave.status;
  const finished = state === "picked" || state === "closed";

  if (!finished) {
    return (
      <Card dark={dark}>
        <p>{tr("รอบหยิบนี้ยังไม่ถูกปล่อย", "This wave has not been released")}</p>
      </Card>
    );
  }

  return (
    <Card dark={dark}>
      <div role="status" className="space-y-3">
        <div className="text-lg font-semibold">✓ {tr("หยิบครบทุกจุดแล้ว", "All stops picked")}</div>
        <p className={`text-sm ${muted}`}>
          {pda
            ? tr(
                "ออเดอร์ที่ยืนยันแล้วออกใบปะหน้าอัตโนมัติ — ไปวางเลนขนส่งได้",
                "Confirmed orders are labelled automatically — stage them on the shipping lane.",
              )
            : tr(
                "นำตะกร้าไปที่โต๊ะแพ็กเพื่อตรวจและแพ็ก",
                "Take the totes to the pack bench to verify and pack.",
              )}
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href={packListHref} className={linkCls}>
            {pda ? tr("ไปขนส่ง", "Go to shipping") : tr("ไปโต๊ะแพ็ก", "Go to pack bench")}
          </Link>
          {!pda && state === "picked" ? (
            <Button variant="secondary" onClick={() => actions.closeWave(wave.id)}>
              {tr("ปิดรอบหยิบ", "Close wave")}
            </Button>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
