"use client";

import { BarcodeSvg } from "@/components/scan/BarcodeSvg";
import { StatusPill } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { FlowSteps } from "@/components/ui/FlowSteps";
import type { Order, ReturnOrder } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { returnStep } from "../returnFlowLogic";

export function ReturnHeader({ ret, order, dark }: { ret: ReturnOrder; order: Order; dark: boolean }) {
  const { tr, st } = useT();
  const sub = dark ? "text-silver-metal" : "text-muted";
  return (
    <Card dark={dark}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="font-mono text-xl font-bold">{ret.rmaNo}</div>
          <div className={`text-sm ${sub}`}>
            {order.channelOrderNo} · {order.buyerName} · {st(order.channel)}
          </div>
          <div className={`mt-1 text-sm ${sub}`}>{ret.reason}</div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <StatusPill status={ret.status} />
          <div className="rounded bg-white p-1 text-ink">
            <BarcodeSvg value={ret.rmaNo} height={32} moduleWidth={1.2} />
          </div>
        </div>
      </div>
      <div className="mt-3">
        <FlowSteps
          steps={[
            { label: tr("รับเข้า", "Intake") },
            { label: tr("นับสินค้า", "Count") },
            { label: tr("ประเมินสภาพ", "Grade") },
            { label: tr("คืนสต็อก/จัดการ", "Restock / dispose") },
          ]}
          current={returnStep(ret)}
        />
      </div>
    </Card>
  );
}
