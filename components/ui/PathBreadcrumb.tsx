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

/**
 * Bin location for floor screens: path code first, then แถวที่ / ชั้นที่ / ช่อง.
 */
export function PathBreadcrumb({ bin, large = false }: { bin: Bin | undefined; large?: boolean }) {
  const { tr } = useT();
  if (!bin) return <span className="text-muted">-</span>;

  const labelClass = large ? "text-sm text-muted" : "text-xs text-muted";
  const rowClass = `flex flex-wrap items-baseline gap-x-2 gap-y-0.5 ${large ? "text-sm" : "text-xs"}`;
  const rowNo = `${floorNum(bin.aisle)}-${floorNum(bin.rack)}`;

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
