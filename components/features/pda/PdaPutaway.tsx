"use client";

import Link from "next/link";
import { useEffect } from "react";
import { StatusPill } from "@/components/ui/Badge";
import { PutawayFlow, putawayStatusLabel } from "@/components/features/putaway/PutawayFlow";
import { skuLabel } from "@/lib/domain/format";
import { useT } from "@/lib/i18n/useT";
import { useWms } from "@/lib/store/store";

export function PdaPutawayList() {
  const { tr, lang } = useT();
  const data = useWms((s) => s.data);
  const open = data.putaway
    .filter((t) => t.status === "suggested" || t.status === "in_progress")
    .slice()
    .sort((a, b) => {
      // In-progress (awaiting bin) first, then by newest.
      if (a.status !== b.status) return a.status === "in_progress" ? -1 : 1;
      return a.createdAt < b.createdAt ? 1 : -1;
    });
  return (
    <div>
      <h1 className="mb-3 text-xl font-bold">{tr("สแกนเข้าคลัง", "Warehouse scan")}</h1>
      {open.length === 0 ? (
        <p className="text-silver-metal">
          {tr("ไม่มีงานค้าง", "No open tasks")} ·{" "}
          <Link href="/pda/qc" className="text-gold underline underline-offset-2">
            {tr("ไปคิว QC", "Go to QC")}
          </Link>
        </p>
      ) : null}
      <ul className="space-y-3">
        {open.map((t) => {
          const path = data.bins.find((b) => b.id === t.suggestions[0]?.binId)?.path ?? "?";
          return (
            <li key={t.id}>
              <Link
                href={`/pda/putaway/${t.id}`}
                className={`block rounded-lg border p-4 hover:border-gold ${
                  t.status === "in_progress"
                    ? "border-gold/70 bg-gold/10"
                    : "border-silver-metal/50"
                }`}
              >
                <div className="mb-1 flex items-start justify-between gap-2">
                  <span className="text-lg font-bold leading-snug">
                    {skuLabel(data.skus.find((k) => k.id === t.skuId), lang)}
                  </span>
                  <StatusPill status={t.status} label={putawayStatusLabel(t.status, tr)} />
                </div>
                <div className="text-sm text-silver-metal">
                  ×{t.qty} · <span className="font-mono">{t.lotNo}</span>
                </div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-gold">→ {path}</div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function PdaPutaway({ taskId }: { taskId: string }) {
  const { tr } = useT();
  const task = useWms((s) => s.data.putaway.find((t) => t.id === taskId));
  const nextId = useWms(
    (s) => s.data.putaway.find((t) => t.id !== taskId && (t.status === "suggested" || t.status === "in_progress"))?.id,
  );
  const done = task?.status === "completed" || task?.status === "cancelled";

  // Open at the top so the bin cards are in view immediately.
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [taskId]);

  if (!task) return <p>{tr("ไม่พบงาน", "Task not found")}</p>;
  return (
    <div>
      <Link href="/pda/putaway" className="mb-2 inline-block text-sm text-gold underline underline-offset-2">
        ← {tr("รายการงาน", "Task list")}
      </Link>
      <PutawayFlow taskId={taskId} pda />
      {done && nextId ? (
        <Link
          href={`/pda/putaway/${nextId}`}
          className="mt-4 flex min-h-14 items-center justify-center rounded-control bg-gold text-base font-semibold text-ink"
        >
          {tr("งานถัดไป →", "Next task →")}
        </Link>
      ) : null}
    </div>
  );
}
