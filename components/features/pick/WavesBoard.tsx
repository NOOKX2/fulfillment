"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CarrierLogo } from "@/components/features/shipping/CarrierLogo";
import { Badge, StatusPill } from "@/components/ui/Badge";
import { EmptyState, PageHeader, ProgressBar } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Input, Select } from "@/components/ui/form";
import { Tabs } from "@/components/ui/Tabs";
import { localDayMonthHM, localHM, nowISO } from "@/lib/clock";
import { skuLabel } from "@/lib/domain/format";
import { waveOrderPickLists } from "@/lib/domain/pickLists";
import { routeDistance } from "@/lib/domain/routing";
import type { CarrierCode, PickTask, Wave } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";
import { formatDuration, shipUrgency } from "@/components/features/orders/orderUtil";

type TabKey = "live" | "review" | "done" | "all";
type StageKey = "waiting" | "released" | "picking" | "done";

const CARRIERS: CarrierCode[] = ["flash", "jt", "spx", "thaipost"];

function isLive(status: Wave["status"]) {
  return status === "draft" || status === "released" || status === "picking";
}

function isDone(status: Wave["status"]) {
  return status === "picked" || status === "closed";
}

function orderPicked(status: string) {
  return status !== "in_wave" && status !== "picking";
}

export function WavesBoard() {
  const { tr, lang, st } = useT();
  const data = useWms((s) => s.data);
  const [now] = useState(() => nowISO());
  const [tab, setTab] = useState<TabKey>("live");
  const [stage, setStage] = useState<StageKey | null>(null);
  const [carrier, setCarrier] = useState<CarrierCode | "">("");
  const [q, setQ] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    actions.ensureReleasedWaves();
  }, []);

  const waves = useMemo(
    () => [...data.waves].filter((w) => w.status !== "cancelled").sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [data.waves],
  );

  const seqOf = (binId: string) => data.bins.find((b) => b.id === binId)?.pickSeq ?? 0;

  const waveMeta = (w: Wave) => {
    const tasks = data.pickTasks.filter((t) => t.waveId === w.id).sort((a, b) => a.seq - b.seq);
    const orders = w.orderIds.map((id) => data.orders.find((o) => o.id === id)).filter((o): o is NonNullable<typeof o> => !!o);
    const shorts = tasks.filter((t) => t.status === "short");
    const pendingStops = tasks.filter((t) => t.status === "pending").length;
    const doneStops = tasks.length - pendingStops;
    const pickedOrders = orders.filter((o) => orderPicked(o.status)).length;
    const overdue = orders.filter((o) => shipUrgency(o, now).level === "overdue").length;
    const soon = orders.filter((o) => shipUrgency(o, now).level === "soon").length;
    const needsReview = shorts.length > 0 || overdue > 0 || w.status === "draft";
    return { tasks, orders, shorts, pendingStops, doneStops, pickedOrders, overdue, soon, needsReview };
  };

  const waveStatusLabel = (status: Wave["status"]) => {
    if (status === "released") return tr("รอหยิบ", "Waiting to pick");
    if (status === "picked") return tr("หยิบครบ", "Picked");
    if (status === "closed") return tr("ปิดรอบแล้ว", "Closed");
    if (status === "picking") return tr("กำลังหยิบ", "Picking");
    if (status === "draft") return tr("ร่าง", "Draft");
    return st(status);
  };

  const reviewReason = (w: Wave) => {
    const m = waveMeta(w);
    const parts = [
      m.shorts.length > 0 ? `${tr("ของขาด", "Short")} ${m.shorts.length}` : "",
      m.overdue > 0 ? `${tr("เลยกำหนด", "Overdue")} ${m.overdue}` : "",
      w.status === "draft" ? tr("ยังเป็นร่าง", "Still draft") : "",
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(" · ") : "—";
  };

  const readyWaiting = data.orders.filter(
    (o) => (o.status === "paid_reserved" || o.status === "allocated") && !o.waveId,
  );
  const liveWaves = waves.filter((w) => isLive(w.status));
  const waitingToPick = waves.filter((w) => w.status === "released" || w.status === "draft");
  const pickingWaves = waves.filter((w) => w.status === "picking");
  const reviewWaves = waves.filter((w) => waveMeta(w).needsReview);
  const doneWaves = waves.filter((w) => isDone(w.status));
  const pickingOrders = data.orders.filter((o) => o.status === "in_wave" || o.status === "picking").length;

  const needle = q.trim().toLowerCase();
  const visible = waves.filter((w) => {
    if (stage === "released" && w.status !== "released" && w.status !== "draft") return false;
    if (stage === "picking" && w.status !== "picking") return false;
    if (stage === "done" && !isDone(w.status)) return false;
    if (stage === "waiting") return false;
    if (!stage && tab === "live" && !isLive(w.status)) return false;
    if (tab === "review" && !waveMeta(w).needsReview) return false;
    if (!stage && tab === "done" && !isDone(w.status)) return false;
    if (stage && tab === "done" && !isDone(w.status)) return false;
    if (stage && tab === "live" && !isLive(w.status) && stage !== "done") return false;
    if (carrier && w.carrier !== carrier) return false;
    if (!needle) return true;
    const hay = [
      w.name,
      w.carrier ?? "",
      w.carrier ? st(w.carrier) : "",
      st(w.strategy),
      waveStatusLabel(w.status),
      ...w.orderIds.map((id) => data.orders.find((o) => o.id === id)?.channelOrderNo ?? ""),
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(needle);
  });

  const selected = visible.find((w) => w.id === selectedId) ?? null;
  const selectedMeta = selected ? waveMeta(selected) : null;
  const lists = selected ? waveOrderPickLists(data, selected.orderIds, lang) : [];

  const chooseStage = (next: StageKey) => {
    setSelectedId(null);
    if (stage === next) {
      setStage(null);
      setTab("live");
      return;
    }
    setStage(next);
    if (next === "done") setTab("done");
    else if (next === "waiting") setTab("all");
    else setTab("live");
  };

  const waveCols: Column<Wave>[] = [
    {
      key: "name",
      header: tr("รอบ", "Wave"),
      cell: (w) => (
        <button
          type="button"
          className="font-semibold text-gold-deep underline"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedId(w.id);
          }}
        >
          {w.name}
        </button>
      ),
    },
    {
      key: "carrier",
      header: tr("ขนส่ง", "Carrier"),
      cell: (w) =>
        w.carrier ? (
          <span className="inline-flex items-center gap-2">
            <CarrierLogo code={w.carrier} size={28} />
            <span>{st(w.carrier)}</span>
          </span>
        ) : (
          "—"
        ),
    },
    { key: "strategy", header: tr("ประเภท", "Type"), cell: (w) => st(w.strategy) },
    {
      key: "orders",
      header: tr("ออเดอร์", "Orders"),
      align: "right",
      cell: (w) => {
        const m = waveMeta(w);
        return `${m.pickedOrders}/${m.orders.length}`;
      },
    },
    {
      key: "progress",
      header: tr("ความคืบหน้า", "Progress"),
      cell: (w) => {
        const m = waveMeta(w);
        return (
          <div className="min-w-28">
            <ProgressBar value={m.doneStops} max={Math.max(m.tasks.length, 1)} />
            <div className="mt-1 text-xs tabular-nums text-muted">
              {m.doneStops}/{m.tasks.length || 0} {tr("จุด", "stops")}
            </div>
          </div>
        );
      },
    },
    {
      key: "status",
      header: tr("สถานะ", "Status"),
      cell: (w) => <StatusPill status={w.status} label={waveStatusLabel(w.status)} />,
    },
    {
      key: "review",
      header: tr("ต้องตรวจ", "Review"),
      cell: (w) =>
        waveMeta(w).needsReview ? (
          <Badge tone="outline" icon="!">
            {reviewReason(w)}
          </Badge>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
  ];

  const taskCols: Column<PickTask>[] = [
    { key: "seq", header: tr("ลำดับ", "Seq"), align: "right", cell: (t) => t.seq },
    {
      key: "bin",
      header: tr("ตำแหน่ง", "Location"),
      cell: (t) => <span className="font-mono text-xs">{data.bins.find((b) => b.id === t.binId)?.path}</span>,
    },
    { key: "sku", header: tr("สินค้า", "SKU"), cell: (t) => skuLabel(data.skus.find((k) => k.id === t.skuId), lang) },
    { key: "qty", header: tr("หยิบแล้ว", "Picked"), align: "right", cell: (t) => `${t.pickedQty} / ${t.qty}` },
    { key: "st", header: tr("สถานะ", "Status"), cell: (t) => <StatusPill status={t.status} /> },
  ];

  const steps: { key: StageKey; label: string; value: number; unit: string }[] = [
    { key: "waiting", label: tr("รอจัดรอบ", "Waiting to wave"), value: readyWaiting.length, unit: tr("ออเดอร์", "orders") },
    { key: "released", label: tr("รอหยิบ", "Waiting to pick"), value: waitingToPick.length, unit: tr("รอบ", "waves") },
    { key: "picking", label: tr("กำลังหยิบ", "Picking"), value: pickingWaves.length, unit: tr("รอบ", "waves") },
    { key: "done", label: tr("หยิบครบแล้ว", "Picked"), value: doneWaves.length, unit: tr("รอบ", "waves") },
  ];

  const routeNow =
    selected && selectedMeta && selected.status !== "draft" && selectedMeta.tasks.length > 0
      ? routeDistance(selectedMeta.tasks.map((t) => seqOf(t.binId)))
      : null;
  const routeByOrder =
    selected && selectedMeta
      ? routeDistance(
          data.allocations
            .filter((a) => selected.orderIds.includes(a.orderId) && a.status !== "cancelled")
            .map((a) => seqOf(a.binId)),
        )
      : null;

  return (
    <div className="min-w-0 space-y-5">
      <PageHeader
        title={tr("ภาพรวมรอบหยิบ", "Wave overview")}
        subtitle={tr(
          "ระบบจัดรอบให้อัตโนมัติ พนักงานหยิบที่หน้างาน หน้านี้ใช้ตรวจความคืบหน้า ของขาด และออเดอร์ที่ต้องส่งก่อน",
          "Waves are built automatically. Floor staff pick; this page is for reviewing progress, shorts, and orders due soon.",
        )}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/pack"
              className="inline-flex min-h-11 items-center rounded-control border border-ink px-4 text-sm font-semibold text-ink hover:bg-silver"
            >
              {tr("ไปภาพรวมแพ็ก", "Pack overview")}
            </Link>
            <Link
              href="/staff/pick"
              className="inline-flex min-h-11 items-center rounded-control bg-gold px-4 text-sm font-semibold text-ink"
            >
              {tr("ดูหน้างานหยิบ", "Open floor pick")}
            </Link>
          </div>
        }
      />

      <p className="text-sm text-ink">
        {tr("ตอนนี้มี", "There are")}{" "}
        <strong className="tabular-nums">{waitingToPick.length}</strong> {tr("รอบที่รอหยิบ", "waves waiting to pick")}
        {" · "}
        <strong className="tabular-nums">{pickingOrders}</strong> {tr("ออเดอร์ที่ยังอยู่ในรอบ", "orders still in waves")}
        {" · "}
        <strong className={`tabular-nums ${reviewWaves.length > 0 ? "text-danger" : ""}`}>{reviewWaves.length}</strong>{" "}
        {tr("รายการที่ต้องตรวจ", "items to review")}
      </p>

      <ol className="flex flex-col gap-2 md:flex-row md:items-stretch">
        {steps.map((step, i) => {
          const active = stage === step.key;
          return (
            <li key={step.key} className="flex min-w-0 flex-1 items-center gap-2">
              <button
                type="button"
                aria-pressed={active}
                onClick={() => chooseStage(step.key)}
                className={`min-h-11 w-full rounded-lg border px-3 py-2 text-left ${
                  active ? "border-gold bg-gold/15" : "border-silver-metal bg-white hover:border-ink"
                }`}
              >
                <span className="block text-xs font-semibold text-muted">
                  {i + 1}. {step.label}
                </span>
                <span className="mt-0.5 block text-lg font-bold tabular-nums">
                  {step.value} <span className="text-sm font-semibold text-muted">{step.unit}</span>
                </span>
              </button>
              {i < steps.length - 1 ? (
                <span aria-hidden className="hidden text-muted md:inline">
                  →
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>

      {stage === "waiting" || (stage === null && readyWaiting.length > 0) ? (
        <section>
          <h2 className="mb-2 text-sm font-semibold">
            {tr("ออเดอร์ที่ระบบจะจัดรอบให้", "Orders waiting to be waved")} ({readyWaiting.length})
          </h2>
          {readyWaiting.length === 0 ? (
            <EmptyState>{tr("ไม่มีออเดอร์ที่รอจัดรอบ", "No orders are waiting to be waved.")}</EmptyState>
          ) : (
            <ul className="divide-y divide-silver rounded-lg border border-silver-metal bg-white">
              {readyWaiting.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                  <Link href={`/admin/orders/${o.id}`} className="font-mono font-semibold text-gold-deep underline">
                    {o.channelOrderNo}
                  </Link>
                  <span className="text-muted">{st(o.carrier)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {stage === "waiting" ? null : (
        <section className="min-w-0 space-y-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <h2 className="text-base font-semibold">{tr("รายการรอบหยิบ", "Wave list")}</h2>
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
              <Select
                className="sm:w-48"
                value={carrier}
                onChange={(e) => setCarrier(e.target.value as CarrierCode | "")}
                aria-label={tr("กรองตามขนส่ง", "Filter by carrier")}
              >
                <option value="">{tr("ขนส่งทั้งหมด", "All carriers")}</option>
                {CARRIERS.map((code) => (
                  <option key={code} value={code}>
                    {st(code)}
                  </option>
                ))}
              </Select>
              <Input
                className="sm:w-72"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={tr("ค้นหารอบ ออเดอร์ หรือขนส่ง", "Search wave, order, or carrier")}
                aria-label={tr("ค้นหารอบหยิบ", "Search waves")}
              />
            </div>
          </div>

          <Tabs
            tabs={[
              { key: "live" as const, label: tr("กำลังดำเนินการ", "In progress"), count: liveWaves.length },
              { key: "review" as const, label: tr("ควรตรวจ", "Review"), count: reviewWaves.length },
              { key: "done" as const, label: tr("เสร็จแล้ว", "Done"), count: doneWaves.length },
              { key: "all" as const, label: tr("ทั้งหมด", "All"), count: waves.length },
            ]}
            value={tab}
            onChange={(next) => {
              setTab(next);
              setStage(null);
              setSelectedId(null);
            }}
          />

          {visible.length === 0 ? (
            <EmptyState>
              {waves.length === 0
                ? tr("ยังไม่มีรอบหยิบ ระบบจะสร้างเมื่อมีออเดอร์ที่ล็อกสต็อกแล้ว", "No waves yet. They appear when reserved orders are ready.")
                : tr("ไม่พบรอบที่ตรงกับตัวกรอง", "No waves match this filter.")}
            </EmptyState>
          ) : (
            <DataTable
              columns={waveCols}
              rows={visible}
              rowKey={(w) => w.id}
              onRowClick={(w) => setSelectedId(w.id)}
              rowClassName={(w) => (selected?.id === w.id ? "bg-gold/20" : undefined)}
            />
          )}
        </section>
      )}

      {selected && selectedMeta ? (
        <section className="min-w-0 space-y-4 rounded-lg border border-silver-metal bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold">
                  {tr("รายละเอียด", "Details")} {selected.name}
                </h2>
                <StatusPill status={selected.status} label={waveStatusLabel(selected.status)} />
              </div>
              <p className="mt-1 text-sm text-muted">
                {st(selected.strategy)}
                {selected.carrier ? ` · ${st(selected.carrier)}` : ""}
                {selected.cutoffAt ? ` · ${tr("ตัดรอบ", "Cutoff")} ${localHM(selected.cutoffAt)}` : ""}
                {" · "}
                {tr("สร้างเมื่อ", "Created")} {localDayMonthHM(selected.createdAt, lang)}
              </p>
              <p className="mt-2 text-sm">
                {selected.orderIds.length} {tr("ออเดอร์", "orders")}
                {" · "}
                {tr("หยิบแล้ว", "Picked")} {selectedMeta.pickedOrders}/{selectedMeta.orders.length}
                {" · "}
                {tr("จุดหยิบเสร็จ", "Stops done")} {selectedMeta.doneStops}/{selectedMeta.tasks.length || 0}
                {" · "}
                {tr("ของขาด", "Shorts")} {selectedMeta.shorts.length}
                {" · "}
                {tr("เลยกำหนดส่ง", "Overdue")} {selectedMeta.overdue}
                {selectedMeta.soon > 0 ? ` · ${tr("ใกล้กำหนด", "Due soon")} ${selectedMeta.soon}` : ""}
              </p>
              {routeNow !== null && routeByOrder !== null ? (
                <p className="mt-1 text-sm text-muted">
                  {tr(
                    `เส้นทางหยิบรวมยาว ${routeNow} ถ้าหยิบแยกตามออเดอร์จะยาว ${routeByOrder}`,
                    `Batched route length is ${routeNow}; picking each order separately would be ${routeByOrder}.`,
                  )}
                </p>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              {selected.carrier ? <CarrierLogo code={selected.carrier} size={40} /> : null}
              <button
                type="button"
                className="min-h-11 rounded-control border border-ink px-3 text-sm font-semibold"
                onClick={() => setSelectedId(null)}
              >
                {tr("ปิดรายละเอียด", "Close details")}
              </button>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold">{tr("ออเดอร์ในรอบนี้", "Orders in this wave")}</h3>
            <ul className="divide-y divide-silver rounded-lg border border-silver-metal">
              {lists.map(({ order, lines, totalQty }) => {
                const u = shipUrgency(order, now);
                return (
                  <li key={order.id} className="px-3 py-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <Link href={`/admin/orders/${order.id}`} className="font-mono text-sm font-semibold text-gold-deep underline">
                          {order.channelOrderNo}
                        </Link>
                        <div className="text-xs text-muted">
                          {order.buyerName} · {st(order.channel)} · {lines.length} {tr("รายการ", "lines")} · {totalQty}{" "}
                          {tr("ชิ้น", "pcs")}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {u.level === "overdue" ? (
                          <Badge tone="danger" icon="⚠">
                            {tr(`เกิน ${formatDuration(u.minutes, tr)}`, `${formatDuration(u.minutes, tr)} late`)}
                          </Badge>
                        ) : u.level === "soon" ? (
                          <Badge tone="accent" icon="◔">
                            {tr(`เหลือ ${formatDuration(u.minutes, tr)}`, `${formatDuration(u.minutes, tr)} left`)}
                          </Badge>
                        ) : null}
                        <StatusPill status={order.status} />
                      </div>
                    </div>
                    <ul className="mt-2 space-y-1">
                      {lines.map((ln) => (
                        <li key={`${ln.skuId}|${ln.binId ?? ""}`} className="flex items-start justify-between gap-2 text-sm">
                          <span>
                            <span className="font-mono text-xs font-bold text-gold-deep">
                              {ln.binPath ?? tr("ยังไม่ระบุตำแหน่ง", "Location pending")}
                            </span>
                            <span className="ml-2">{ln.label}</span>
                          </span>
                          <span className="font-semibold tabular-nums">×{ln.qty}</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ul>
          </div>

          {selectedMeta.shorts.length > 0 ? (
            <div className="rounded-lg border border-danger/40 bg-danger/5 p-3">
              <h3 className="mb-2 text-sm font-semibold">{tr("จุดที่ของขาด", "Short pick stops")}</h3>
              <ul className="space-y-1 text-sm">
                {selectedMeta.shorts.map((t) => (
                  <li key={t.id}>
                    <span className="font-mono text-xs">{data.bins.find((b) => b.id === t.binId)?.path}</span>
                    {" · "}
                    {skuLabel(data.skus.find((k) => k.id === t.skuId), lang)}
                    {t.shortReason ? ` — ${t.shortReason}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {selected.status !== "draft" ? (
            <div>
              <h3 className="mb-2 text-sm font-semibold">{tr("ลำดับจุดหยิบของพนักงาน", "Picker stop order")}</h3>
              <DataTable
                dense
                columns={taskCols}
                rows={selectedMeta.tasks}
                rowKey={(t) => t.id}
                empty={tr("ยังไม่มีจุดหยิบ", "No pick stops")}
              />
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
