"use client";

import { useState } from "react";
import { ScanInput } from "@/components/scan/ScanInput";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/form";
import type { PickTask } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";

export function ScanPanel({
  task,
  pda,
  dark,
  onScan,
}: {
  task: PickTask;
  pda: boolean;
  dark: boolean;
  onScan: (raw: string) => void;
}) {
  const { tr } = useT();
  const [shortOpen, setShortOpen] = useState(false);
  const [reason, setReason] = useState("");

  return (
    <Card dark={dark}>
      <ScanInput
        pda={pda}
        onScan={onScan}
        label={task.binScanned ? tr("สแกนสินค้า", "Scan item") : tr("สแกนป้ายช่อง", "Scan bin label")}
      />
      <div className="mt-3">
        {shortOpen ? (
          <div className="space-y-2 rounded-lg border-2 border-dashed border-gold p-3">
            <Field label={tr("เหตุผลที่ของขาด", "Why is it short?")}>
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="text-ink"
              />
            </Field>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="danger"
                disabled={!reason.trim()}
                onClick={() => {
                  const res = actions.shortPick({ taskId: task.id, reason });
                  if (res.ok) {
                    setShortOpen(false);
                    setReason("");
                  }
                }}
              >
                {tr("ยืนยันของขาด", "Confirm short")}
              </Button>
              <Button size="sm" variant="secondary" onDark={dark} onClick={() => setShortOpen(false)}>
                {tr("ยกเลิก", "Cancel")}
              </Button>
            </div>
          </div>
        ) : (
          <Button size="sm" variant="secondary" onDark={dark} onClick={() => setShortOpen(true)}>
            ⚠ {tr("ของไม่พอที่ช่องนี้", "Not enough at this bin")}
          </Button>
        )}
      </div>
    </Card>
  );
}
