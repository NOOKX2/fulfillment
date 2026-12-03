"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { PageHeader, ProgressBar } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Input } from "@/components/ui/form";
import { Tabs } from "@/components/ui/Tabs";
import { asnTotals, pendingQcLots } from "@/lib/domain/inboundStage";
import type { Asn } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { useWms } from "@/lib/store/store";

type Tab = "open" | "done";

function qcPhase(
  a: Asn,
  receiptCount: number,
  pending: number,
  counted: boolean,
): "awaiting" | "counting" | "inspecting" | "ready" {
  if (receiptCount === 0) return "awaiting";
  if (!counted) return "counting";
  if (pending > 0) return "inspecting";
  return "ready";
}

/** Single inbound QC board: ASN + PO + status. Approve happens on the ASN detail page. */
export function ConsoleQc() {
  const { tr, l } = useT();
  const router = useRouter();
  const data = useWms((s) => s.data);
  const [tab, setTab] = useState<Tab>("open");
  const [q, setQ] = useState("");
  const detail = (a: Asn) =>
    a.qcApproved ? `/admin/putaway/asn/${a.id}` : `/admin/inbound/asn/${a.id}`;
  const stop = (e: React.MouseEvent) => e.stopPropagation();
  const poNo = (a: Asn) => data.pos.find((p) => p.id === a.poId)?.poNo ?? "-";

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return data.asns
      .filter((a) => (tab === "open" ? !a.qcApproved : !!a.qcApproved))
      .filter((a) => {
        if (!needle) return true;
        const po = data.pos.find((p) => p.id === a.poId);
        const sup = data.suppliers.find((s) => s.id === a.supplierId);
        return [a.asnNo, po?.poNo ?? "", sup ? l(sup.name) : ""]
          .join(" ")
          .toLowerCase()
          .includes(needle);
      })
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [data.asns, data.pos, data.suppliers, tab, q, l]);

  const phaseLabel = (a: Asn) => {
    const receipts = data.receipts.filter((r) => r.asnId === a.id);
    const pending = pendingQcLots(a, data).length;
    const { exp, rec } = asnTotals(a);
    const counted =
      rec >= exp ||
      a.status === "closed" ||
      a.status === "closed_with_discrepancy" ||
      a.status === "received";
    if (a.qcApproved) {
      return { text: tr("อนุมัติ QC แล้ว", "QC approved"), tone: "solid" as const };
    }
    const phase = qcPhase(a, receipts.length, pending, counted);
    switch (phase) {
      case "awaiting":
        return { text: tr("มาถึง QC · เช็กใบ PO", "At QC · check PO"), tone: "dashed" as const };
      case "counting":
        return { text: tr("กำลังเตรียมเข้า QC", "Staging into QC"), tone: "accent" as const };
      case "inspecting":
        return { text: tr("กำลังตรวจคุณภาพ", "Inspecting quality"), tone: "outline" as const };
      case "ready":
        return { text: tr("ตรวจครบ กำลังอนุมัติ", "QC complete"), tone: "solid" as const };
    }
  };

  const cols: Column<Asn>[] = [
    {
      key: "asn",
      header: tr("ASN / PO", "ASN / PO"),
      cell: (a) => (
        <div>
          <Link
            href={detail(a)}
            onClick={stop}
            className="font-mono font-semibold text-gold-deep underline underline-offset-2"
          >
            {a.asnNo}
          </Link>
          <div className="font-mono text-[11px] text-muted">
            {tr("ใบ PO", "PO")} {poNo(a)}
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
      key: "dock",
      header: tr("ประตู", "Dock"),
      cell: (a) => <span className="font-mono">{a.dockDoor ?? "-"}</span>,
    },
    {
      key: "lines",
      header: tr("รายการ", "Lines"),
      cell: (a) => {
        const { exp } = asnTotals(a);
        return (
          <span className="tabular-nums text-sm">
            {a.lines.length} SKU · {exp} {tr("ชิ้น", "pcs")}
          </span>
        );
      },
    },
    {
      key: "phase",
      header: tr("สถานะ", "Status"),
      cell: (a) => {
        const p = phaseLabel(a);
        return (
          <Badge tone={p.tone} icon="●">
            {p.text}
          </Badge>
        );
      },
    },
    {
      key: "prog",
      header: tr("ความคืบหน้า", "Progress"),
      cell: (a) => {
        const receipts = data.receipts.filter((r) => r.asnId === a.id);
        const total = receipts.reduce((n, r) => n + r.qty, 0);
        const done = receipts.reduce((n, r) => n + r.qcDone, 0);
        const pending = pendingQcLots(a, data).length;
        const { exp } = asnTotals(a);
        if (receipts.length === 0) {
          return (
            <span className="text-xs text-muted">
              {tr("ตามใบ PO", "Per PO")} {exp} {tr("ชิ้น", "pcs")}
            </span>
          );
        }
        return (
          <div className="w-44">
            <ProgressBar value={done} max={Math.max(total, 1)} />
            <span className="text-xs tabular-nums text-muted">
              QC {done}/{total}
              {pending > 0 ? ` · ${pending} ${tr("ล็อตรอ", "lots left")}` : ""}
            </span>
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title={tr("ตรวจคุณภาพ (QC)", "Quality control (QC)")}
        subtitle={tr(
          "ภาพรวมคิว QC (อนุมัติอัตโนมัติเมื่อ PDA ตรวจครบ) · จากนั้นไปที่เมนูสแกนเข้าคลัง",
          "QC queue overview (auto-approved when PDA finishes) · then Warehouse scan",
        )}
        actions={
          <Link href="/admin/putaway" className="text-sm font-semibold text-gold-deep underline underline-offset-2">
            {tr("สแกนเข้าคลัง →", "Warehouse scan →")}
          </Link>
        }
      />

      <Tabs
        tabs={[
          {
            key: "open" as const,
            label: tr("คิว QC", "QC queue"),
            count: data.asns.filter((a) => !a.qcApproved).length,
          },
          {
            key: "done" as const,
            label: tr("อนุมัติ QC แล้ว", "QC approved"),
            count: data.asns.filter((a) => a.qcApproved).length,
          },
        ]}
        value={tab}
        onChange={setTab}
      />

      <div className="mb-4">
        <Input
          className="max-w-md"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tr("ค้นหา ASN, ใบ PO, ซัพพลายเออร์...", "Search ASN, PO, supplier...")}
          aria-label={tr("ค้นหา", "Search")}
        />
      </div>

      <DataTable
        dense
        columns={cols}
        rows={rows}
        rowKey={(a) => a.id}
        onRowClick={(a) => router.push(detail(a))}
        empty={
          tab === "open"
            ? tr("ไม่มี ASN ในคิว QC", "No ASNs in the QC queue")
            : tr("ยังไม่มี ASN ที่อนุมัติ QC", "No QC-approved ASNs yet")
        }
      />
    </div>
  );
}
