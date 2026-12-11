"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Badge, StatusPill } from "@/components/ui/Badge";
import { PutawayFlow, putawayStatusLabel } from "@/components/features/putaway/PutawayFlow";
import { skuLabel } from "@/lib/domain/format";
import { useT } from "@/lib/i18n/useT";
import { useWms } from "@/lib/store/store";

function putawayRank(status: string) {
  if (status === "in_progress") return 0;
  if (status === "suggested") return 1;
  if (status === "completed") return 2;
  return 3;
}

export function PdaPutawayList() {
  const { tr, lang } = useT();
  const data = useWms((s) => s.data);
  // Keep completed visible with a checkmark so the floor can confirm putaway done.
  const tasks = data.putaway
    .filter((t) => t.status === "suggested" || t.status === "in_progress" || t.status === "completed")
    .slice()
    .sort((a, b) => {
      const ar = putawayRank(a.status);
      const br = putawayRank(b.status);
      if (ar !== br) return ar - br;
      return a.createdAt < b.createdAt ? 1 : -1;
    });
  const openCount = tasks.filter((t) => t.status !== "completed").length;
  return (
    <div>
      <h1 className="mb-3 text-xl font-bold">{tr("สแกนเข้าคลัง", "Warehouse scan")}</h1>
      {tasks.length === 0 ? (
        <p className="text-muted">
          {tr("ไม่มีงานค้าง", "No open tasks")} ·{" "}
          <Link href="/staff/qc" className="text-gold-deep underline underline-offset-2">
            {tr("ไปคิว QC", "Go to QC")}
          </Link>
        </p>
      ) : openCount === 0 ? (
        <p className="mb-3 text-sm text-muted">
          {tr("ไม่มีงานค้าง — รายการด้านล่างเข้าคลังแล้ว", "No open tasks — items below are put away")} ·{" "}
          <Link href="/staff/qc" className="text-gold-deep underline underline-offset-2">
            {tr("ไปคิว QC", "Go to QC")}
          </Link>
        </p>
      ) : null}
      <ul className="divide-y-2 divide-silver-metal/40 border-y-2 border-silver-metal/40">
        {tasks.map((t) => {
          const done = t.status === "completed";
          const path =
            data.bins.find((b) => b.id === (done ? t.chosenBinId : t.suggestions[0]?.binId))?.path ??
            "?";
          return (
            <li key={t.id}>
              <Link
                href={`/staff/putaway/${t.id}`}
                className={`block min-h-14 border-l-8 py-3.5 pl-3.5 pr-1 hover:bg-white/5 ${
                  done
                    ? "border-gold/50 bg-gold/10"
                    : t.status === "in_progress"
                      ? "border-gold bg-gold/10"
                      : "border-gold"
                }`}
              >
                <div className="mb-1 flex items-start justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-1.5 text-lg font-bold leading-snug text-ink">
                    {done ? <span aria-hidden>✓</span> : null}
                    {skuLabel(data.skus.find((k) => k.id === t.skuId), lang)}
                  </span>
                  {done ? (
                    <Badge tone="accent" icon="✓" className="shrink-0">
                      {tr("เข้าคลังแล้ว", "Put away")}
                    </Badge>
                  ) : (
                    <StatusPill status={t.status} label={putawayStatusLabel(t.status, tr)} />
                  )}
                </div>
                <div className="text-sm text-muted">
                  ×{t.qty} · <span className="font-mono">{t.lotNo}</span>
                </div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-gold-deep">→ {path}</div>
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
    <div className="w-full">
      <Link href="/staff/putaway" className="mb-2 inline-block text-sm text-gold-deep underline underline-offset-2">
        ← {tr("รายการงาน", "Task list")}
      </Link>
      <PutawayFlow taskId={taskId} pda />
      {done && nextId ? (
        <Link
          href={`/staff/putaway/${nextId}`}
          className="putaway-next-cta mt-3 flex min-h-14 items-center justify-center rounded-control bg-gold text-base font-semibold text-ink"
        >
          {tr("งานถัดไป →", "Next task →")}
        </Link>
      ) : null}
    </div>
  );
}
