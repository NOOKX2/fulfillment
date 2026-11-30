"use client";

import { useT } from "@/lib/i18n/useT";

export function MapLegend({ dark, showSuggested }: { dark: boolean; showSuggested: boolean }) {
  const { tr } = useT();
  return (
    <div className={`flex flex-wrap items-center gap-3 text-xs ${dark ? "text-silver-metal" : "text-muted"}`}>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-3 rounded-sm border border-silver-metal bg-white" />
        {tr("ว่าง", "Empty")}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-3 rounded-sm border border-gold/70 bg-gold/15" />
        {tr("มีของ", "In use")}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-3 rounded-sm border border-gold bg-gold/35" />
        {tr("ใกล้เต็ม", "Nearly full")}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-3 rounded-sm border border-danger/70 bg-danger/15" />
        {tr("เต็ม", "Full")}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-3 rounded-sm border border-gold bg-white ring-1 ring-gold/40" />
        {tr("ชั้นทอง", "Golden")}
      </span>
      {showSuggested ? (
        <span className="inline-flex items-center gap-1.5 font-semibold text-gold-deep">
          <span className="flex size-3 items-center justify-center rounded-full bg-gold text-[8px] font-bold text-ink">
            1
          </span>
          {tr("ตำแหน่งแนะนำ", "Suggested")}
        </span>
      ) : null}
    </div>
  );
}
