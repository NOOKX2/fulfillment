"use client";

import { SkuThumb } from "@/components/features/products/SkuThumb";
import { Card } from "@/components/ui/Card";
import { skuLabel } from "@/lib/domain/format";
import type { AppState, PickTask } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";

export function UpNextCard({
  upcoming,
  data,
  dark,
}: {
  upcoming: PickTask[];
  data: AppState;
  dark: boolean;
}) {
  const { tr, lang } = useT();
  return (
    <Card dark={dark}>
      <div className="mb-2 text-sm font-semibold">{tr("จุดถัดไป", "Up next")}</div>
      <ol className="space-y-1 text-sm">
        {upcoming.map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-2">
            <span className="font-mono">{data.bins.find((b) => b.id === t.binId)?.path}</span>
            <span className="flex items-center gap-2">
              <SkuThumb sku={data.skus.find((k) => k.id === t.skuId)} size={28} />
              <span>
                {skuLabel(data.skus.find((k) => k.id === t.skuId), lang)} × {t.qty}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
