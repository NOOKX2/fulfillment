"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge, StatusPill } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PageHeader, ProgressBar } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Dialog } from "@/components/ui/Dialog";
import { Input, Select } from "@/components/ui/form";
import { Tabs } from "@/components/ui/Tabs";
import { binCapacityFor } from "@/lib/domain/core";
import { skuLabel } from "@/lib/domain/format";
import type { Asn, PutawayTask } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";
import { PutawayFlow, putawayStatusLabel } from "./PutawayFlow";

export function PutawayBoard() {
  const { tr, lang, l } = useT();
  const router = useRouter();
  const data = useWms((s) => s.data);
  const [board, setBoard] = useState<"asn" | "tasks">("asn");
  const [asnTab, setAsnTab] = useState<"open" | "done">("open");
  const [tab, setTab] = useState<"open" | "done">("open");
  const [openId, setOpenId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [asnQ, setAsnQ] = useState("");
  const [status, setStatus] = useState("all");
  const [zone, setZone] = useState("all");
  const [shortcutOpen, setShortcutOpen] = useState(false);
  const [shortcutResult, setShortcutResult] = useState<{ ok: number; failed: number } | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const cancelTask = cancelId ? data.putaway.find((t) => t.id === cancelId) : undefined;

  const asnProgress = (a: Asn) => {
    const receipts = data.receipts.filter((r) => r.asnId === a.id);
    const tasks = data.putaway.filter(
      (t) =>
        t.status !== "cancelled" &&
        receipts.some((r) => r.skuId === t.skuId && r.lotNo === t.lotNo),
    );
    const done = tasks.filter((t) => t.status === "completed").length;
    return { total: tasks.length, done };
  };

  const asnRows = useMemo(() => {
    const needle = asnQ.trim().toLowerCase();
    return data.asns
      .filter((a) => a.qcApproved)
      .filter((a) => (asnTab === "open" ? !a.putawayApproved : !!a.putawayApproved))
      .filter((a) => {
        if (!needle) return true;
        const po = data.pos.find((p) => p.id === a.poId);
        const sup = data.suppliers.find((s) => s.id === a.supplierId);
        return [a.asnNo, po?.poNo ?? "", sup ? l(sup.name) : ""].join(" ").toLowerCase().includes(needle);
      })
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [data.asns, data.pos, data.suppliers, data.receipts, data.putaway, asnTab, asnQ, l]);

  const asnCols: Column<Asn>[] = [
    {
      key: "asn",
      header: tr("ASN / PO", "ASN / PO"),
      cell: (a) => (
        <div>
          <Link
            href={`/console/putaway/asn/${a.id}`}
            className="font-mono font-semibold text-gold-deep underline underline-offset-2"
            onClick={(e) => e.stopPropagation()}
          >
            {a.asnNo}
          </Link>
          <div className="font-mono text-[11px] text-muted">
            {tr("ใบ PO", "PO")} {data.pos.find((p) => p.id === a.poId)?.poNo ?? "-"}
          </div>
        </div>
      ),
    },
    {
      key: "sup",
      header: tr("ซัพพลายเออร์", "Supplier"),
      cell: (a) => {
        const s = data.suppliers.find((x) => x.id === a.supplierId);
        return s ? l(s.name) : "-";
      },
    },
    {
      key: "prog",
      header: tr("สแกนเข้าคลัง", "Warehouse scan"),
      cell: (a) => {
        const { total, done } = asnProgress(a);
        if (total === 0) {
          return <span className="text-xs text-muted">{tr("รอสร้างงาน", "Awaiting tasks")}</span>;
        }
        return (
          <div className="w-44">
            <ProgressBar value={done} max={Math.max(total, 1)} />
            <span className="text-xs tabular-nums text-muted">
              {done}/{total} {tr("งาน", "tasks")}
            </span>
          </div>
        );
      },
    },
    {
      key: "st",
      header: tr("สถานะ", "Status"),
      cell: (a) =>
        a.putawayApproved ? (
          <Badge tone="solid" icon="✓">
            {tr("เข้าคลังครบ", "In warehouse")}
          </Badge>
        ) : (
          <Badge tone="outline" icon="⇥">
            {tr("รอ PDA สแกน", "Awaiting PDA")}
          </Badge>
        ),
    },
  ];

  const isOpen = (t: PutawayTask) => t.status === "suggested" || t.status === "in_progress";
  const path = (id?: string) => data.bins.find((b) => b.id === id)?.path ?? "-";
  const targetBin = (t: PutawayTask) =>
    data.bins.find((b) => b.id === (t.status === "completed" ? t.chosenBinId : t.suggestions[0]?.binId));
  const suggestedFit = (t: PutawayTask) => {
    const sku = data.skus.find((k) => k.id === t.skuId);
    const bin = targetBin(t);
    if (!sku || !bin || t.status === "completed") return null;
    const free = binCapacityFor(data, bin, sku);
    return { free, fits: free >= t.qty };
  };
  const needle = q.trim().toLowerCase();
  const rows = data.putaway
    .filter((t) => (tab === "open" ? isOpen(t) : !isOpen(t)))
    .filter((t) => status === "all" || t.status === status)
    .filter((t) => zone === "all" || targetBin(t)?.zone === zone)
    .filter((t) => {
      if (!needle) return true;
      const sku = data.skus.find((k) => k.id === t.skuId);
      return [t.id, t.lotNo, sku?.code ?? "", skuLabel(sku, lang), path(t.fromBinId), targetBin(t)?.path ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const zones = [...new Set(data.putaway.map((t) => targetBin(t)?.zone).filter((z): z is string => !!z))].sort();
  const statuses = tab === "open" ? (["suggested", "in_progress"] as const) : (["completed", "cancelled"] as const);
  const shortcutTasks = rows.filter(isOpen);

  /** Office shortcut: accept top suggested bin for every listed open task (no floor scan). */
  const completeWithSuggested = () => {
    let ok = 0;
    let failed = 0;
    for (const t of shortcutTasks) {
      const sku = data.skus.find((k) => k.id === t.skuId);
      const bin = data.bins.find((b) => b.id === t.suggestions[0]?.binId);
      if (!sku || !bin) {
        failed++;
        continue;
      }
      const first = t.scannedItemOk ? { ok: true } : actions.putawayItem({ taskId: t.id, raw: sku.barcodes[0] });
      const second = first.ok ? actions.putawayBin({ taskId: t.id, raw: bin.barcode }) : first;
      if (second.ok) ok++;
      else failed++;
    }
    setShortcutResult({ ok, failed });
    setShortcutOpen(false);
  };

  const cols: Column<PutawayTask>[] = [
    { key: "id", header: tr("งาน", "Task"), cell: (t) => <span className="font-mono text-xs">{t.id}</span> },
    { key: "sku", header: tr("สินค้า", "SKU"), cell: (t) => skuLabel(data.skus.find((k) => k.id === t.skuId), lang) },
    { key: "lot", header: tr("ล็อต", "Lot"), cell: (t) => <span className="font-mono text-xs">{t.lotNo}</span> },
    { key: "qty", header: tr("จำนวน", "Qty"), align: "right", cell: (t) => <b>{t.qty}</b> },
    { key: "from", header: tr("จุดรับของ", "Pickup"), cell: (t) => <span className="font-mono text-xs">{path(t.fromBinId)}</span> },
    {
      key: "to",
      header: t0(tab, tr),
      cell: (t) => {
        const fit = suggestedFit(t);
        return (
          <div className="space-y-0.5">
            <div className="font-mono text-xs">
              {t.status === "completed" ? path(t.chosenBinId) : path(t.suggestions[0]?.binId)}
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
        const needsFix = isOpen(t) && suggestedFit(t)?.fits === false;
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
          board === "tasks" ? (
            <button
              type="button"
              disabled={tab !== "open" || shortcutTasks.length === 0}
              onClick={() => setShortcutOpen(true)}
              className="text-sm text-muted underline underline-offset-2 hover:text-ink disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50"
            >
              {tr("ทางลัด: จบด้วยช่องแนะนำ", "Shortcut: complete with suggested")} ({shortcutTasks.length})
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
        value={board}
        onChange={setBoard}
      />

      {board === "asn" ? (
        <>
          <Tabs
            tabs={[
              {
                key: "open" as const,
                label: tr("รอเข้าคลัง", "Awaiting putaway"),
                count: data.asns.filter((a) => a.qcApproved && !a.putawayApproved).length,
              },
              {
                key: "done" as const,
                label: tr("เข้าคลังแล้ว", "In warehouse"),
                count: data.asns.filter((a) => a.putawayApproved).length,
              },
            ]}
            value={asnTab}
            onChange={setAsnTab}
          />
          <div className="mb-4">
            <Input
              className="max-w-md"
              value={asnQ}
              onChange={(e) => setAsnQ(e.target.value)}
              placeholder={tr("ค้นหา ASN, ใบ PO, ซัพพลายเออร์...", "Search ASN, PO, supplier...")}
            />
          </div>
          <DataTable
            dense
            columns={asnCols}
            rows={asnRows}
            rowKey={(a) => a.id}
            onRowClick={(a) => router.push(`/console/putaway/asn/${a.id}`)}
            empty={
              asnTab === "open"
                ? tr("ยังไม่มี ASN รอเข้าคลัง — อนุมัติ QC ก่อน", "No ASNs awaiting putaway — approve QC first")
                : tr("ยังไม่มี ASN ที่เข้าคลังครบ", "No fully put-away ASNs yet")
            }
          />
        </>
      ) : (
        <>
      <Tabs
        tabs={[
          { key: "open" as const, label: tr("งานค้าง", "Open"), count: data.putaway.filter(isOpen).length },
          { key: "done" as const, label: tr("เสร็จ/ยกเลิก", "Done / cancelled"), count: data.putaway.filter((t) => !isOpen(t)).length },
        ]}
        value={tab}
        onChange={(k) => {
          setTab(k);
          setStatus("all");
        }}
      />
      {shortcutResult ? (
        <p role="status" className="mb-3 rounded-lg border-2 border-dashed border-ink bg-silver p-3 text-sm font-semibold">
          {tr(
            `จบด้วยช่องแนะนำแล้ว ${shortcutResult.ok} งาน${shortcutResult.failed ? ` · ไม่สำเร็จ ${shortcutResult.failed} งาน (ช่องเต็มหรือข้อมูลไม่ครบ – กด “แก้เคส” หรือทำบน PDA)` : ""}`,
            `Completed ${shortcutResult.ok} via suggested bins${shortcutResult.failed ? ` · ${shortcutResult.failed} failed (bin full or missing data - use "Fix" or the PDA)` : ""}`,
          )}
        </p>
      ) : null}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input
          className="min-w-64 flex-1"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tr("ค้นหาสินค้า, ล็อต, ช่องเก็บ...", "Search SKU, lot, bin...")}
          aria-label={tr("ค้นหา", "Search")}
        />
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={tr("กรองสถานะ", "Filter by status")}>
          <option value="all">{tr("สถานะ: ทั้งหมด", "Status: all")}</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {putawayStatusLabel(s, tr)}
            </option>
          ))}
        </Select>
        <Select value={zone} onChange={(e) => setZone(e.target.value)} aria-label={tr("กรองโซน", "Filter by zone")}>
          <option value="all">{tr("โซน: ทุกโซน", "Zone: all")}</option>
          {zones.map((z) => (
            <option key={z} value={z}>
              {tr("โซน", "Zone")} {z}
            </option>
          ))}
        </Select>
      </div>
      <DataTable
        dense
        columns={cols}
        rows={rows}
        rowKey={(t) => t.id}
        empty={tab === "open" ? tr("ไม่มีงานจัดเก็บค้าง – ผ่าน QC เพื่อสร้างงานใหม่", "No open putaway - pass QC to create tasks") : tr("ยังไม่มี", "None yet")}
      />
        </>
      )}
      <Dialog
        open={shortcutOpen}
        onClose={() => setShortcutOpen(false)}
        title={tr("ทางลัด: จบด้วยช่องแนะนำ", "Shortcut: complete with suggested bins")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setShortcutOpen(false)}>
              {tr("ยกเลิก", "Cancel")}
            </Button>
            <Button onClick={completeWithSuggested}>{tr("ยืนยันจบงาน", "Confirm")}</Button>
          </>
        }
      >
        <div className="space-y-2 text-sm">
          <p>
            {tr(
              `ทางลัดสำหรับงานค้าง ${shortcutTasks.length} รายการที่แสดงอยู่ – ระบบจะย้ายเข้าช่องแนะนำอันดับ 1 โดยไม่ต้องสแกนบนพื้น`,
              `Office shortcut for the ${shortcutTasks.length} listed open task(s) - moves stock into each top suggested bin without a floor scan.`,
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
        title={(() => {
          const t = openId ? data.putaway.find((x) => x.id === openId) : undefined;
          return t && isOpen(t) ? tr("แก้เคสจัดเก็บ", "Fix putaway") : tr("งานจัดเก็บ", "Putaway task");
        })()}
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
    </div>
  );
}

function t0(tab: "open" | "done", tr: (a: string, b: string) => string): string {
  return tab === "open" ? tr("ตำแหน่งแนะนำ", "Suggested") : tr("ตำแหน่งจริง", "Actual");
}
