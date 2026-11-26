"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { PageHeader, ProgressBar } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Input, Select } from "@/components/ui/form";
import { Tabs } from "@/components/ui/Tabs";
import {
  asnTotals as totals,
  pendingQcLots,
  stageOf,
  type InboundStage,
} from "@/lib/domain/inboundStage";
import type { Asn } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { useWms } from "@/lib/store/store";

type Stage = InboundStage;

const STAGE_ORDER: Stage[] = ["not_started", "counting", "qc", "putaway", "done"];

const STAGE_LABEL: Record<Stage, { th: string; en: string }> = {
  not_started: { th: "รอเริ่ม QC", en: "Waiting to start QC" },
  counting: { th: "กำลังเตรียมของเข้า QC", en: "Staging into QC" },
  qc: { th: "กำลังตรวจคุณภาพ", en: "Quality inspection" },
  putaway: { th: "กำลังสแกนเข้าคลัง", en: "Warehouse scan in progress" },
  done: { th: "เข้าคลังครบแล้ว", en: "In warehouse / done" },
};

const STAGE_BADGE: Record<
  Stage,
  { tone: "dashed" | "accent" | "outline" | "solid" | "neutral"; icon: string }
> = {
  not_started: { tone: "dashed", icon: "○" },
  counting: { tone: "accent", icon: "▶" },
  qc: { tone: "outline", icon: "●" },
  putaway: { tone: "solid", icon: "⇥" },
  done: { tone: "neutral", icon: "✓" },
};

const actionBase =
  "inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-control border border-ink px-3 text-sm font-semibold text-ink transition-colors hover:bg-silver";

/** Console board: where each ASN / its goods are in the inbound pipeline. */
export function AsnList() {
  const { tr, l, lang } = useT();
  const router = useRouter();
  const data = useWms((s) => s.data);
  const [tab, setTab] = useState<"open" | "all">("open");
  const [q, setQ] = useState("");
  const [stage, setStage] = useState<Stage | "all">("all");

  const isOpen = (a: Asn) =>
    a.status === "expected" || a.status === "receiving" || a.status === "received" || !a.putawayApproved;
  const supplierName = (a: Asn) => {
    const s = data.suppliers.find((x) => x.id === a.supplierId);
    return s ? l(s.name) : "-";
  };
  const poNo = (a: Asn) => data.pos.find((p) => p.id === a.poId)?.poNo ?? "";

  const needle = q.trim().toLowerCase();
  const rows = data.asns
    .filter((a) => tab === "all" || isOpen(a))
    .filter((a) => stage === "all" || stageOf(a, data) === stage)
    .filter(
      (a) =>
        !needle ||
        a.asnNo.toLowerCase().includes(needle) ||
        poNo(a).toLowerCase().includes(needle) ||
        supplierName(a).toLowerCase().includes(needle),
    );

  const detail = (a: Asn) =>
    a.qcApproved ? `/console/putaway/asn/${a.id}` : `/console/inbound/asn/${a.id}`;
  const stop = (e: React.MouseEvent) => e.stopPropagation();

  const progressOf = (a: Asn) => {
    const { exp } = totals(a);
    const receipts = data.receipts.filter((r) => r.asnId === a.id);
    const qcDone = receipts.reduce((n, r) => n + r.qcDone, 0);
    const qcTotal = receipts.reduce((n, r) => n + r.qty, 0);
    const allTasks = data.putaway.filter(
      (t) =>
        t.status !== "cancelled" &&
        receipts.some((r) => r.skuId === t.skuId && r.lotNo === t.lotNo),
    );
    const putDone = allTasks.filter((t) => t.status === "completed").length;
    const putTotal = allTasks.length;
    const pendingQc = pendingQcLots(a, data).length;

    if (a.putawayApproved || (putTotal > 0 && putDone === putTotal && a.qcApproved)) {
      return { value: putTotal || exp, max: putTotal || exp, label: tr("เข้าคลังครบ", "In stock") };
    }
    if (a.qcApproved && putTotal > 0) {
      return {
        value: putDone,
        max: Math.max(putTotal, 1),
        label: tr(`สแกน ${putDone}/${putTotal}`, `Scan ${putDone}/${putTotal}`),
      };
    }
    if (qcTotal > 0) {
      return {
        value: qcDone,
        max: Math.max(qcTotal, 1),
        label: tr(
          `QC ${qcDone}/${qcTotal}${pendingQc ? ` · รอ ${pendingQc}` : ""}`,
          `QC ${qcDone}/${qcTotal}${pendingQc ? ` · ${pendingQc} left` : ""}`,
        ),
      };
    }
    return {
      value: 0,
      max: Math.max(exp, 1),
      label: tr(`ตาม PO ${exp} ชิ้น`, `PO ${exp} pcs`),
    };
  };

  const cols: Column<Asn>[] = [
    {
      key: "no",
      header: tr("รหัส ASN", "ASN"),
      cell: (a) => (
        <div>
          <Link
            href={detail(a)}
            onClick={stop}
            className="font-mono font-semibold text-gold-deep underline underline-offset-2"
          >
            {a.asnNo}
          </Link>
          {poNo(a) ? <div className="font-mono text-[11px] text-muted">{poNo(a)}</div> : null}
        </div>
      ),
    },
    { key: "sup", header: tr("ซัพพลายเออร์", "Supplier"), cell: supplierName },
    {
      key: "dock",
      header: tr("ประตูรับ", "Dock door"),
      cell: (a) => <span className="font-mono">{a.dockDoor ?? "-"}</span>,
    },
    {
      key: "lines",
      header: tr("รายการ", "Lines"),
      cell: (a) => (
        <span className="tabular-nums text-sm">
          {a.lines.length} {tr("SKU", "SKUs")}
        </span>
      ),
    },
    {
      key: "prog",
      header: tr("ความคืบหน้า", "Progress"),
      cell: (a) => {
        const p = progressOf(a);
        return (
          <div className="w-44">
            <ProgressBar value={p.value} max={p.max} />
            <span className="text-xs tabular-nums text-muted">{p.label}</span>
          </div>
        );
      },
    },
    {
      key: "stage",
      header: tr("ขั้นตอนปัจจุบัน", "Current stage"),
      cell: (a) => {
        const s = stageOf(a, data);
        return (
          <Badge tone={STAGE_BADGE[s].tone} icon={STAGE_BADGE[s].icon}>
            {STAGE_LABEL[s][lang]}
          </Badge>
        );
      },
    },
    {
      key: "act",
      header: tr("การดำเนินการ", "Action"),
      align: "right",
      cell: (a) => (
        <Link href={detail(a)} onClick={stop} className={actionBase}>
          {tr("ดูสถานะสินค้า →", "View item status →")}
        </Link>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={tr("สถานะสินค้า (ASN)", "Item status (ASN)")}
        subtitle={tr(
          "กดแถวเพื่อดูสถานะของสินค้าแต่ละชิ้น – ว่าถึง QC หรือสแกนเข้าคลังแล้วหรือยัง",
          "Click a row to see each item's status - QC or warehouse scan.",
        )}
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input
          className="min-w-64 flex-1"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tr(
            "ค้นหาเลขที่ ASN, ซัพพลายเออร์ หรือ PO...",
            "Search ASN, supplier or PO...",
          )}
          aria-label={tr("ค้นหา", "Search")}
        />
        <Select
          value={stage}
          onChange={(e) => setStage(e.target.value as Stage | "all")}
          aria-label={tr("กรองขั้นตอน", "Filter by stage")}
        >
          <option value="all">{tr("ทุกขั้นตอน", "All stages")}</option>
          {STAGE_ORDER.map((s) => (
            <option key={s} value={s}>
              {STAGE_LABEL[s][lang]}
            </option>
          ))}
        </Select>
      </div>
      <Tabs
        tabs={[
          {
            key: "open" as const,
            label: tr("ที่ยังเปิดอยู่", "Open"),
            count: data.asns.filter(isOpen).length,
          },
          {
            key: "all" as const,
            label: tr("ทั้งหมด", "All"),
            count: data.asns.length,
          },
        ]}
        value={tab}
        onChange={setTab}
      />
      <DataTable
        columns={cols}
        rows={rows}
        rowKey={(a) => a.id}
        onRowClick={(a) => router.push(detail(a))}
        empty={tr("ไม่พบ ASN ที่ตรงเงื่อนไข", "No matching ASNs")}
      />
    </div>
  );
}
