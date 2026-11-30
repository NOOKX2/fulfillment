"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ProgressBar } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Input } from "@/components/ui/form";
import { Tabs } from "@/components/ui/Tabs";
import type { Asn } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { useWms } from "@/lib/store/store";
import { asnProgress, filterAsnRows, type TabState } from "./putawayLogic";

/** "By ASN" board: ASNs that passed QC, awaiting or finished with putaway. */
export function AsnBoard() {
  const { tr, l } = useT();
  const router = useRouter();
  const data = useWms((s) => s.data);
  const [tab, setTab] = useState<TabState>("open");
  const [q, setQ] = useState("");

  const rows = useMemo(() => filterAsnRows(data, tab, q, l), [data, tab, q, l]);

  const cols: Column<Asn>[] = [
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
        const { total, done } = asnProgress(data, a);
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

  return (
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
        value={tab}
        onChange={setTab}
      />
      <div className="mb-4">
        <Input
          className="max-w-md"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tr("ค้นหา ASN, ใบ PO, ซัพพลายเออร์...", "Search ASN, PO, supplier...")}
        />
      </div>
      <DataTable
        dense
        columns={cols}
        rows={rows}
        rowKey={(a) => a.id}
        onRowClick={(a) => router.push(`/console/putaway/asn/${a.id}`)}
        empty={
          tab === "open"
            ? tr("ยังไม่มี ASN รอเข้าคลัง — อนุมัติ QC ก่อน", "No ASNs awaiting putaway — approve QC first")
            : tr("ยังไม่มี ASN ที่เข้าคลังครบ", "No fully put-away ASNs yet")
        }
      />
    </>
  );
}
