"use client";

import { useMemo } from "react";
import { ScanInput } from "@/components/scan/ScanInput";
import { ScanSimulator, type SimChip } from "@/components/scan/ScanSimulator";
import { Card, CardTitle, ProgressBar } from "@/components/ui/Card";
import { skuLabel } from "@/lib/domain/format";
import type { ReturnLine, ReturnOrder } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";

/** Step 2: scan each returned unit. */
export function CountCard({
  ret,
  countable,
  pda,
}: {
  ret: ReturnOrder;
  countable: ReturnLine[];
  pda: boolean;
}) {
  const { tr, lang } = useT();
  const skus = useWms((s) => s.data.skus);
  const totalExp = ret.lines.reduce((n, l) => n + l.expectedQty, 0);
  const totalRec = ret.lines.reduce((n, l) => n + l.receivedQty, 0);
  const onScan = (raw: string) => actions.returnItem({ returnId: ret.id, raw });

  const chips = useMemo<SimChip[]>(() => {
    const list: SimChip[] = countable.map((l) => {
      const k = skus.find((x) => x.id === l.skuId);
      return { label: skuLabel(k, lang), value: k?.barcodes[0] ?? "" };
    });
    const other = skus.find((k) => !ret.lines.some((l) => l.skuId === k.id));
    if (other) list.push({ label: `${tr("สินค้าที่ไม่อยู่ในออเดอร์", "Not in order")}: ${skuLabel(other, lang)}`, value: other.barcodes[0], wrong: true });
    return list;
  }, [ret, countable, skus, lang, tr]);

  return (
    <Card dark={false}>
      <CardTitle>{tr("สแกนสินค้าที่รับคืนทีละชิ้น", "Scan each returned item")}</CardTitle>
      <ScanInput pda={pda} onScan={onScan} label={tr("สแกนสินค้า", "Scan item")} autoFocus={!pda} />
      <div className="mt-3 flex items-center gap-3">
        <div className="flex-1">
          <ProgressBar value={totalRec} max={totalExp} />
        </div>
        <span className="text-sm font-semibold tabular-nums">
          {totalRec}/{totalExp}
        </span>
      </div>
      <div className="mt-3">
        <ScanSimulator dark={false} chips={chips} onScan={onScan} />
      </div>
    </Card>
  );
}
