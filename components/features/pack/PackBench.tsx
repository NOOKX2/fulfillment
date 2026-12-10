"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CarrierLogo } from "@/components/features/shipping/CarrierLogo";
import { ControlHero, KpiTile, ReviewBanner } from "@/components/features/overview/ControlBits";
import { PrintSheet } from "@/components/print/PrintSheet";
import { Badge, StatusPill } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState, ProgressBar } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { Field, Textarea } from "@/components/ui/form";
import { Tabs } from "@/components/ui/Tabs";
import { localHM, nowISO } from "@/lib/clock";
import { MISMATCH_LABELS, skuLabel } from "@/lib/domain/format";
import type { PackSession } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";
import { AirwayBill } from "./AirwayBill";

type TabKey = "live" | "blocked" | "done";

const ACTIVE = ["open", "verifying", "verified", "blocked"];

function sessionProgress(session: PackSession) {
  const need = session.expected.reduce((n, e) => n + e.qty, 0);
  const got = session.scanned.reduce((n, e) => n + e.qty, 0);
  return { need, got };
}

function mismatchesSinceOverride(session: PackSession) {
  return session.mismatches.filter((m) => !session.supervisorOverride || m.at > session.supervisorOverride.at).length;
}

export function PackBench() {
  const { tr, lang, st } = useT();
  const data = useWms((s) => s.data);
  const [now] = useState(() => nowISO());
  const [tab, setTab] = useState<TabKey>("live");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [overrideId, setOverrideId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [viewId, setViewId] = useState<string | null>(null);

  const live = data.packSessions.filter((p) => ACTIVE.includes(p.status));
  const blocked = live.filter((p) => p.status === "blocked" || p.redLightOn);
  const done = [...data.packSessions]
    .filter((p) => p.status === "label_issued" || p.status === "closed")
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const waiting = data.orders.filter((o) => o.status === "picked");
  const packing = data.orders.filter((o) => o.status === "packing");

  const visible = tab === "blocked" ? blocked : tab === "done" ? done.slice(0, 24) : live;
  const selected = visible.find((p) => p.id === selectedId) ?? visible[0] ?? null;
  const selectedOrder = selected ? data.orders.find((o) => o.id === selected.orderId) : undefined;
  const selectedShip = selectedOrder?.shipmentId
    ? data.shipments.find((x) => x.id === selectedOrder.shipmentId)
    : selected
      ? data.shipments.find((x) => x.orderId === selected.orderId)
      : undefined;

  const overrideSession = overrideId ? data.packSessions.find((p) => p.id === overrideId) : undefined;
  const needSupervisor = !!selected && selected.status === "blocked" && mismatchesSinceOverride(selected) >= 3;

  const toteAtPack = data.totes.filter((t) => t.status === "at_pack" || t.status === "in_use");

  const recentLabels = useMemo(() => [...data.shipments].reverse().slice(0, 8), [data.shipments]);

  return (
    <div className="-m-5 min-w-0 md:-m-6">
      <ControlHero
        kicker={tr("ศูนย์ควบคุม · โต๊ะแพ็ก", "Control tower · Pack bench")}
        title={tr("สถานะโต๊ะแพ็ก", "Pack bench monitor")}
        subtitle={tr(
          "ดูสถานะการแพ็กแบบสด พนักงานสแกนที่หน้างาน — แอดมินตรวจความคืบหน้า ไฟแดง และปลดล็อกเมื่อสแกนผิดซ้ำ",
          "Live pack-floor monitor. Staff scan on the floor; admins review progress, red lights, and unlock repeated mismatches.",
        )}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/pack"
              className="inline-flex min-h-11 items-center rounded-control border border-white px-4 text-sm font-semibold text-white hover:bg-white/10"
            >
              ← {tr("ภาพรวมคิวแพ็ก", "Pack overview")}
            </Link>
            <Link
              href="/staff/pick"
              className="inline-flex min-h-11 items-center rounded-control bg-gold px-4 text-sm font-semibold text-ink"
            >
              {tr("ดูหน้างาน", "Open floor")}
            </Link>
          </div>
        }
      >
        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-3">
            <div className="text-xs text-silver-metal">{tr("เซสชันที่เปิดอยู่", "Live sessions")}</div>
            <div className="text-2xl font-bold tabular-nums">{live.length}</div>
          </div>
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-3">
            <div className="text-xs text-silver-metal">{tr("ไฟแดง / บล็อก", "Blocked")}</div>
            <div className={`text-2xl font-bold tabular-nums ${blocked.length > 0 ? "text-gold" : ""}`}>{blocked.length}</div>
          </div>
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-3">
            <div className="text-xs text-silver-metal">{tr("รอเริ่มแพ็ก", "Waiting to start")}</div>
            <div className="text-2xl font-bold tabular-nums">{waiting.length}</div>
          </div>
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-3">
            <div className="text-xs text-silver-metal">{tr("กำลังแพ็ก", "Packing")}</div>
            <div className="text-2xl font-bold tabular-nums">{packing.length}</div>
          </div>
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-3">
            <div className="text-xs text-silver-metal">{tr("ตะกร้าที่โต๊ะ", "Totes at pack")}</div>
            <div className="text-2xl font-bold tabular-nums">{toteAtPack.length}</div>
          </div>
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-3">
            <div className="text-xs text-silver-metal">{tr("อัปเดตล่าสุด", "As of")}</div>
            <div className="text-2xl font-bold tabular-nums">{localHM(now)}</div>
          </div>
        </div>
      </ControlHero>

      <div className="min-w-0 space-y-5 px-5 py-5 md:px-6">
        <ReviewBanner>
          {tr(
            "โหมดตรวจสอบ: ไม่ต้องสแกนหรือออกใบปะหน้าบนหน้านี้ หากสแกนผิดครบ 3 ครั้ง ให้ตรวจเหตุผลแล้วปลดล็อกจากแผงด้านขวา",
            "Review mode: scanning and labels stay on the floor. After three mismatches, review the reason and unlock from the detail panel.",
          )}
        </ReviewBanner>

        {blocked.length > 0 ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-danger bg-danger/10 px-4 py-3">
            <div>
              <div className="font-bold text-danger">
                {tr("มีโต๊ะติดไฟแดง", "Red light on the floor")} · {blocked.length}
              </div>
              <p className="text-sm text-muted">
                {tr("ตรวจรายการที่สแกนไม่ตรง แล้วปลดล็อกเมื่อหัวหน้างานอนุมัติ", "Review mismatched scans, then unlock after supervisor approval.")}
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setTab("blocked")}>
              {tr("ดูรายการบล็อก", "Show blocked")}
            </Button>
          </div>
        ) : (
          <div className="rounded-lg border border-silver-metal bg-white px-4 py-3 text-sm text-muted">
            {tr("ไม่มีไฟแดงค้าง — โต๊ะแพ็กทำงานปกติ", "No red lights — pack floor is clear.")}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <KpiTile label={tr("กำลังแพ็ก", "Live")} value={live.length} pressed={tab === "live"} onClick={() => setTab("live")} />
          <KpiTile label={tr("ถูกบล็อก", "Blocked")} value={blocked.length} alert pressed={tab === "blocked"} onClick={() => setTab("blocked")} />
          <KpiTile label={tr("ออกใบปะหน้าแล้ว", "Labeled")} value={done.length} pressed={tab === "done"} onClick={() => setTab("done")} />
        </div>

        <Tabs
          tabs={[
            { key: "live" as const, label: tr("กำลังแพ็ก", "Live"), count: live.length },
            { key: "blocked" as const, label: tr("ถูกบล็อก", "Blocked"), count: blocked.length },
            { key: "done" as const, label: tr("เสร็จแล้ว", "Done"), count: done.length },
          ]}
          value={tab}
          onChange={setTab}
        />

        {visible.length === 0 ? (
          <EmptyState>
            {tab === "live"
              ? tr("ยังไม่มีเซสชันแพ็กที่เปิดอยู่ — รอพนักงานเริ่มงานที่หน้างาน", "No live pack sessions — waiting for floor staff to start.")
              : tab === "blocked"
                ? tr("ไม่มีเซสชันที่ถูกบล็อก", "No blocked sessions")
                : tr("ยังไม่มีเซสชันที่ออกใบปะหน้า", "No labeled sessions yet")}
          </EmptyState>
        ) : (
          <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
            <ul className="min-w-0 space-y-2">
              {visible.map((session) => {
                const order = data.orders.find((o) => o.id === session.orderId);
                const prog = sessionProgress(session);
                const active = selected?.id === session.id;
                return (
                  <li key={session.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(session.id)}
                      className={`w-full min-w-0 rounded-lg border px-3 py-3 text-left ${
                        active ? "border-ink bg-gold/10" : "border-silver-metal bg-white hover:border-ink"
                      } ${session.redLightOn ? "shadow-[inset_4px_0_0_var(--color-danger)]" : ""}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono text-sm font-semibold">{order?.channelOrderNo ?? session.orderId}</div>
                          <div className="text-xs text-muted">
                            {order?.buyerName ?? "—"} · {order ? st(order.carrier) : ""}
                          </div>
                        </div>
                        <StatusPill status={session.status} />
                      </div>
                      <div className="mt-2">
                        <ProgressBar value={prog.got} max={Math.max(prog.need, 1)} />
                        <div className="mt-1 flex justify-between text-xs tabular-nums text-muted">
                          <span>
                            {prog.got}/{prog.need} {tr("ชิ้น", "pcs")}
                          </span>
                          <span>
                            {session.mismatches.length} {tr("สแกนผิด", "misses")}
                          </span>
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>

            {selected && selectedOrder ? (
              <section className="min-w-0 space-y-4 rounded-lg border border-silver-metal bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/orders/${selectedOrder.id}`} className="font-mono text-lg font-bold text-gold-deep underline">
                        {selectedOrder.channelOrderNo}
                      </Link>
                      <StatusPill status={selected.status} />
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {selectedOrder.buyerName} · {st(selectedOrder.carrier)} · {tr("เริ่ม", "Started")} {localHM(selected.startedAt)}
                      {selected.toteId ? ` · ${tr("ตะกร้า", "Tote")} ${selected.toteId}` : ""}
                    </p>
                  </div>
                  <CarrierLogo code={selectedOrder.carrier} size={40} />
                </div>

                {selected.redLightOn ? (
                  <div role="alert" className="rounded-lg border-2 border-danger bg-danger/10 p-3">
                    <div className="font-bold text-danger">{tr("ไฟแดงติดอยู่", "Red light is on")}</div>
                    <p className="text-sm">
                      {selected.mismatches.length > 0
                        ? MISMATCH_LABELS[selected.mismatches[selected.mismatches.length - 1].reason][lang]
                        : tr("ของไม่ตรงกับออเดอร์", "Item does not match the order")}
                    </p>
                  </div>
                ) : null}

                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <KpiTile
                    label={tr("สแกนแล้ว", "Scanned")}
                    value={`${sessionProgress(selected).got}/${sessionProgress(selected).need}`}
                  />
                  <KpiTile label={tr("สแกนผิด", "Mismatches")} value={selected.mismatches.length} alert />
                  <KpiTile label={tr("ผิดหลังปลดล็อก", "Since override")} value={mismatchesSinceOverride(selected)} />
                  <KpiTile label={tr("กล่อง", "Box")} value={selected.boxSize ?? selectedShip?.boxSize ?? "—"} />
                </div>

                <ul className="space-y-2">
                  {selected.expected.map((e) => {
                    const got = selected.scanned.find((x) => x.skuId === e.skuId)?.qty ?? 0;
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
                          {skuLabel(data.skus.find((k) => k.id === e.skuId), lang)}
                        </span>
                        <span className="text-lg font-bold tabular-nums">
                          {got} / {e.qty}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                {selected.mismatches.length > 0 ? (
                  <div>
                    <h3 className="mb-2 text-sm font-semibold">{tr("ประวัติสแกนผิด", "Mismatch history")}</h3>
                    <ul className="space-y-1 text-sm">
                      {selected.mismatches.map((m, i) => (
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

                {selected.supervisorOverride ? (
                  <p className="rounded-lg bg-silver px-3 py-2 text-sm">
                    {tr("ปลดล็อกแล้ว", "Unlocked")}: {selected.supervisorOverride.reason} · {localHM(selected.supervisorOverride.at)}
                  </p>
                ) : null}

                {selected.status === "blocked" ? (
                  <div className="space-y-2 rounded-lg border-2 border-dashed border-ink p-3">
                    {needSupervisor ? (
                      <p className="text-sm font-semibold">
                        {tr("ผิดซ้ำ 3 ครั้ง — ต้องให้หัวหน้างานอนุมัติ", "3 mismatches — supervisor approval required")}
                      </p>
                    ) : (
                      <p className="text-sm text-muted">
                        {tr("พนักงานต้องแก้ของที่สแกนผิดก่อน หากค้างอยู่ให้หัวหน้างานตรวจแล้วปลดล็อก", "Staff should correct the mismatch. If it stays blocked, a supervisor can review and unlock.")}
                      </p>
                    )}
                    <Button size="sm" onClick={() => setOverrideId(selected.id)}>
                      {tr("ตรวจแล้วปลดล็อก", "Review and unlock")}
                    </Button>
                  </div>
                ) : null}

                {selectedShip ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="solid" icon="🏷">
                        {selectedShip.trackingNo}
                      </Badge>
                      <StatusPill status={selectedShip.status} />
                      <Button size="sm" variant="secondary" onClick={() => setViewId(selectedShip.id)}>
                        {tr("ดูใบปะหน้า", "View label")}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </section>
            ) : null}
          </div>
        )}

        {waiting.length > 0 ? (
          <section className="rounded-lg border border-silver-metal bg-white p-4">
            <h2 className="mb-3 text-base font-semibold">
              {tr("รอพนักงานเริ่มแพ็ก", "Waiting for floor pack")} ({waiting.length})
            </h2>
            <ul className="divide-y divide-silver text-sm">
              {waiting.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>
                    <Link href={`/admin/orders/${o.id}`} className="font-mono font-semibold text-gold-deep underline">
                      {o.channelOrderNo}
                    </Link>
                    <span className="text-muted"> · {o.buyerName}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <Badge tone="neutral">{st(o.carrier)}</Badge>
                    <StatusPill status={o.status} />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="rounded-lg border border-silver-metal bg-white p-4">
          <h2 className="mb-3 text-base font-semibold">{tr("ใบปะหน้าล่าสุด", "Latest labels")}</h2>
          {recentLabels.length === 0 ? (
            <p className="text-sm text-muted">{tr("ยังไม่มี", "None yet")}</p>
          ) : (
            <ul className="grid gap-2 md:grid-cols-2">
              {recentLabels.map((sh) => {
                const o = data.orders.find((x) => x.id === sh.orderId);
                return (
                  <li key={sh.id} className="flex items-center justify-between gap-2 rounded-lg border border-silver-metal px-3 py-2 text-sm">
                    <span>
                      <span className="font-mono font-semibold">{sh.trackingNo}</span>
                      <span className="block text-xs text-muted">
                        {o?.channelOrderNo ?? "-"} · {st(sh.carrier)}
                      </span>
                    </span>
                    <Button size="sm" variant="secondary" onClick={() => setViewId(sh.id)}>
                      {tr("ดู", "View")}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <Dialog
        open={!!overrideId}
        onClose={() => {
          setOverrideId(null);
          setReason("");
        }}
        title={tr("หัวหน้างานปลดล็อก", "Supervisor override")}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setOverrideId(null);
                setReason("");
              }}
            >
              {tr("ยกเลิก", "Cancel")}
            </Button>
            <Button
              disabled={!reason.trim() || !overrideSession}
              onClick={() => {
                if (!overrideSession) return;
                const res = actions.packOverride({ sessionId: overrideSession.id, reason });
                if (res.ok) {
                  setOverrideId(null);
                  setReason("");
                }
              }}
            >
              {tr("ยืนยันปลดล็อก", "Confirm unlock")}
            </Button>
          </>
        }
      >
        <p className="mb-3 text-sm text-muted">
          {tr("เหตุผลจะถูกบันทึกไว้ และจำนวนครั้งที่สแกนผิดจะเริ่มนับใหม่", "The reason is logged and the mismatch counter restarts.")}
        </p>
        {overrideSession ? (
          <p className="mb-3 text-sm">
            {tr("สแกนผิด", "Mismatches")}: {overrideSession.mismatches.length}
          </p>
        ) : null}
        <Field label={tr("เหตุผลที่ตรวจแล้ว", "Review reason")}>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </Dialog>

      <Dialog
        open={!!viewId}
        onClose={() => setViewId(null)}
        title={tr("ใบปะหน้า", "Airway bill")}
        footer={<Button onClick={() => setViewId(null)}>{tr("ปิด", "Close")}</Button>}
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
