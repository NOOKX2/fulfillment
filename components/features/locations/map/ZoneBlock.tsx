"use client";

import { useMemo } from "react";
import type { AppState, Bin, ZoneType } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { BinCell } from "./BinCell";
import { buildZoneColumns, hasStock } from "./mapModel";

export function ZoneBlock({
  zoneType,
  label,
  bins,
  data,
  onOpen,
  zoneColLabel,
  levelLabel,
  stockFirst,
  compact: forceCompact,
  highlightRank,
  dark = false,
}: {
  zoneType: ZoneType | "warehouse";
  label: string;
  bins: Bin[];
  data: AppState;
  onOpen: (id: string) => void;
  zoneColLabel: string;
  levelLabel: string;
  stockFirst?: boolean;
  compact?: boolean;
  highlightRank: Map<string, number>;
  dark?: boolean;
}) {
  const { tr } = useT();
  const rackLabel = tr("แร็คที่", "Rack");
  const aisleRowLabel = tr("แถวที่", "Row");

  const { zoneCols, slotsPerShelf } = useMemo(() => buildZoneColumns(bins), [bins]);

  const compact = forceCompact ?? zoneType !== "warehouse";
  const stocked = bins.filter((b) => hasStock(data, b)).length;

  const muted = dark ? "text-silver-metal" : "text-muted";
  const colRule = dark ? "border-white/20" : "border-ink/10";
  const bandTone = dark ? "border-white/15 bg-white/5" : "border-ink/10 bg-silver/15";

  return (
    <section className="space-y-4" aria-labelledby={`zone-${zoneType}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={`zone-${zoneType}`} className="text-lg font-semibold">
          {label}
        </h2>
        <span className={`text-xs ${muted}`}>
          {stocked > 0
            ? tr(`${stocked} ช่องมีของ · ${bins.length} ช่องทั้งหมด`, `${stocked} with stock · ${bins.length} bins`)
            : `${bins.length} ${tr("ช่อง", "bins")}`}
        </span>
      </div>

      {compact ? (
        <div className="flex flex-wrap gap-1.5">
          {bins
            .slice()
            .sort((a, b) => {
              const aRank = highlightRank.get(a.id) ?? 99;
              const bRank = highlightRank.get(b.id) ?? 99;
              if (aRank !== bRank) return aRank - bRank;
              if (stockFirst) {
                const aStock = hasStock(data, a) ? 0 : 1;
                const bStock = hasStock(data, b) ? 0 : 1;
                if (aStock !== bStock) return aStock - bStock;
              }
              return a.pickSeq - b.pickSeq;
            })
            .map((b) => (
              <BinCell
                key={b.id}
                bin={b}
                data={data}
                onOpen={onOpen}
                compact
                rank={highlightRank.get(b.id)}
              />
            ))}
        </div>
      ) : (
        <div
          className="grid gap-6"
          style={{
            gridTemplateColumns: `repeat(${Math.max(zoneCols.length, 1)}, minmax(0, 1fr))`,
          }}
        >
          {zoneCols.map((col) => (
            <div key={col.zone} className={`min-w-0 space-y-4 border-l-2 pl-4 ${colRule}`}>
              <div className="flex flex-wrap items-baseline gap-2">
                <h3 className={`text-base font-bold ${dark ? "text-gold" : "text-ink"}`}>
                  {zoneColLabel} {col.zone}
                </h3>
                <span className={`text-xs ${muted}`}>
                  {col.rackCount} {tr("แร็ค", "racks")} · {col.aisleRows.length}{" "}
                  {tr("แถว", "rows")}
                </span>
              </div>
              <div className="space-y-4">
                {col.aisleRows.map((aisle) => (
                  <div
                    key={`${col.zone}-${aisle.aisle}`}
                    className={`space-y-3 rounded-lg border px-3 py-3 ${bandTone}`}
                  >
                    <div className={`text-base font-bold tracking-tight ${dark ? "text-gold" : "text-ink"}`}>
                      {aisleRowLabel} {aisle.aisleNo}
                      <span className={`ml-2 text-xs font-normal ${muted}`}>
                        {aisle.racks.length} {tr("แร็ค", "racks")}
                      </span>
                    </div>
                    <div className="space-y-4">
                      {aisle.racks.map((rack) => (
                        <div key={`${col.zone}-${aisle.aisle}-${rack.rack}`} className="min-w-0 space-y-2">
                          <div
                            className={`text-sm font-semibold ${dark ? "text-silver-metal" : "text-ink/80"}`}
                          >
                            {rackLabel} {rack.rackNo}
                          </div>
                          <div className="space-y-1.5">
                            {rack.levels.map(({ shelf, levelNo, bins: shelfBins }) => (
                              <div key={shelf} className="flex min-w-0 items-start gap-2">
                                <span
                                  className={`mt-1.5 w-[3.5rem] shrink-0 text-xs tabular-nums ${muted}`}
                                >
                                  {levelLabel} {levelNo}
                                </span>
                                <div
                                  className="grid min-w-0 flex-1 gap-1"
                                  style={{
                                    gridTemplateColumns: `repeat(${slotsPerShelf}, minmax(0, 1fr))`,
                                  }}
                                >
                                  {Array.from({ length: slotsPerShelf }, (_, i) => {
                                    const b = shelfBins[i];
                                    return b ? (
                                      <BinCell
                                        key={b.id}
                                        bin={b}
                                        data={data}
                                        onOpen={onOpen}
                                        rank={highlightRank.get(b.id)}
                                        fluid
                                      />
                                    ) : (
                                      <div
                                        key={`pad-${shelf}-${i}`}
                                        className="h-[3.75rem] min-w-0 rounded border border-dashed border-transparent"
                                        aria-hidden
                                      />
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
