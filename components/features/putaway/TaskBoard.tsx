"use client";

import { useState } from "react";
import { StatusPill } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Dialog } from "@/components/ui/Dialog";
import { Input, Select } from "@/components/ui/form";
import { Tabs } from "@/components/ui/Tabs";
import { skuLabel } from "@/lib/domain/format";
import type { PutawayTask } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";
import { PutawayFlow, putawayStatusLabel } from "./PutawayFlow";
import { binPath, isOpen, suggestedFit } from "./putawayLogic";
import type { TaskBoardState } from "./useTaskBoard";

/** "Scan tasks" board: table of putaway tasks with filters, fix/cancel dialogs and the office shortcut dialog. */
export function TaskBoard({ board }: { board: TaskBoardState }) {
  const { tr, lang } = useT();
  const data = useWms((s) => s.data);
  const [openId, setOpenId] = useState<string | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const cancelTask = cancelId ? data.putaway.find((t) => t.id === cancelId) : undefined;
  const { tab } = board;

  const cols: Column<PutawayTask>[] = [
    { key: "id", header: tr("งาน", "Task"), cell: (t) => <span className="font-mono text-xs">{t.id}</span> },
    { key: "sku", header: tr("สินค้า", "SKU"), cell: (t) => skuLabel(data.skus.find((k) => k.id === t.skuId), lang) },
    { key: "lot", header: tr("ล็อต", "Lot"), cell: (t) => <span className="font-mono text-xs">{t.lotNo}</span> },
    { key: "qty", header: tr("จำนวน", "Qty"), align: "right", cell: (t) => <b>{t.qty}</b> },
    { key: "from", header: tr("จุดรับของ", "Pickup"), cell: (t) => <span className="font-mono text-xs">{binPath(data, t.fromBinId)}</span> },
    {
      key: "to",
      header: tab === "open" ? tr("ตำแหน่งแนะนำ", "Suggested") : tr("ตำแหน่งจริง", "Actual"),
      cell: (t) => {
        const fit = suggestedFit(data, t);
        return (
          <div className="space-y-0.5">
            <div className="font-mono text-xs">
              {t.status === "completed" ? binPath(data, t.chosenBinId) : binPath(data, t.suggestions[0]?.binId)}
            </div>
            {fit ? (
              <div className={`text-xs tabular-nums ${fit.fits ? "text-muted" : "font-semibold text-danger"}`}>
                {tr("วางได้", "Fits")} {fit.free} / {tr("มี", "have")} {t.qty}
                {fit.fits ? "" : ` · ${tr("ไม่พอ", "not enough")}`}
              </div>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "st",
      header: tr("สถานะ", "Status"),
      cell: (t) => <StatusPill status={t.status} label={putawayStatusLabel(t.status, tr)} />,
    },
    {
      key: "do",
      header: "",
      cell: (t) => {
        const needsFix = isOpen(t) && suggestedFit(data, t)?.fits === false;
        return (
          <div className="flex items-center justify-end gap-1">
            {!isOpen(t) ? (
              <Button size="sm" variant="secondary" onClick={() => setOpenId(t.id)}>
                {tr("ดู", "View")}
              </Button>
            ) : null}
            {needsFix ? (
              <Button size="sm" variant="secondary" onClick={() => setOpenId(t.id)}>
                {tr("แก้เคส", "Fix")}
              </Button>
            ) : null}
            {isOpen(t) ? (
              <Button size="sm" variant="ghost" className="!text-danger hover:!bg-danger/10" onClick={() => setCancelId(t.id)}>
                {tr("ยกเลิก", "Cancel")}
              </Button>
            ) : null}
          </div>
        );
      },
    },
  ];

  const openTask = openId ? data.putaway.find((x) => x.id === openId) : undefined;

  return (
    <>
      <Tabs
        tabs={[
          { key: "open" as const, label: tr("งานค้าง", "Open"), count: data.putaway.filter(isOpen).length },
          { key: "done" as const, label: tr("เสร็จ/ยกเลิก", "Done / cancelled"), count: data.putaway.filter((t) => !isOpen(t)).length },
        ]}
        value={tab}
        onChange={board.setTab}
      />
      {board.shortcutResult ? (
        <p role="status" className="mb-3 rounded-lg border-2 border-dashed border-ink bg-silver p-3 text-sm font-semibold">
          {tr(
            `จบด้วยช่องแนะนำแล้ว ${board.shortcutResult.ok} งาน${board.shortcutResult.failed ? ` · ไม่สำเร็จ ${board.shortcutResult.failed} งาน (ช่องเต็มหรือข้อมูลไม่ครบ – กด “แก้เคส” หรือทำบน PDA)` : ""}`,
            `Completed ${board.shortcutResult.ok} via suggested bins${board.shortcutResult.failed ? ` · ${board.shortcutResult.failed} failed (bin full or missing data - use "Fix" or the PDA)` : ""}`,
          )}
        </p>
      ) : null}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input
          className="min-w-64 flex-1"
          value={board.q}
          onChange={(e) => board.setQ(e.target.value)}
          placeholder={tr("ค้นหาสินค้า, ล็อต, ช่องเก็บ...", "Search SKU, lot, bin...")}
          aria-label={tr("ค้นหา", "Search")}
        />
        <Select value={board.status} onChange={(e) => board.setStatus(e.target.value)} aria-label={tr("กรองสถานะ", "Filter by status")}>
          <option value="all">{tr("สถานะ: ทั้งหมด", "Status: all")}</option>
          {board.statuses.map((s) => (
            <option key={s} value={s}>
              {putawayStatusLabel(s, tr)}
            </option>
          ))}
        </Select>
        <Select value={board.zone} onChange={(e) => board.setZone(e.target.value)} aria-label={tr("กรองโซน", "Filter by zone")}>
          <option value="all">{tr("โซน: ทุกโซน", "Zone: all")}</option>
          {board.zones.map((z) => (
            <option key={z} value={z}>
              {tr("โซน", "Zone")} {z}
            </option>
          ))}
        </Select>
      </div>
      <DataTable
        dense
        columns={cols}
        rows={board.rows}
        rowKey={(t) => t.id}
        empty={tab === "open" ? tr("ไม่มีงานจัดเก็บค้าง – ผ่าน QC เพื่อสร้างงานใหม่", "No open putaway - pass QC to create tasks") : tr("ยังไม่มี", "None yet")}
      />

      <Dialog
        open={board.shortcutOpen}
        onClose={() => board.setShortcutOpen(false)}
        title={tr("ทางลัด: จบด้วยช่องแนะนำ", "Shortcut: complete with suggested bins")}
        footer={
          <>
            <Button variant="secondary" onClick={() => board.setShortcutOpen(false)}>
              {tr("ยกเลิก", "Cancel")}
            </Button>
            <Button onClick={board.completeWithSuggested}>{tr("ยืนยันจบงาน", "Confirm")}</Button>
          </>
        }
      >
        <div className="space-y-2 text-sm">
          <p>
            {tr(
              `ทางลัดสำหรับงานค้าง ${board.shortcutTasks.length} รายการที่แสดงอยู่ – ระบบจะย้ายเข้าช่องแนะนำอันดับ 1 โดยไม่ต้องสแกนบนพื้น`,
              `Office shortcut for the ${board.shortcutTasks.length} listed open task(s) - moves stock into each top suggested bin without a floor scan.`,
            )}
          </p>
          <p className="text-muted">
            {tr(
              "ถ้าพนักงานจัดเก็บบน PDA แล้ว ไม่ต้องกดปุ่มนี้ – งานจะขึ้นแท็บเสร็จเอง",
              "If the floor already put away on the PDA, skip this - those tasks move to Done on their own.",
            )}
          </p>
        </div>
      </Dialog>
      <Dialog
        open={!!openId}
        onClose={() => setOpenId(null)}
        title={openTask && isOpen(openTask) ? tr("แก้เคสจัดเก็บ", "Fix putaway") : tr("งานจัดเก็บ", "Putaway task")}
      >
        {openId ? <PutawayFlow taskId={openId} /> : null}
      </Dialog>
      <Dialog
        open={!!cancelTask}
        onClose={() => setCancelId(null)}
        title={tr("ยืนยันยกเลิกงาน", "Cancel this task?")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelId(null)}>
              {tr("ไม่ยกเลิก", "Keep task")}
            </Button>
            <Button
              onClick={() => {
                if (!cancelId) return;
                actions.cancelPutaway(cancelId);
                setCancelId(null);
              }}
            >
              {tr("ยืนยันยกเลิก", "Cancel task")}
            </Button>
          </>
        }
      >
        {cancelTask ? (
          <div className="space-y-2 text-sm">
            <p>
              {tr(
                `ยกเลิกงาน ${cancelTask.id} · ${skuLabel(data.skus.find((k) => k.id === cancelTask.skuId), lang)} × ${cancelTask.qty} หรือไม่?`,
                `Cancel ${cancelTask.id} · ${skuLabel(data.skus.find((k) => k.id === cancelTask.skuId), lang)} × ${cancelTask.qty}?`,
              )}
            </p>
            <p className="text-muted">
              {tr(
                "งานจะออกจากคิวทันที ของยังอยู่ที่จุดรับของ ไม่ถูกย้ายเข้าช่องเก็บ – ถ้าพื้นคลังกำลังทำบน PDA อยู่ ควรรอประสานก่อน",
                "The task leaves the queue immediately. Stock stays at the receiving point and is not moved into a bin - if the floor is already on the PDA, coordinate first.",
              )}
            </p>
          </div>
        ) : null}
      </Dialog>
    </>
  );
}
