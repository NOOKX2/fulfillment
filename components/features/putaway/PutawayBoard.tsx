"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/ui/Card";
import { Tabs } from "@/components/ui/Tabs";
import { useT } from "@/lib/i18n/useT";
import { useWms } from "@/lib/store/store";
import { AsnBoard } from "./AsnBoard";
import { isOpen } from "./putawayLogic";
import { TaskBoard } from "./TaskBoard";
import { useTaskBoard } from "./useTaskBoard";

export function PutawayBoard() {
  const { tr } = useT();
  const data = useWms((s) => s.data);
  const [view, setView] = useState<"asn" | "tasks">("asn");
  const taskBoard = useTaskBoard();

  return (
    <div>
      <nav aria-label={tr("นำทาง", "Navigation")} className="mb-4">
        <Link
          href="/console/inbound/qc"
          className="inline-flex min-h-10 items-center gap-2 rounded-control border border-ink px-4 text-sm font-semibold text-ink hover:bg-silver"
        >
          <span aria-hidden>←</span> {tr("ย้อนกลับ", "Back")}
        </Link>
      </nav>
      <PageHeader
        title={tr("สแกนเข้าคลัง", "Scan into warehouse")}
        subtitle={tr(
          "หลังผ่าน QC — กด ASN เพื่อดูสถานะสินค้า · งานจริงสแกนบน PDA",
          "After QC - open an ASN for item status · floor scan runs on the PDA",
        )}
        actions={
          view === "tasks" ? (
            <button
              type="button"
              disabled={taskBoard.tab !== "open" || taskBoard.shortcutTasks.length === 0}
              onClick={() => taskBoard.setShortcutOpen(true)}
              className="text-sm text-muted underline underline-offset-2 hover:text-ink disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50"
            >
              {tr("ทางลัด: จบด้วยช่องแนะนำ", "Shortcut: complete with suggested")} ({taskBoard.shortcutTasks.length})
            </button>
          ) : (
            <Link href="/console/inbound/qc" className="text-sm font-semibold text-gold-deep underline underline-offset-2">
              {tr("← คิว QC", "← QC queue")}
            </Link>
          )
        }
      />
      <Tabs
        tabs={[
          {
            key: "asn" as const,
            label: tr("ตาม ASN", "By ASN"),
            count: data.asns.filter((a) => a.qcApproved && !a.putawayApproved).length,
          },
          {
            key: "tasks" as const,
            label: tr("งานสแกน", "Scan tasks"),
            count: data.putaway.filter(isOpen).length,
          },
        ]}
        value={view}
        onChange={setView}
      />
      {view === "asn" ? <AsnBoard /> : <TaskBoard board={taskBoard} />}
    </div>
  );
}
