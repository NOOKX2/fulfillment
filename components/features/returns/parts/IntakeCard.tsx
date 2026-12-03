"use client";

import { ScanInput } from "@/components/scan/ScanInput";
import { ScanSimulator } from "@/components/scan/ScanSimulator";
import { Card, CardTitle } from "@/components/ui/Card";
import type { ReturnOrder } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";

/** Step 1: receive the returned parcel by scanning RMA / return tracking / original AWB. */
export function IntakeCard({ ret, pda }: { ret: ReturnOrder; pda: boolean }) {
  const { tr } = useT();
  const sub = pda ? "text-silver-metal" : "text-muted";
  const onScan = (raw: string) => actions.returnIntake({ raw });
  return (
    <Card dark={false}>
      <CardTitle>{tr("รับของคืนเข้าคลัง", "Receive the returned parcel")}</CardTitle>
      <p className={`mb-2 text-sm ${sub}`}>
        {tr("สแกน RMA เลขพัสดุตีกลับ หรือใบปะหน้าเดิมบนกล่อง", "Scan the RMA, return tracking number, or the original airway bill on the box.")}
      </p>
      <ScanInput pda={pda} onScan={onScan} label={tr("สแกนรับของคืน", "Scan to receive")} />
      <div className="mt-3">
        <ScanSimulator
          dark={false}
          chips={[
            { label: `RMA ${ret.rmaNo}`, value: ret.rmaNo },
            { label: `${tr("เลขพัสดุตีกลับ", "Return tracking")} ${ret.returnTrackingNo}`, value: ret.returnTrackingNo },
            { label: tr("RMA ที่ไม่มีในระบบ", "Unknown RMA"), value: "RMA-999999", wrong: true },
          ]}
          onScan={onScan}
        />
      </div>
    </Card>
  );
}
