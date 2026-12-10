"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CarrierLogo } from "@/components/features/shipping/CarrierLogo";
import { ControlHero, KpiTile, Pipeline, ReviewBanner } from "@/components/features/overview/ControlBits";
import { Badge, StatusPill } from "@/components/ui/Badge";
import { EmptyState, ProgressBar } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Input } from "@/components/ui/form";
import { Tabs } from "@/components/ui/Tabs";
import { localDayMonthHM, localHM, nowISO } from "@/lib/clock";
import { skuLabel } from "@/lib/domain/format";
import { waveOrderPickLists } from "@/lib/domain/pickLists";
import { routeDistance } from "@/lib/domain/routing";
import type { PickTask, Wave } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";
import { formatDuration, shipUrgency } from "@/components/features/orders/orderUtil";

type TabKey = "live" | "review" | "done" | "all";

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

  const readyWaiting = data.orders.filter(
    (o) => (o.status === "paid_reserved" || o.status === "allocated") && !o.waveId,
  );
  const liveWaves = waves.filter((w) => isLive(w.status));
  const pickingWaves = waves.filter((w) => w.status === "picking");
  const reviewWaves = waves.filter((w) => waveMeta(w).needsReview);
  const doneWaves = waves.filter((w) => isDone(w.status));
  const shortCount = data.pickTasks.filter((t) => t.status === "short").length;
  const pickingOrders = data.orders.filter((o) => o.status === "in_wave" || o.status === "picking").length;
  const pickedToday = data.orders.filter((o) => o.status === "picked" || o.status === "packing" || o.status === "packed").length;

  const needle = q.trim().toLowerCase();
  const visible = waves.filter((w) => {
    if (tab === "live" && !isLive(w.status)) return false;
    if (tab === "review" && !waveMeta(w).needsReview) return false;
    if (tab === "done" && !isDone(w.status)) return false;
    if (!needle) return true;
    const hay = [
      w.name,
      w.carrier ?? "",
      st(w.strategy),
      ...w.orderIds.map((id) => data.orders.find((o) => o.id === id)?.channelOrderNo ?? ""),
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(needle);
  });

  const selected = visible.find((w) => w.id === selectedId) ?? visible[0] ?? null;
  const selectedMeta = selected ? waveMeta(selected) : null;
  const lists = selected ? waveOrderPickLists(data, selected.orderIds, lang) : [];

  const taskCols: Column<PickTask>[] = [
    { key: "seq", header: "#", align: "right", cell: (t) => t.seq },
    {
      key: "bin",
      header: tr("ช่อง", "Bin"),
      cell: (t) => <span className="font-mono text-xs">{data.bins.find((b) => b.id === t.binId)?.path}</span>,
    },
    { key: "sku", header: tr("สินค้า", "SKU"), cell: (t) => skuLabel(data.skus.find((k) => k.id === t.skuId), lang) },
    { key: "lot", header: tr("ล็อต", "Lot"), cell: (t) => <span className="font-mono text-xs">{t.lotNo}</span> },
    { key: "qty", header: tr("หยิบ/ต้องหยิบ", "Picked / need"), align: "right", cell: (t) => `${t.pickedQty} / ${t.qty}` },
    { key: "st", header: tr("สถานะ", "Status"), cell: (t) => <StatusPill status={t.status} /> },
  ];

  const byCarrier = (["flash", "jt", "spx", "thaipost"] as const).map((code) => ({
    code,
    count: liveWaves.filter((w) => w.carrier === code).length,
    orders: liveWaves.filter((w) => w.carrier === code).reduce((n, w) => n + w.orderIds.length, 0),
  }));

  return (
    <div className="-m-5 min-w-0 md:-m-6">
      <ControlHero
        kicker={tr("ศูนย์ควบคุม · หยิบสินค้า", "Control tower · Picking")}
        title={tr("ภาพรวมรอบหยิบ", "Wave overview")}
        subtitle={tr(
          "ระบบจัดรอบและปล่อยงานให้อัตโนมัติ พนักงานหยิบบนหน้างาน — แอดมินใช้หน้านี้ตรวจความคืบหน้า ของขาด และออเดอร์ใกล้กำหนดส่ง",
          "Waves are built and released automatically. Floor staff pick; admins review progress, shorts, and orders nearing ship-by.",
        )}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/pack"
              className="inline-flex min-h-11 items-center rounded-control border border-white px-4 text-sm font-semibold text-white hover:bg-white/10"
            >
              {tr("ไปภาพรวมแพ็ก", "Pack overview")} →
            </Link>
            <Link
              href="/staff/pick"
              className="inline-flex min-h-11 items-center rounded-control bg-gold px-4 text-sm font-semibold text-ink"
            >
              {tr("ดูหน้างานหยิบ", "Open floor pick")}
            </Link>
          </div>
        }
      >
        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-3">
            <div className="text-xs text-silver-metal">{tr("รอบที่กำลังเดิน", "Live waves")}</div>
            <div className="text-2xl font-bold tabular-nums">{liveWaves.length}</div>
          </div>
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-3">
            <div className="text-xs text-silver-metal">{tr("กำลังหยิบ", "Picking now")}</div>
            <div className="text-2xl font-bold tabular-nums">{pickingWaves.length}</div>
          </div>
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-3">
            <div className="text-xs text-silver-metal">{tr("ออเดอร์ในรอบ", "Orders in waves")}</div>
            <div className="text-2xl font-bold tabular-nums">{pickingOrders}</div>
          </div>
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-3">
            <div className="text-xs text-silver-metal">{tr("หยิบแล้ว / แพ็ก", "Picked / packing")}</div>
            <div className="text-2xl font-bold tabular-nums">{pickedToday}</div>
          </div>
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-3">
            <div className="text-xs text-silver-metal">{tr("ของขาด", "Short picks")}</div>
            <div className={`text-2xl font-bold tabular-nums ${shortCount > 0 ? "text-gold" : ""}`}>{shortCount}</div>
          </div>
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-3">
            <div className="text-xs text-silver-metal">{tr("รอจัดรอบ", "Waiting to wave")}</div>
            <div className="text-2xl font-bold tabular-nums">{readyWaiting.length}</div>
          </div>
        </div>
      </ControlHero>

      <div className="min-w-0 space-y-5 px-5 py-5 md:px-6">
        <ReviewBanner>
          {tr(
            "โหมดตรวจสอบ: ไม่ต้องสร้างรอบ ปล่อยงาน หรือหยิบบนหน้านี้ ระบบจัดกลุ่มตามประเภทบรรจุและขนส่ง แล้วปล่อยให้พนักงานหยิบ",
            "Review mode: waves are grouped by pack type and carrier, then released for floor picking.",
          )}
        </ReviewBanner>

        <Pipeline
          steps={[
            { label: tr("พร้อมจัดรอบ", "Ready"), value: readyWaiting.length, hint: tr("ล็อกสต็อกแล้ว", "Stock reserved") },
            { label: tr("ปล่อยแล้ว", "Released"), value: waves.filter((w) => w.status === "released").length },
            { label: tr("กำลังหยิบ", "Picking"), value: pickingWaves.length },
            { label: tr("หยิบครบ", "Picked"), value: waves.filter((w) => w.status === "picked").length },
            { label: tr("ปิดรอบแล้ว", "Closed"), value: waves.filter((w) => w.status === "closed").length },
          ]}
        />

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {byCarrier.map((c) => (
            <div key={c.code} className="flex items-center gap-3 rounded-lg border border-silver-metal bg-white px-3 py-3">
              <CarrierLogo code={c.code} size={36} />
              <div>
                <div className="text-sm font-semibold">{st(c.code)}</div>
                <div className="text-xs text-muted">
                  {c.count} {tr("รอบสด", "live waves")} · {c.orders} {tr("ออเดอร์", "orders")}
                </div>
              </div>
            </div>
          ))}
        </div>

        {readyWaiting.length > 0 ? (
          <section className="rounded-lg border border-silver-metal bg-silver/40 p-4">
            <h2 className="mb-2 text-sm font-semibold">
              {tr("ออเดอร์ที่ระบบจะจัดรอบให้", "Orders waiting to be waved")} ({readyWaiting.length})
            </h2>
            <ul className="flex flex-wrap gap-2">
              {readyWaiting.slice(0, 12).map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/admin/orders/${o.id}`}
                    className="inline-flex items-center gap-2 rounded-full border border-silver-metal bg-white px-3 py-1 text-xs font-semibold hover:border-ink"
                  >
                    <span className="font-mono">{o.channelOrderNo}</span>
                    <span className="text-muted">{st(o.carrier)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {reviewWaves.length > 0 ? (
          <section>
            <h2 className="mb-2 text-sm font-semibold">{tr("รายการที่ควรตรวจ", "Needs review")}</h2>
            <ul className="grid gap-2 md:grid-cols-2">
              {reviewWaves.map((w) => {
                const m = waveMeta(w);
                return (
                  <li key={w.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setTab("all");
                        setSelectedId(w.id);
                      }}
                      className="flex w-full items-start justify-between gap-3 rounded-lg border border-silver-metal bg-white px-3 py-3 text-left hover:border-ink"
                    >
                      <span>
                        <span className="font-semibold">{w.name}</span>
                        <span className="mt-1 block text-xs text-muted">
                          {m.shorts.length > 0 ? `${tr("ของขาด", "Short")} ${m.shorts.length} · ` : ""}
                          {m.overdue > 0 ? `${tr("เลยกำหนด", "Overdue")} ${m.overdue} · ` : ""}
                          {w.status === "draft" ? tr("ยังเป็นร่าง", "Still draft") : st(w.status)}
                        </span>
                      </span>
                      <StatusPill status={w.status} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiTile
            label={tr("กำลังดำเนินการ", "In progress")}
            value={liveWaves.length}
            pressed={tab === "live"}
            onClick={() => setTab("live")}
          />
          <KpiTile
            label={tr("ควรตรวจ", "Review")}
            value={reviewWaves.length}
            alert
            pressed={tab === "review"}
            onClick={() => setTab("review")}
          />
          <KpiTile
            label={tr("เสร็จแล้ว", "Done")}
            value={doneWaves.length}
            pressed={tab === "done"}
            onClick={() => setTab("done")}
          />
          <KpiTile label={tr("ทั้งหมด", "All")} value={waves.length} pressed={tab === "all"} onClick={() => setTab("all")} />
        </div>

        <Tabs
          tabs={[
            { key: "live" as const, label: tr("กำลังดำเนินการ", "In progress"), count: liveWaves.length },
            { key: "review" as const, label: tr("ควรตรวจ", "Review"), count: reviewWaves.length },
            { key: "done" as const, label: tr("เสร็จแล้ว", "Done"), count: doneWaves.length },
            { key: "all" as const, label: tr("ทั้งหมด", "All"), count: waves.length },
          ]}
          value={tab}
          onChange={setTab}
        />

        <Input
          className="max-w-md"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tr("ค้นหารอบ ออเดอร์ หรือขนส่ง", "Search wave, order, or carrier")}
          aria-label={tr("ค้นหารอบหยิบ", "Search waves")}
        />

        {visible.length === 0 ? (
          <EmptyState>
            {waves.length === 0
              ? tr("ยังไม่มีรอบหยิบ — ระบบจะสร้างเมื่อมีออเดอร์ที่ล็อกสต็อกแล้ว", "No waves yet — they appear when reserved orders are ready.")
              : tr("ไม่พบรอบที่ตรงกับตัวกรอง", "No waves match this filter.")}
          </EmptyState>
        ) : (
          <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
            <ul className="min-w-0 space-y-2">
              {visible.map((w) => {
                const m = waveMeta(w);
                const active = selected?.id === w.id;
                return (
                  <li key={w.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(w.id)}
                      className={`w-full min-w-0 rounded-lg border px-3 py-3 text-left ${
                        active ? "border-ink bg-gold/10" : "border-silver-metal bg-white hover:border-ink"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold">{w.name}</div>
                          <div className="text-xs text-muted">
                            {st(w.strategy)}
                            {w.carrier ? ` · ${st(w.carrier)}` : ""} · {w.orderIds.length} {tr("ออเดอร์", "orders")}
                          </div>
                        </div>
                        <StatusPill status={w.status} />
                      </div>
                      <div className="mt-2">
                        <ProgressBar value={m.doneStops} max={Math.max(m.tasks.length, 1)} />
                        <div className="mt-1 flex justify-between text-xs tabular-nums text-muted">
                          <span>
                            {m.doneStops}/{m.tasks.length || 0} {tr("จุดหยิบ", "stops")}
                          </span>
                          <span>
                            {m.pickedOrders}/{m.orders.length} {tr("ออเดอร์", "orders")}
                          </span>
                        </div>
                      </div>
                      {m.needsReview ? (
                        <div className="mt-2">
                          <Badge tone="outline" icon="!">
                            {tr("ควรตรวจ", "Review")}
                          </Badge>
                        </div>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>

            {selected && selectedMeta ? (
              <section className="min-w-0 space-y-4 rounded-lg border border-silver-metal bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold">{selected.name}</h2>
                      <StatusPill status={selected.status} />
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {st(selected.strategy)}
                      {selected.carrier ? ` · ${st(selected.carrier)}` : ""}
                      {selected.cutoffAt ? ` · cut-off ${localHM(selected.cutoffAt)}` : ""}
                      {" · "}
                      {tr("สร้างเมื่อ", "Created")} {localDayMonthHM(selected.createdAt, lang)}
                    </p>
                  </div>
                  {selected.carrier ? <CarrierLogo code={selected.carrier} size={40} /> : null}
                </div>

                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <KpiTile label={tr("ออเดอร์", "Orders")} value={selected.orderIds.length} />
                  <KpiTile
                    label={tr("จุดหยิบเสร็จ", "Stops done")}
                    value={`${selectedMeta.doneStops}/${selectedMeta.tasks.length || 0}`}
                  />
                  <KpiTile label={tr("ของขาด", "Shorts")} value={selectedMeta.shorts.length} alert />
                  <KpiTile label={tr("เลยกำหนดส่ง", "Overdue")} value={selectedMeta.overdue} alert />
                </div>

                {selected.status !== "draft" && selectedMeta.tasks.length > 0 ? (
                  <div className="flex flex-wrap gap-2 text-sm">
                    <Badge tone="neutral">
                      {tr("ระยะเดินตามเส้นทาง", "Route distance")}{" "}
                      {routeDistance(selectedMeta.tasks.map((t) => seqOf(t.binId)))}
                    </Badge>
                    <Badge tone="dashed">
                      {tr("ถ้าหยิบตามลำดับออเดอร์", "if picked in order sequence")}{" "}
                      {routeDistance(
                        data.allocations
                          .filter((a) => selected.orderIds.includes(a.orderId) && a.status !== "cancelled")
                          .map((a) => seqOf(a.binId)),
                      )}
                    </Badge>
                  </div>
                ) : null}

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
                                <span className="tabular-nums font-semibold">×{ln.qty}</span>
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
                    <h3 className="mb-2 text-sm font-semibold">{tr("จุดหยิบรวมตามสินค้า", "Batched pick stops")}</h3>
                    <DataTable dense columns={taskCols} rows={selectedMeta.tasks} rowKey={(t) => t.id} empty={tr("ยังไม่มีจุดหยิบ", "No pick stops")} />
                  </div>
                ) : null}
              </section>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
