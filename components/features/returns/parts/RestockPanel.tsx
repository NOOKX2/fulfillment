"use client";

import { useMemo, useState } from "react";
import { ScanInput } from "@/components/scan/ScanInput";
import { ScanSimulator, type SimChip } from "@/components/scan/ScanSimulator";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/form";
import { skuLabel } from "@/lib/domain/format";
import type { ReturnLine } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";

type RestockState = { itemRaw?: string; binRaw?: string; reason?: string };

/** Two-step restock: scan the item, then scan the bin (a different bin than the original needs a reason). */
export function RestockPanel({
  returnId,
  line,
  pda,
}: {
  returnId: string;
  line: ReturnLine;
  pda: boolean;
}) {
  const { tr, lang } = useT();
  const skus = useWms((s) => s.data.skus);
  const bins = useWms((s) => s.data.bins);
  const [rs, setRs] = useState<RestockState | null>(null);
  const rule = pda ? "border-silver-metal/50" : "border-silver-metal";

  const chips = useMemo<SimChip[]>(() => {
    const k = skus.find((x) => x.id === line.skuId);
    if (!k) return [];
    if (!rs?.itemRaw) return [{ label: skuLabel(k, lang), value: k.barcodes[0] }];
    const origin = bins.find((b) => b.id === line.originBinId);
    const list: SimChip[] = [];
    if (origin) list.push({ label: `${tr("ช่องเดิม", "Original bin")}: ${origin.path}`, value: origin.barcode });
    const off = bins.find((b) => b.id !== origin?.id && (b.zoneType === "storage" || b.zoneType === "pickface"));
    if (off) list.push({ label: `${tr("ช่องอื่น (ต้องระบุเหตุผล)", "Other bin (reason needed)")}: ${off.path}`, value: off.barcode, wrong: true });
    return list;
  }, [line, rs, skus, bins, lang, tr]);

  const onScan = (raw: string) => {
    if (!rs?.itemRaw) {
      const k = skus.find((x) => x.id === line.skuId);
      if (k?.barcodes.some((b) => b.toLowerCase() === raw.trim().toLowerCase())) {
        setRs({ itemRaw: raw });
      } else {
        // let the domain report WRONG_ITEM / unknown barcode so the scan is logged and buzzed
        actions.restock({ returnId, lineId: line.id, itemRaw: raw, binRaw: "" });
      }
      return;
    }
    const res = actions.restock({ returnId, lineId: line.id, itemRaw: rs.itemRaw, binRaw: raw, overrideReason: rs.reason });
    if (res.ok) setRs(null);
    else if (res.code === "WRONG_BIN") setRs({ ...rs, binRaw: raw, reason: "" });
  };

  return (
    <div className="mt-3 space-y-2">
      <div className="text-sm font-semibold">
        {rs?.itemRaw
          ? tr("ขั้นที่ 2: สแกนป้ายช่องเก็บ", "Step 2: scan the bin label")
          : tr("ขั้นที่ 1: สแกนสินค้า", "Step 1: scan the item")}
      </div>
      <ScanInput
        pda={pda}
        autoFocus={false}
        onScan={onScan}
        label={rs?.itemRaw ? tr("สแกนป้ายช่อง", "Scan bin label") : tr("สแกนสินค้า", "Scan item")}
      />
      {rs?.binRaw ? (
        <div role="alert" className={`space-y-2 rounded-lg border-2 border-dashed p-3 ${rule}`}>
          <p className="text-sm font-semibold">
            {tr("ไม่ใช่ช่องเดิมของสินค้านี้ – ระบุเหตุผลที่เปลี่ยนช่อง", "Not the original bin - give a reason for the change.")}
          </p>
          <div className={pda ? "text-ink" : ""}>
            <Field label={tr("เหตุผล", "Reason")}>
              <Input value={rs.reason ?? ""} onChange={(e) => setRs({ ...rs, reason: e.target.value })} />
            </Field>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={!rs.reason?.trim()}
              onClick={() => {
                const res = actions.restock({
                  returnId,
                  lineId: line.id,
                  itemRaw: rs.itemRaw!,
                  binRaw: rs.binRaw!,
                  overrideReason: rs.reason,
                });
                if (res.ok) setRs(null);
              }}
            >
              {tr("ยืนยันเปลี่ยนช่อง", "Confirm other bin")}
            </Button>
            <Button size="sm" variant="secondary" onDark={false} onClick={() => setRs({ itemRaw: rs.itemRaw })}>
              {tr("ยกเลิก", "Cancel")}
            </Button>
          </div>
        </div>
      ) : null}
      <ScanSimulator dark={false} chips={chips} onScan={onScan} />
    </div>
  );
}
