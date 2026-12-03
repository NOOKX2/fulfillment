"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge, StatusPill } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Tabs } from "@/components/ui/Tabs";
import { localDayMonthHM, nowISO } from "@/lib/clock";
import type { CarrierCode, Channel, Order, OrderStatus } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";
import { formatDuration, listFulfillmentStatus, needsAttention, nextAction, shipUrgency } from "./orderUtil";

type TabKey = "all" | "attention" | "payment" | "stock" | "ready" | "process" | "done" | "cancelled";

const GROUPS: Record<Exclude<TabKey, "all" | "attention">, OrderStatus[]> = {
  payment: ["awaiting_payment"],
  stock: ["awaiting_stock"],
  ready: ["paid_reserved"],
  process: ["allocated", "in_wave", "picking", "picked", "packing", "packed", "ready_to_ship"],
  done: ["handed_over", "return_in_progress", "returned"],
  cancelled: ["cancelled"],
};

const CHANNELS: Channel[] = ["shopee", "lazada", "tiktok", "website"];
const CARRIERS: CarrierCode[] = ["flash", "jt", "spx", "thaipost"];

const field =
  "min-h-11 rounded-control border border-ink bg-white px-3 text-sm text-ink placeholder:text-muted";

const orderTotal = (o: Order) => o.lines.reduce((n, l) => n + l.qty * l.unitPrice, 0);

export function OrdersList() {
  const { tr, st, lang, l } = useT();
  const router = useRouter();
  const data = useWms((s) => s.data);
  // Captured once on mount (client-only view); never read the clock during render.
  const [now] = useState(() => nowISO());
  const [tab, setTab] = useState<TabKey>("all");
  const [query, setQuery] = useState("");
  const [channel, setChannel] = useState<Channel | "">("");
  const [carrier, setCarrier] = useState<CarrierCode | "">("");
  const [dueOnly, setDueOnly] = useState(false);

  const urgencyOf = (o: Order) => shipUrgency(o, now);

  const counts = useMemo(() => {
    const c: Record<TabKey, number> = { all: data.orders.length, attention: 0, payment: 0, stock: 0, ready: 0, process: 0, done: 0, cancelled: 0 };
    for (const o of data.orders) {
      if (needsAttention(o, shipUrgency(o, now))) c.attention++;
      for (const [k, v] of Object.entries(GROUPS)) if (v.includes(o.status)) c[k as TabKey]++;
    }
    return c;
  }, [data.orders, now]);

  const q = query.trim().toLowerCase();
  const rows = data.orders
    .filter((o) => {
      if (tab === "attention") {
        if (!needsAttention(o, urgencyOf(o))) return false;
      } else if (tab !== "all" && !GROUPS[tab].includes(o.status)) return false;
      if (channel && o.channel !== channel) return false;
      if (carrier && o.carrier !== carrier) return false;
      if (dueOnly && urgencyOf(o).level === "none") return false;
      if (q && ![o.channelOrderNo, o.buyerName, o.phone].some((v) => v.toLowerCase().includes(q))) return false;
      return true;
    })
    .sort((a, b) => {
      // Open + soonest ship-by first inside attention view; otherwise newest first.
      if (tab === "attention") return a.shipBy < b.shipBy ? -1 : a.shipBy > b.shipBy ? 1 : 0;
      return a.createdAt === b.createdAt ? b.id.localeCompare(a.id) : a.createdAt < b.createdAt ? 1 : -1;
    });

  const filtersActive = !!(q || channel || carrier || dueOnly);
  const clearFilters = () => {
    setQuery("");
    setChannel("");
    setCarrier("");
    setDueOnly(false);
  };

  const cols: Column<Order>[] = [
    {
      key: "no",
      header: tr("ออเดอร์", "Order"),
      cell: (o) => (
        <div>
          <div className="font-mono text-xs font-semibold text-gold-deep">{o.channelOrderNo}</div>
          <div className="text-xs text-muted">{st(o.channel)}</div>
        </div>
      ),
    },
    {
      key: "buyer",
      header: tr("ผู้ซื้อ", "Buyer"),
      cell: (o) => (
        <div>
          <div>{o.buyerName}</div>
          <div className="text-xs text-muted">{o.phone}</div>
        </div>
      ),
    },
    { key: "items", header: tr("ชิ้น", "Items"), align: "right", cell: (o) => o.lines.reduce((n, l) => n + l.qty, 0) },
    {
      key: "total",
      header: tr("ยอดรวม", "Total"),
      align: "right",
      cell: (o) => (
        <div className="tabular-nums">
          ฿{orderTotal(o).toLocaleString()}
          {o.codAmount ? <div className="text-xs text-muted">COD ฿{o.codAmount.toLocaleString()}</div> : null}
        </div>
      ),
    },
    { key: "car", header: tr("ขนส่ง", "Carrier"), cell: (o) => st(o.carrier) },
    {
      key: "by",
      header: tr("วันที่ส่ง", "Ship by"),
      cell: (o) => {
        const u = urgencyOf(o);
        return (
          <div>
            <div className="whitespace-nowrap tabular-nums">{localDayMonthHM(o.shipBy, lang)}</div>
            {u.level === "overdue" ? (
              <Badge tone="danger" icon="⚠">
                {tr(`เกิน ${formatDuration(u.minutes, tr)}`, `${formatDuration(u.minutes, tr)} late`)}
              </Badge>
            ) : u.level === "soon" ? (
              <Badge tone="accent" icon="◔">
                {tr(`เหลือ ${formatDuration(u.minutes, tr)}`, `${formatDuration(u.minutes, tr)} left`)}
              </Badge>
            ) : null}
          </div>
        );
      },
    },
    { key: "pay", header: tr("ชำระเงิน", "Payment"), cell: (o) => <StatusPill status={o.paymentStatus} /> },
    {
      key: "st",
      header: tr("สถานะ", "Status"),
      cell: (o) => {
        const fs = listFulfillmentStatus(o.status);
        return (
          <div className="space-y-1">
            <StatusPill status={fs.status} label={fs.label ? l(fs.label) : undefined} />
            {o.waveId && fs.status === "packing" ? (
              <div onClick={(e) => e.stopPropagation()}>
                <Link href="/admin/waves" className="text-xs text-gold-deep underline">
                  {data.waves.find((w) => w.id === o.waveId)?.name ?? o.waveId}
                </Link>
              </div>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "do",
      header: "",
      cell: (o) => {
        const na = nextAction(o.status);
        return (
          <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
            {na === "markPaid" ? (
              <Button size="sm" onClick={() => actions.markPaid(o.id)}>
                {tr("รับชำระ", "Mark paid")}
              </Button>
            ) : null}
            {na === "retry" ? (
              <Button size="sm" variant="secondary" onClick={() => actions.retryOrder(o.id)}>
                ↻ {tr("ลองใหม่", "Retry")}
              </Button>
            ) : null}
            {na === "allocate" ? (
              <Button size="sm" onClick={() => actions.allocate(o.id)}>
                {tr("จัดสรรล็อต", "Allocate")}
              </Button>
            ) : null}
          </div>
        );
      },
    },
  ];

  const tabs: { key: TabKey; label: string }[] = [
    { key: "all", label: tr("ทั้งหมด", "All") },
    { key: "attention", label: tr("ต้องจัดการ", "Needs attention") },
    { key: "payment", label: tr("รอชำระ", "Awaiting payment") },
    { key: "stock", label: tr("รอสต็อก", "Awaiting stock") },
    { key: "ready", label: tr("ล็อกแล้ว", "Reserved") },
    { key: "process", label: tr("กำลังดำเนินการ", "In process") },
    { key: "done", label: tr("ส่งมอบ/คืน", "Shipped / returned") },
    { key: "cancelled", label: tr("ยกเลิก", "Cancelled") },
  ];

  return (
    <div>
      <PageHeader
        title={tr("คำสั่งซื้อ", "Orders")}
        subtitle={tr(
          "ดึงออเดอร์จาก Shopee / Lazada / TikTok / เว็บไซต์ (จำลอง) ออเดอร์ที่ชำระแล้วจะล็อกสต็อกทันทีแบบทั้งหมดหรือไม่เลย จากนั้นจัดสรรล็อตแบบ FIFO/FEFO",
          "Pull orders from Shopee / Lazada / TikTok / website (simulated). Paid orders lock stock all-or-nothing, then lots are allocated FIFO/FEFO.",
        )}
        actions={
          <>
            <Badge tone="dashed">{tr("จำลอง", "Simulated")}</Badge>
            <Button onClick={() => actions.syncOrders(3)}>⇣ {tr("ดึงออเดอร์ใหม่ 3 รายการ", "Pull 3 new orders")}</Button>
          </>
        }
      />

      <Tabs tabs={tabs.map((t) => ({ ...t, count: counts[t.key] }))} value={tab} onChange={setTab} />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tr("ค้นหาเลขออเดอร์ / ชื่อ / เบอร์โทร", "Search order no. / name / phone")}
          aria-label={tr("ค้นหาออเดอร์", "Search orders")}
          className={`${field} w-72`}
        />
        <select
          value={channel}
          onChange={(e) => setChannel(e.target.value as Channel | "")}
          aria-label={tr("ช่องทาง", "Channel")}
          className={field}
        >
          <option value="">{tr("ทุกช่องทาง", "All channels")}</option>
          {CHANNELS.map((c) => (
            <option key={c} value={c}>
              {st(c)}
            </option>
          ))}
        </select>
        <select
          value={carrier}
          onChange={(e) => setCarrier(e.target.value as CarrierCode | "")}
          aria-label={tr("ขนส่ง", "Carrier")}
          className={field}
        >
          <option value="">{tr("ทุกขนส่ง", "All carriers")}</option>
          {CARRIERS.map((c) => (
            <option key={c} value={c}>
              {st(c)}
            </option>
          ))}
        </select>
        <Button
          size="sm"
          variant={dueOnly ? "primary" : "secondary"}
          aria-pressed={dueOnly}
          onClick={() => setDueOnly((v) => !v)}
        >
          ◔ {tr("ใกล้/เลยกำหนดส่ง", "Due soon / late")}
        </Button>
        {filtersActive ? (
          <Button size="sm" variant="ghost" onClick={clearFilters}>
            ✕ {tr("ล้างตัวกรอง", "Clear filters")}
          </Button>
        ) : null}
        <span className="ml-auto text-sm text-muted" aria-live="polite">
          {tr(`แสดง ${rows.length} จาก ${data.orders.length} รายการ`, `Showing ${rows.length} of ${data.orders.length}`)}
        </span>
      </div>

      <DataTable
        dense
        columns={cols}
        rows={rows}
        rowKey={(o) => o.id}
        empty={
          filtersActive
            ? tr("ไม่พบออเดอร์ที่ตรงกับตัวกรอง", "No orders match the filters")
            : tr("ไม่มีออเดอร์ในหมวดนี้", "No orders here")
        }
        onRowClick={(o) => router.push(`/admin/orders/${o.id}`)}
        rowClassName={(o) => {
          const u = urgencyOf(o);
          if (u.level === "overdue") return "!bg-danger/10 shadow-[inset_4px_0_0_var(--color-danger)]";
          if (u.level === "soon") return "shadow-[inset_4px_0_0_var(--color-gold)]";
          return undefined;
        }}
      />
    </div>
  );
}
