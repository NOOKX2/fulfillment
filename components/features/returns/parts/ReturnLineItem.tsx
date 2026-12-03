"use client";

import { SkuThumb } from "@/components/features/products/SkuThumb";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PathBreadcrumb } from "@/components/ui/PathBreadcrumb";
import { skuLabel } from "@/lib/domain/format";
import type { ReturnLine } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";
import { GradePanel } from "./GradePanel";
import { RestockPanel } from "./RestockPanel";

export function ReturnLineItem({
  returnId,
  line,
  needsRestock,
  pda,
}: {
  returnId: string;
  line: ReturnLine;
  needsRestock: boolean;
  pda: boolean;
}) {
  const { tr, lang, st } = useT();
  const skus = useWms((s) => s.data.skus);
  const bins = useWms((s) => s.data.bins);
  const claims = useWms((s) => s.data.rtvClaims);
  const sub = pda ? "text-silver-metal" : "text-muted";
  const rule = pda ? "border-silver-metal/50" : "border-silver-metal";

  const k = skus.find((x) => x.id === line.skuId);
  const origin = bins.find((b) => b.id === line.originBinId);
  const claim = claims.find((c) => c.returnLineId === line.id);
  const needsGrade = !line.grade && line.receivedQty > 0;
  const needsRepack = line.disposition === "repack_restock" && !line.repacked && !line.resolved;

  return (
    <li className={`rounded-lg border p-3 ${rule}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <SkuThumb sku={k} size={52} />
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{skuLabel(k, lang)}</div>
          <div className={`text-sm tabular-nums ${sub}`}>
            {tr("รับแล้ว", "Received")} {line.receivedQty}/{line.expectedQty}
            {line.lotNo ? ` · ${tr("ล็อต", "lot")} ${line.lotNo}` : ""}
          </div>
          {origin ? (
            <div className="mt-1 text-sm">
              <span className={sub}>{tr("ช่องเดิม", "Original bin")}: </span>
              <PathBreadcrumb bin={origin} />
            </div>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {line.grade ? <Badge tone="outline">{st(line.grade)}</Badge> : null}
          {line.disposition ? <Badge tone="neutral">{st(line.disposition)}</Badge> : null}
          {line.resolved ? (
            <Badge tone="solid" icon="✓">
              {tr("เสร็จแล้ว", "Done")}
            </Badge>
          ) : null}
          {claim ? <Badge tone="dashed" icon="⇄">{`RTV · ${st(claim.status)}`}</Badge> : null}
        </div>
      </div>

      {needsGrade ? <GradePanel returnId={returnId} line={line} dark={false} /> : null}

      {needsRepack ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="text-sm">{tr("แพ็กกล่องใหม่ที่โซนแพ็กซ้ำ แล้วกดยืนยัน", "Repack at the repack zone, then confirm.")}</span>
          <Button size="sm" onClick={() => actions.completeRepack({ returnId, lineId: line.id })}>
            ▣ {tr("แพ็กใหม่เสร็จแล้ว", "Repack done")}
          </Button>
        </div>
      ) : null}

      {needsRestock ? <RestockPanel returnId={returnId} line={line} pda={pda} /> : null}

      {line.resolved && line.restockedBinId ? (
        <div className="mt-2 text-sm">
          {tr("คืนเข้าช่อง", "Restocked to")}: <PathBreadcrumb bin={bins.find((b) => b.id === line.restockedBinId)} />
          {line.restockOverrideReason ? (
            <span className={sub}> · {tr("เหตุผล", "reason")}: {line.restockOverrideReason}</span>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
