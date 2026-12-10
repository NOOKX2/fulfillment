"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CarrierLogo } from "@/components/features/shipping/CarrierLogo";
import { ControlHero, KpiTile, Pipeline, ReviewBanner } from "@/components/features/overview/ControlBits";
import { PrintSheet } from "@/components/print/PrintSheet";
import { Badge, StatusPill } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState, ProgressBar } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/form";
import { Tabs } from "@/components/ui/Tabs";
import { localDayMonthHM, localHM, nowISO } from "@/lib/clock";
import { MISMATCH_LABELS } from "@/lib/domain/format";
import type { Order, PackSession, Shipment } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";
import { formatDuration, shipUrgency } from "@/components/features/orders/orderUtil";
import { AirwayBill } from "./AirwayBill";

type TabKey = "waiting" | "packing" | "review" | "labeled" | "all";

const ACTIVE = ["open", "verifying", "verified", "blocked"];

function sessionProgress(session: PackSession) {
  const need = session.expected.reduce((n, e) => n + e.qty, 0);
  const got = session.scanned.reduce((n, e) => n + e.qty, 0);
  return { need, got };
}

export function PackQueue() {
  const { tr, lang, st } = useT();
  const data = useWms((s) => s.data);
  const [now] = useState(() => nowISO());
  const [tab, setTab] = useState<TabKey>("all");
  const [q, setQ] = useState("");
  const [viewId, setViewId] = useState<string | null>(null);
  const [focusOrderId, setFocusOrderId] = useState<string | null>(null);

  const latestSession = (orderId: string) =>
    [...data.packSessions].reverse().find((p) => p.orderId === orderId);

  const waiting = data.orders.filter((o) => o.status === "picked");
  const packing = data.orders.filter((o) => o.status === "packing");
  const blocked = data.packSessions.filter((p) => p.status === "blocked" || p.redLightOn);
  const labeled = data.orders.filter((o) => o.status === "packed" || o.status === "ready_to_ship");
  const mismatchSessions = data.packSessions.filter((p) => p.mismatches.length > 0 && ACTIVE.includes(p.status));

  const queueOrders = data.orders.filter((o) =>
    ["picked", "packing", "packed", "ready_to_ship"].includes(o.status),
  );

  const needle = q.trim().toLowerCase();
  const visibleOrders = queueOrders.filter((o) => {
    if (tab === "waiting" && o.status !== "picked") return false;
    if (tab === "packing" && o.status !== "packing") return false;
    if (tab === "labeled" && o.status !== "packed" && o.status !== "ready_to_ship") return false;
    if (tab === "review") {
      const s = latestSession(o.id);
      const attention =
        s?.status === "blocked" ||
        !!s?.redLightOn ||
        (s?.mismatches.length ?? 0) > 0 ||
        shipUrgency(o, now).level !== "none";
      if (!attention) return false;
    }
    if (!needle) return true;
    return [o.channelOrderNo, o.buyerName, o.phone, st(o.carrier)].join(" ").toLowerCase().includes(needle);
  });

  const focus = visibleOrders.find((o) => o.id === focusOrderId) ?? visibleOrders[0] ?? null;
  const focusSession = focus ? latestSession(focus.id) : undefined;
  const focusShip = focus?.shipmentId ? data.shipments.find((x) => x.id === focus.shipmentId) : undefined;

  const shipments = useMemo(() => [...data.shipments].reverse().slice(0, 40), [data.shipments]);

  const shipCols: Column<Shipment>[] = [
    { key: "trk", header: tr("เลขพัสดุ", "Tracking"), cell: (x) => <span className="font-mono text-xs font-semibold">{x.trackingNo}</span> },
    { key: "ord", header: tr("ออเดอร์", "Order"), cell: (x) => data.orders.find((o) => o.id === x.orderId)?.channelOrderNo ?? "-" },
    { key: "car", header: tr("ขนส่ง", "Carrier"), cell: (x) => st(x.carrier) },
    { key: "box", header: tr("กล่อง", "Box"), cell: (x) => x.boxSize ?? "-" },
    { key: "w", header: "kg", align: "right", cell: (x) => (x.weightG / 1000).toFixed(2) },
    { key: "re", header: tr("พิมพ์ซ้ำ", "Reprints"), align: "right", cell: (x) => x.reprintCount },
    { key: "st", header: tr("สถานะ", "Status"), cell: (x) => <StatusPill status={x.status} /> },
    {
      key: "do",
      header: "",
      cell: (x) => (
        <Button size="sm" variant="secondary" onClick={() => setViewId(x.id)}>
          {tr("ดูใบปะหน้า", "View label")}
        </Button>
      ),
    },
  ];

  const byCarrier = (["flash", "jt", "spx", "thaipost"] as const).map((code) => ({
    code,
    waiting: waiting.filter((o) => o.carrier === code).length,
    packing: packing.filter((o) => o.carrier === code).length,
  }));

  return (
    <div className="-m-5 min-w-0 md:-m-6">
      <ControlHero
        kicker={tr("ศูนย์ควบคุม · แพ็กสินค้า", "Control tower · Packing")}
        title={tr("ภาพรวมคิวแพ็ก", "Pack queue overview")}
        subtitle={tr(
          "พนักงานแพ็กและออกใบปะหน้าที่หน้างาน — แอดมินตรวจคิว ความคืบหน้าการสแกน รายการที่ติดไฟแดง และใบปะหน้าที่ออกแล้ว",
          "Floor staff pack and issue labels. Admins review the queue, scan progress, red-light blocks, and issued airway bills.",
        )}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/waves"
              className="inline-flex min-h-11 items-center rounded-control border border-white px-4 text-sm font-semibold text-white hover:bg-white/10"
            >
              ← {tr("ภาพรวมรอบหยิบ", "Wave overview")}
            </Link>
            <Link
              href="/admin/pack/bench"
              className="inline-flex min-h-11 items-center rounded-control bg-gold px-4 text-sm font-semibold text-ink"
            >
              {tr("สถานะโต๊ะแพ็ก", "Bench monitor")} →
            </Link>
          </div>
        }
      >
        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-3">
            <div className="text-xs text-silver-metal">{tr("รอแพ็ก", "Waiting")}</div>
            <div className="text-2xl font-bold tabular-nums">{waiting.length}</div>
          </div>
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-3">
            <div className="text-xs text-silver-metal">{tr("กำลังแพ็ก", "Packing")}</div>
            <div className="text-2xl font-bold tabular-nums">{packing.length}</div>
          </div>
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-3">
            <div className="text-xs text-silver-metal">{tr("ถูกบล็อก / ไฟแดง", "Blocked")}</div>
            <div className={`text-2xl font-bold tabular-nums ${blocked.length > 0 ? "text-gold" : ""}`}>{blocked.length}</div>
          </div>
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-3">
            <div className="text-xs text-silver-metal">{tr("สแกนผิดค้าง", "Open mismatches")}</div>
            <div className="text-2xl font-bold tabular-nums">{mismatchSessions.length}</div>
          </div>
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-3">
            <div className="text-xs text-silver-metal">{tr("แพ็กแล้ว", "Packed")}</div>
            <div className="text-2xl font-bold tabular-nums">{labeled.length}</div>
          </div>
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-3">
            <div className="text-xs text-silver-metal">{tr("ใบปะหน้าทั้งหมด", "Labels issued")}</div>
            <div className="text-2xl font-bold tabular-nums">{data.shipments.length}</div>
          </div>
        </div>
      </ControlHero>

      <div className="min-w-0 space-y-5 px-5 py-5 md:px-6">
        <ReviewBanner>
          {tr(
            "โหมดตรวจสอบ: ไม่ต้องเริ่มแพ็กหรือสแกนสินค้าบนหน้านี้ ใช้ดูภาพรวมและเปิดรายละเอียดออเดอร์เพื่อตรวจรายการ",
            "Review mode: packing and scanning stay on the floor. Use this page to inspect queue status and order detail.",
          )}
        </ReviewBanner>

        <Pipeline
          steps={[
            { label: tr("หยิบแล้ว รอแพ็ก", "Picked"), value: waiting.length },
            { label: tr("กำลังแพ็ก", "Packing"), value: packing.length },
            { label: tr("ติดไฟแดง", "Blocked"), value: blocked.length },
            { label: tr("ออกใบปะหน้า", "Labeled"), value: labeled.length },
            {
              label: tr("พร้อมส่ง", "Ready to ship"),
              value: data.orders.filter((o) => o.status === "ready_to_ship" || o.status === "packed").length,
            },
          ]}
        />

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {byCarrier.map((c) => (
            <div key={c.code} className="flex items-center gap-3 rounded-lg border border-silver-metal bg-white px-3 py-3">
              <CarrierLogo code={c.code} size={36} />
              <div>
                <div className="text-sm font-semibold">{st(c.code)}</div>
                <div className="text-xs text-muted">
                  {tr("รอ", "Wait")} {c.waiting} · {tr("แพ็ก", "Pack")} {c.packing}
                </div>
              </div>
            </div>
          ))}
        </div>

        {blocked.length > 0 ? (
          <section className="rounded-lg border border-danger/40 bg-danger/5 p-4">
            <h2 className="mb-2 text-sm font-semibold">{tr("โต๊ะที่ติดไฟแดง — ควรตรวจ", "Red-light sessions to review")}</h2>
            <ul className="grid gap-2 md:grid-cols-2">
              {blocked.map((s) => {
                const o = data.orders.find((x) => x.id === s.orderId);
                const last = s.mismatches[s.mismatches.length - 1];
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      className="flex w-full items-start justify-between gap-3 rounded-lg border border-silver-metal bg-white px-3 py-3 text-left hover:border-ink"
                      onClick={() => {
                        setTab("review");
                        if (o) setFocusOrderId(o.id);
                      }}
                    >
                      <span>
                        <span className="font-mono text-sm font-semibold">{o?.channelOrderNo ?? s.orderId}</span>
                        <span className="mt-1 block text-xs text-muted">
                          {last ? MISMATCH_LABELS[last.reason][lang] : tr("ถูกบล็อก", "Blocked")} · {s.mismatches.length}{" "}
                          {tr("ครั้ง", "times")}
                        </span>
                      </span>
                      <StatusPill status={s.status} />
                    </button>
                  </li>
                );
              })}
            </ul>
            <Link href="/admin/pack/bench" className="mt-3 inline-block text-sm font-semibold text-gold-deep underline">
              {tr("เปิดสถานะโต๊ะแพ็กเพื่อปลดล็อกหากจำเป็น", "Open bench monitor to unlock if needed")} →
            </Link>
          </section>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <KpiTile label={tr("รอแพ็ก", "Waiting")} value={waiting.length} pressed={tab === "waiting"} onClick={() => setTab("waiting")} />
          <KpiTile label={tr("กำลังแพ็ก", "Packing")} value={packing.length} pressed={tab === "packing"} onClick={() => setTab("packing")} />
          <KpiTile
            label={tr("ควรตรวจ", "Review")}
            value={
              queueOrders.filter((o) => {
                const s = latestSession(o.id);
                return s?.status === "blocked" || !!s?.redLightOn || (s?.mismatches.length ?? 0) > 0 || shipUrgency(o, now).level !== "none";
              }).length
            }
            alert
            pressed={tab === "review"}
            onClick={() => setTab("review")}
          />
          <KpiTile label={tr("แพ็กแล้ว", "Packed")} value={labeled.length} pressed={tab === "labeled"} onClick={() => setTab("labeled")} />
          <KpiTile label={tr("ทั้งหมด", "All")} value={queueOrders.length} pressed={tab === "all"} onClick={() => setTab("all")} />
        </div>

        <Tabs
          tabs={[
            { key: "waiting" as const, label: tr("รอแพ็ก", "Waiting"), count: waiting.length },
            { key: "packing" as const, label: tr("กำลังแพ็ก", "Packing"), count: packing.length },
            { key: "review" as const, label: tr("ควรตรวจ", "Review") },
            { key: "labeled" as const, label: tr("แพ็กแล้ว", "Packed"), count: labeled.length },
            { key: "all" as const, label: tr("ทั้งหมด", "All"), count: queueOrders.length },
          ]}
          value={tab}
          onChange={setTab}
        />

        <Input
          className="max-w-md"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tr("ค้นหาออเดอร์ ผู้ซื้อ หรือขนส่ง", "Search order, buyer, or carrier")}
          aria-label={tr("ค้นหาคิวแพ็ก", "Search pack queue")}
        />

        {visibleOrders.length === 0 ? (
          <EmptyState>
            {tab === "waiting"
              ? tr("ไม่มีออเดอร์รอแพ็ก", "Nothing waiting to pack")
              : tr("ไม่มีรายการในหมวดนี้", "Nothing in this view")}
          </EmptyState>
        ) : (
          <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
            <ul className="min-w-0 space-y-2">
              {visibleOrders.map((o) => {
                const s = latestSession(o.id);
                const prog = s ? sessionProgress(s) : { need: o.lines.reduce((n, l) => n + l.qty, 0), got: 0 };
                const active = focus?.id === o.id;
                const u = shipUrgency(o, now);
                return (
                  <li key={o.id}>
                    <button
                      type="button"
                      onClick={() => setFocusOrderId(o.id)}
                      className={`w-full min-w-0 rounded-lg border px-3 py-3 text-left ${
                        active ? "border-ink bg-gold/10" : "border-silver-metal bg-white hover:border-ink"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono text-sm font-semibold">{o.channelOrderNo}</div>
                          <div className="text-xs text-muted">
                            {o.buyerName} · {st(o.carrier)}
                          </div>
                        </div>
                        <StatusPill status={s?.status ?? o.status} />
                      </div>
                      <div className="mt-2">
                        <ProgressBar value={prog.got} max={Math.max(prog.need, 1)} />
                        <div className="mt-1 flex justify-between text-xs tabular-nums text-muted">
                          <span>
                            {prog.got}/{prog.need} {tr("ชิ้น", "pcs")}
                          </span>
                          <span>{tr("ส่งภายใน", "Ship by")} {localHM(o.shipBy)}</span>
                        </div>
                      </div>
                      {u.level !== "none" || s?.redLightOn ? (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {s?.redLightOn ? (
                            <Badge tone="danger" icon="⚠">
                              {tr("ไฟแดง", "Red light")}
                            </Badge>
                          ) : null}
                          {u.level === "overdue" ? (
                            <Badge tone="danger" icon="⚠">
                              {tr("เลยกำหนด", "Overdue")}
                            </Badge>
                          ) : u.level === "soon" ? (
                            <Badge tone="accent" icon="◔">
                              {tr("ใกล้กำหนด", "Due soon")}
                            </Badge>
                          ) : null}
                        </div>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>

            {focus ? (
              <OrderInspect
                order={focus}
                session={focusSession}
                shipment={focusShip}
                now={now}
                onViewLabel={(id) => setViewId(id)}
              />
            ) : null}
          </div>
        )}

        <section className="rounded-lg border border-silver-metal bg-white p-4">
          <h2 className="mb-3 text-base font-semibold">{tr("ใบปะหน้าที่ออกแล้ว", "Issued labels")}</h2>
          <DataTable dense columns={shipCols} rows={shipments} rowKey={(x) => x.id} empty={tr("ยังไม่มี", "None yet")} />
        </section>
      </div>

      <Dialog
        open={!!viewId}
        onClose={() => setViewId(null)}
        title={tr("ใบปะหน้า", "Airway bill")}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                if (viewId) actions.reprint(viewId);
                window.print();
              }}
            >
              🖨 {tr("พิมพ์ซ้ำ", "Reprint")}
            </Button>
            <Button onClick={() => setViewId(null)}>{tr("ปิด", "Close")}</Button>
          </>
        }
      >
        {viewId ? (
          <div className="overflow-x-auto">
            <AirwayBill shipmentId={viewId} />
          </div>
        ) : null}
      </Dialog>
      {viewId ? (
        <PrintSheet page="awb">
          <AirwayBill shipmentId={viewId} />
        </PrintSheet>
      ) : null}
    </div>
  );
}

function OrderInspect({
  order,
  session,
  shipment,
  now,
  onViewLabel,
}: {
  order: Order;
  session?: PackSession;
  shipment?: Shipment;
  now: string;
  onViewLabel: (id: string) => void;
}) {
  const { tr, lang, st } = useT();
  const data = useWms((s) => s.data);
  const u = shipUrgency(order, now);
  const prog = session ? sessionProgress(session) : null;

  return (
    <section className="min-w-0 space-y-4 rounded-lg border border-silver-metal bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/admin/orders/${order.id}`} className="font-mono text-lg font-bold text-gold-deep underline">
              {order.channelOrderNo}
            </Link>
            <StatusPill status={session?.status ?? order.status} />
          </div>
          <p className="mt-1 text-sm text-muted">
            {order.buyerName} · {st(order.channel)} · {st(order.carrier)} · {tr("ส่งภายใน", "Ship by")}{" "}
            {localDayMonthHM(order.shipBy, lang)}
          </p>
        </div>
        <CarrierLogo code={order.carrier} size={40} />
      </div>

      {u.level !== "none" ? (
        <Badge tone={u.level === "overdue" ? "danger" : "accent"} icon={u.level === "overdue" ? "⚠" : "◔"}>
          {u.level === "overdue"
            ? tr(`เกินกำหนด ${formatDuration(u.minutes, tr)}`, `${formatDuration(u.minutes, tr)} late`)
            : tr(`เหลือ ${formatDuration(u.minutes, tr)}`, `${formatDuration(u.minutes, tr)} left`)}
        </Badge>
      ) : null}

      {session ? (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <KpiTile label={tr("สแกนแล้ว", "Scanned")} value={`${prog?.got ?? 0}/${prog?.need ?? 0}`} />
            <KpiTile label={tr("สแกนผิด", "Mismatches")} value={session.mismatches.length} alert />
            <KpiTile label={tr("เริ่มเมื่อ", "Started")} value={localHM(session.startedAt)} />
            <KpiTile label={tr("กล่อง", "Box")} value={session.boxSize ?? shipment?.boxSize ?? "—"} />
          </div>
          {prog ? <ProgressBar value={prog.got} max={Math.max(prog.need, 1)} /> : null}
          <ul className="space-y-2">
            {session.expected.map((e) => {
              const got = session.scanned.find((x) => x.skuId === e.skuId)?.qty ?? 0;
              const sku = data.skus.find((k) => k.id === e.skuId);
              const complete = got >= e.qty;
              return (
                <li
                  key={e.skuId}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${
                    complete ? "border-ink bg-silver/60" : "border-dashed border-muted"
                  }`}
                >
                  <span>
                    <span aria-hidden className="mr-2">
                      {complete ? "✓" : "○"}
                    </span>
                    {sku ? sku.name[lang] : e.skuId}
                  </span>
                  <span className="font-bold tabular-nums">
                    {got} / {e.qty}
                  </span>
                </li>
              );
            })}
          </ul>
          {session.mismatches.length > 0 ? (
            <div>
              <h3 className="mb-2 text-sm font-semibold">{tr("ประวัติสแกนผิด", "Mismatch history")}</h3>
              <ul className="space-y-1 text-sm">
                {session.mismatches.map((m, i) => (
                  <li key={`${m.at}-${i}`} className="rounded border border-silver-metal px-3 py-2">
                    <span className="font-mono text-xs text-muted">{localHM(m.at)}</span>
                    {" · "}
                    {MISMATCH_LABELS[m.reason][lang]}
                    {" · "}
                    <span className="font-mono text-xs">{m.scannedBarcode}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {session.supervisorOverride ? (
            <p className="text-sm text-muted">
              {tr("หัวหน้างานปลดล็อกแล้ว", "Supervisor override")}: {session.supervisorOverride.reason}
            </p>
          ) : null}
        </>
      ) : (
        <div>
          <h3 className="mb-2 text-sm font-semibold">{tr("รายการในออเดอร์", "Order lines")}</h3>
          <ul className="space-y-1 text-sm">
            {order.lines.map((l) => (
              <li key={l.id} className="flex justify-between gap-2 rounded border border-silver-metal px-3 py-2">
                <span>{data.skus.find((k) => k.id === l.skuId)?.name[lang] ?? l.skuId}</span>
                <span className="tabular-nums font-semibold">×{l.qty}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {shipment ? (
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="solid" icon="🏷">
            {shipment.trackingNo}
          </Badge>
          <Button size="sm" variant="secondary" onClick={() => onViewLabel(shipment.id)}>
            {tr("ดูใบปะหน้า", "View label")}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
