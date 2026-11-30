"use client";

import { useMemo } from "react";
import type { AppState, Bin } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { MapLegend } from "./map/MapLegend";
import { hasStock, splitZones, ZONE_LABEL } from "./map/mapModel";
import { ZoneBlock } from "./map/ZoneBlock";

export { binFillStats } from "./map/mapModel";

type Props = {
  data: AppState;
  bins: Bin[];
  onOpen: (binId: string) => void;
  /** Suggested / target bins for putaway — shown with rank rings on the map. */
  highlightBinIds?: string[];
  /** Hide receiving/quarantine/etc. (putaway staff guide). */
  stockOnly?: boolean;
  /** Dark surface (PDA). */
  dark?: boolean;
};

/** Stock-first warehouse schematic: one floor map; other zones collapsed. */
export function WarehouseMap({
  data,
  bins,
  onOpen,
  highlightBinIds = [],
  stockOnly = false,
  dark = false,
}: Props) {
  const { tr, lang } = useT();
  const highlightRank = useMemo(() => {
    const m = new Map<string, number>();
    highlightBinIds.forEach((id, i) => m.set(id, i + 1));
    return m;
  }, [highlightBinIds]);

  const { mainBins, special } = useMemo(() => splitZones(bins, stockOnly), [bins, stockOnly]);

  const muted = dark ? "text-silver-metal" : "text-muted";

  if (mainBins.length === 0 && special.length === 0) {
    return <p className={`text-sm ${muted}`}>{tr("ไม่พบตำแหน่ง", "No locations found")}</p>;
  }

  const specialStocked = special.reduce(
    (n, z) => n + z.bins.filter((b) => hasStock(data, b)).length,
    0,
  );
  const zoneLabels = { zoneColLabel: tr("โซน", "Zone"), levelLabel: tr("ชั้นที่", "Level") };

  return (
    <div className="space-y-4">
      <MapLegend dark={dark} showSuggested={highlightBinIds.length > 0} />

      {mainBins.length > 0 ? (
        <ZoneBlock
          zoneType="warehouse"
          label={tr("คลัง", "Warehouse")}
          bins={mainBins}
          data={data}
          onOpen={onOpen}
          {...zoneLabels}
          stockFirst
          highlightRank={highlightRank}
          dark={dark}
        />
      ) : (
        <p className={`rounded-lg border border-dashed border-silver-metal p-4 text-sm ${muted}`}>
          {tr(
            "ไม่มีช่องคลังในตัวกรองนี้ – เลือกโซนอื่นหรือดูโซนพิเศษด้านล่าง",
            "No warehouse bins in this filter - pick another zone or open special areas below.",
          )}
        </p>
      )}

      {special.length > 0 ? (
        <details
          className={`rounded-lg border border-silver-metal open:bg-white ${
            dark ? "bg-white/5" : "bg-silver/20"
          }`}
          open={mainBins.length === 0 ? true : undefined}
        >
          <summary
            className={`cursor-pointer select-none px-4 py-3 text-sm font-semibold hover:text-ink ${muted}`}
          >
            {tr("โซนพิเศษ (รับของ / กักกัน / แพ็ก / อื่น ๆ)", "Special areas (receiving / quarantine / pack / more)")}
            <span className="ml-2 font-normal">
              · {special.reduce((n, z) => n + z.bins.length, 0)} {tr("ช่อง", "bins")}
              {specialStocked > 0 ? ` · ${specialStocked} ${tr("มีของ", "with stock")}` : ""}
            </span>
          </summary>
          <div className="space-y-3 border-t border-silver-metal p-4">
            <p className={`text-xs ${muted}`}>
              {tr(
                "พื้นที่พักของและงานหลังบ้าน – ไม่ใช่ชั้นวางสต็อกหลักที่หยิบขาย",
                "Holding and back-of-house areas - not the main sellable pick faces.",
              )}
            </p>
            {special.map(({ zoneType, bins: zoneBins }) => (
              <ZoneBlock
                key={zoneType}
                zoneType={zoneType}
                label={ZONE_LABEL[zoneType][lang]}
                bins={zoneBins}
                data={data}
                onOpen={onOpen}
                {...zoneLabels}
                stockFirst
                compact
                highlightRank={highlightRank}
                dark={dark}
              />
            ))}
          </div>
        </details>
      ) : null}
    </div>
  );
}
