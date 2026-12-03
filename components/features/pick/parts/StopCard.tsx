"use client";

import { Badge } from "@/components/ui/Badge";
import { SkuThumb } from "@/components/features/products/SkuThumb";
import { Card } from "@/components/ui/Card";
import { PathBreadcrumb } from "@/components/ui/PathBreadcrumb";
import { skuLabel } from "@/lib/domain/format";
import type { Bin, Order, PickTask, Sku } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";

export function StopCard({
  task,
  taskCount,
  sku,
  bin,
  toteId,
  orders,
  dark,
}: {
  task: PickTask;
  taskCount: number;
  sku: Sku;
  bin: Bin;
  toteId: string;
  orders: Order[];
  dark: boolean;
}) {
  const { tr, lang } = useT();
  const muted = dark ? "text-silver-metal" : "text-muted";
  return (
    <Card dark={dark} className="border-2 !border-gold">
      <div className="mb-2 flex items-center justify-between gap-2">
        <Badge tone="accent">
          {tr("จุดที่", "Stop")} {task.seq}/{taskCount}
        </Badge>
        <Badge tone="outline">
          {tr("ตะกร้า", "Tote")} {toteId}
        </Badge>
      </div>
      <div className="mb-1 text-sm font-semibold">
        {task.binScanned
          ? tr("ขั้นที่ 2: สแกนสินค้าทีละชิ้น", "Step 2: scan each unit")
          : tr("ขั้นที่ 1: ไปที่ช่อง แล้วสแกนป้ายช่อง", "Step 1: go to the bin and scan its label")}
      </div>
      <div className="mb-3">
        <PathBreadcrumb bin={bin} large />
      </div>
      <div className="flex items-center gap-3">
        <SkuThumb sku={sku} size={72} />
        <div className="min-w-0 text-xl font-bold">{skuLabel(sku, lang)}</div>
      </div>
      <div className={`mt-2 text-sm ${muted}`}>
        {tr("ล็อต", "Lot")} <span className="font-mono">{task.lotNo}</span>
        {orders.length > 0 ? (
          <>
            {" · "}
            {tr("สำหรับ", "For")} {orders.map((o) => o.channelOrderNo).join(", ")}
          </>
        ) : null}
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-4xl font-bold tabular-nums">{task.pickedQty}</span>
        <span className="text-xl">/ {task.qty}</span>
        <span className={`text-sm ${muted}`}>{tr("ชิ้น", "units")}</span>
      </div>
    </Card>
  );
}
