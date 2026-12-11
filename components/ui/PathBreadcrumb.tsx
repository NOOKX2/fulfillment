"use client";

import { useT } from "@/lib/i18n/useT";
import type { Bin } from "@/lib/domain/types";

function Part({ label, value, labelClass }: { label: string; value: string; labelClass: string }) {
  return (
    <span className="inline-flex items-baseline gap-1">
      <span className={labelClass}>{label}</span>
      <span className="font-mono font-semibold">{value}</span>
    </span>
  );
}

function floorNum(code: string): string {
  const n = Number(code);
  return Number.isFinite(n) ? String(n) : code;
}

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-baseline gap-1 rounded-control border border-gold/40 bg-white/80 px-2.5 py-1">
      <span className="text-xs text-muted">{label}</span>
      <span className="font-mono text-sm font-semibold text-ink">{value}</span>
    </span>
  );
}

/**
 * Bin location for floor screens: path code first, then แถวที่ / ชั้นที่ / ช่อง.
 * `hero` = putaway-done style: oversized path + chip trail (zone → row → level → bin).
 */
export function PathBreadcrumb({
  bin,
  large = false,
  hero = false,
}: {
  bin: Bin | undefined;
  large?: boolean;
  hero?: boolean;
}) {
  const { tr } = useT();
  if (!bin) return <span className="text-muted">-</span>;

  const rowNo = `${floorNum(bin.aisle)}-${floorNum(bin.rack)}`;

  if (hero) {
    return (
      <span className="flex min-w-0 flex-col gap-3">
        <span className="font-mono text-3xl font-bold tracking-wide text-gold-deep sm:text-4xl">
          {bin.path}
        </span>
        <span className="flex flex-wrap gap-2" aria-label={tr("ตำแหน่งชั้น", "Shelf location")}>
          <Chip label={tr("โซน", "Zone")} value={bin.zone} />
          <Chip label={tr("แถวที่", "Row")} value={rowNo} />
          <Chip label={tr("ชั้นที่", "Level")} value={floorNum(bin.shelf)} />
          <Chip label={tr("ช่อง", "Bin")} value={bin.bin} />
        </span>
      </span>
    );
  }

  const labelClass = large ? "text-sm text-muted" : "text-xs text-muted";
  const rowClass = `flex flex-wrap items-baseline gap-x-2 gap-y-0.5 ${large ? "text-sm" : "text-xs"}`;

  return (
    <span className={`flex min-w-0 flex-col ${large ? "gap-1" : "gap-0.5"}`}>
      <span className={`font-mono font-bold tracking-wide ${large ? "text-xl" : "text-sm"}`}>{bin.path}</span>
      <span className={rowClass}>
        <Part label={tr("โซน", "Zone")} value={bin.zone} labelClass={labelClass} />
        <span aria-hidden className="text-silver-metal">
          ·
        </span>
        <Part label={tr("แถวที่", "Row")} value={rowNo} labelClass={labelClass} />
      </span>
      <span className={rowClass}>
        <Part label={tr("ชั้นที่", "Level")} value={floorNum(bin.shelf)} labelClass={labelClass} />
        <span aria-hidden className="text-silver-metal">
          ·
        </span>
        <Part label={tr("ช่อง", "Bin")} value={bin.bin} labelClass={labelClass} />
      </span>
    </span>
  );
}
