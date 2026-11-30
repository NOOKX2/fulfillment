"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge, StatusPill } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/form";
import { CarrierLogo } from "@/components/features/shipping/CarrierLogo";
import { laneId } from "@/lib/domain/carriers";
import { skuLabel } from "@/lib/domain/format";
import type { CarrierCode, Lang, Order, Shipment, Sku } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";
import { minutesBetween, useNowHM } from "@/lib/useNowHM";

function byLabelPrintedAsc(a: Shipment, b: Shipment) {
  return a.labelPrintedAt.localeCompare(b.labelPrintedAt);
}

const CARRIERS: CarrierCode[] = ["flash", "jt", "spx", "thaipost"];

function isCarrier(raw: string): raw is CarrierCode {
  return (CARRIERS as string[]).includes(raw);
}

function orderItemSummary(order: Order | undefined, skus: Sku[], lang: Lang): string {
  if (!order || order.lines.length === 0) return "-";
  const parts = order.lines.slice(0, 2).map((ln) => {
    const sku = skus.find((k) => k.id === ln.skuId);
    return `${skuLabel(sku, lang)} ×${ln.qty}`;
  });
  if (order.lines.length > 2) parts.push(`+${order.lines.length - 2}`);
  return parts.join(" · ");
}

/** PDA: list each carrier shipping round / lane. */
export function PdaShippingList() {
  const { tr, l } = useT();
  const data = useWms((s) => s.data);
  const nowHM = useNowHM();

  const waitingAll = data.shipments.filter((x) => x.status === "label_printed");

  return (
    <div>
      <h1 className="mb-1 text-xl font-bold">{tr("หยิบเข้าขนส่ง", "Stage to courier")}</h1>
      <p className="mb-4 text-sm text-silver-metal">
        {tr(
          "เลือกรอบขนส่ง แล้วกดวางพัสดุลงเลนของแต่ละเจ้า",
          "Pick a carrier round, then tap to place parcels into that lane.",
        )}
      </p>
      <p className="mb-3 text-sm text-silver-metal">
        {tr("รอจัดเรียงทั้งหมด", "Waiting to sort")}: <b className="text-white">{waitingAll.length}</b>
      </p>
      <p className="mb-4 text-sm">
        <Link href="/pda/shipping/manifests" className="font-semibold text-gold underline underline-offset-2">
          {tr("ใบส่งมอบ", "Manifests")} →
        </Link>
      </p>
      <ul className="space-y-3">

        {data.settings.carriers.map((cfg) => {
          const waiting = waitingAll.filter((x) => x.carrier === cfg.code).length;
          const staged = data.shipments.filter(
            (x) => x.carrier === cfg.code && x.status === "staged" && !x.manifestId,
          ).length;
          const left = nowHM ? minutesBetween(nowHM, cfg.cutoffLocal) : null;
          return (
            <li key={cfg.code}>
              <Link
                href={`/pda/shipping/${cfg.code}`}
                className="block rounded-lg border border-silver-metal/50 p-4 hover:border-gold"
              >
                <div className="mb-1 flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-3">
                    <CarrierLogo code={cfg.code} size={44} />
                    <div className="min-w-0">
                      <div className="text-lg font-bold leading-snug">{l(cfg.name)}</div>
                      <div className="mt-0.5 font-mono text-xs text-silver-metal">{laneId(cfg)}</div>
                    </div>
                  </div>
                  {left !== null ? (
                    left >= 0 ? (
                      <Badge tone="neutral">
                        {tr(
                          `เหลือ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`,
                          `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} left`,
                        )}
                      </Badge>
                    ) : (
                      <Badge tone="outline" icon="!">
                        {tr("เลย cut-off", "Past cut-off")}
                      </Badge>
                    )
                  ) : null}
                </div>
                <div className="mt-2 flex flex-wrap gap-3 text-sm text-silver-metal">
                  <span>
                    {tr("รอวาง", "To stage")} <b className="text-gold">{waiting}</b>
                  </span>
                  <span>
                    {tr("ในเลน", "In lane")} <b className="text-gold">{staged}</b>
                  </span>
                  <span>
                    cut-off <b className="text-white">{cfg.cutoffLocal}</b>
                  </span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** PDA: one carrier lane — tap parcels to stage into the round. */
export function PdaShippingLane({ carrier }: { carrier: string }) {
  const { tr, l, lang, st } = useT();
  const router = useRouter();
  const data = useWms((s) => s.data);
  const nowHM = useNowHM();
  const [late, setLate] = useState<{ trackingNo: string; note: string } | null>(null);
  const [lastOk, setLastOk] = useState<string | null>(null);
  const [highlightTracking, setHighlightTracking] = useState<string | null>(null);

  useEffect(() => {
    if (!highlightTracking) return;
    const t = window.setTimeout(() => setHighlightTracking(null), 3500);
    return () => window.clearTimeout(t);
  }, [highlightTracking]);

  if (!isCarrier(carrier)) {
    return (
      <div>
        <p className="text-silver-metal">{tr("ไม่พบรอบขนส่ง", "Carrier round not found")}</p>
        <Link href="/pda/shipping" className="mt-2 inline-block text-sm text-gold underline underline-offset-2">
          ← {tr("รอบขนส่ง", "Shipping rounds")}
        </Link>
      </div>
    );
  }

  const cfg = data.settings.carriers.find((c) => c.code === carrier);
  if (!cfg) {
    return <p className="text-silver-metal">{tr("ไม่พบรอบขนส่ง", "Carrier round not found")}</p>;
  }

  const waiting = data.shipments
    .filter((x) => x.carrier === carrier && x.status === "label_printed")
    .slice()
    .sort(byLabelPrintedAsc);
  const openLane = data.shipments
    .filter((x) => x.carrier === carrier && x.status === "staged" && !x.manifestId)
    .slice()
    .sort((a, b) => {
      if (highlightTracking) {
        if (a.trackingNo === highlightTracking) return -1;
        if (b.trackingNo === highlightTracking) return 1;
      }
      return byLabelPrintedAsc(a, b);
    });
  const roundTotal = waiting.length + openLane.length;
  const left = nowHM ? minutesBetween(nowHM, cfg.cutoffLocal) : null;

  const stageParcel = (trackingNo: string, lateNote?: string) => {
    const res = actions.stageScan({ raw: trackingNo, lateNote });
    if (!res.ok && res.code === "LATE_NOTE_REQUIRED") {
      setLate({ trackingNo, note: "" });
      setLastOk(null);
      setHighlightTracking(null);
      return;
    }
    if (res.ok) {
      setLate(null);
      setLastOk(res.data.trackingNo);
      setHighlightTracking(res.data.trackingNo);
    }
  };

  const createManifest = () => {
    const res = actions.createManifest({ carrier });
    if (res.ok) {
      setLastOk(null);
      setHighlightTracking(null);
      router.push(`/pda/shipping/manifests/${res.data.manifestId}`);
    }
  };

  return (
    <div className="space-y-4">
      <Link href="/pda/shipping" className="inline-block text-sm text-gold underline underline-offset-2">
        ← {tr("รอบขนส่ง", "Shipping rounds")}
      </Link>

      <div className="flex items-start gap-3">
        <CarrierLogo code={cfg.code} size={48} />
        <div className="min-w-0">
          <h1 className="text-xl font-bold leading-snug">{l(cfg.name)}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-silver-metal">
            <span className="font-mono">{laneId(cfg)}</span>
            <span>·</span>
            <span>
              cut-off <b className="text-white">{cfg.cutoffLocal}</b>
            </span>
            {left !== null ? (
              left >= 0 ? (
                <Badge tone="neutral">
                  {tr(`เหลือ ${Math.floor(left / 60)} ชม. ${left % 60} นาที`, `${Math.floor(left / 60)}h ${left % 60}m left`)}
                </Badge>
              ) : (
                <Badge tone="outline" icon="!">
                  {tr("เลย cut-off", "Past cut-off")}
                </Badge>
              )
            ) : null}
          </div>
          <p className="mt-2 text-sm text-silver-metal">
            {tr(
              "นำพัสดุไปวางที่เลนนี้ แล้วกดอัปเดตสถานะบนหน้าจอ",
              "Take parcels to this lane, then update status on screen.",
            )}
          </p>
        </div>
      </div>

      <div className="space-y-1.5 rounded-lg border border-silver-metal/40 px-3 py-3">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="tabular-nums font-semibold text-white">
            {openLane.length} / {roundTotal} {tr("วางแล้ว", "staged")}
          </span>
          <span className="text-silver-metal">
            {tr("รอวาง", "To stage")} <b className="text-white">{waiting.length}</b>
          </span>
        </div>
        <ProgressBar value={openLane.length} max={Math.max(roundTotal, 1)} />
      </div>

      {late ? (
        <div role="alert" className="space-y-2 rounded-lg border-2 border-dashed border-gold p-3">
          <p className="text-sm font-semibold">
            {tr("เลย cut-off – ระบุหมายเหตุส่งล่าช้า", "Past cut-off – add a late note")}
          </p>
          <p className="font-mono text-xs text-silver-metal">{late.trackingNo}</p>
          <Field label={tr("หมายเหตุ", "Note")}>
            <Input
              value={late.note}
              onChange={(e) => setLate({ ...late, note: e.target.value })}
              className="text-ink"
            />
          </Field>
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={!late.note.trim()}
              onClick={() => stageParcel(late.trackingNo, late.note)}
            >
              {tr("ยืนยันวางในเลน", "Confirm staging")}
            </Button>
            <Button size="sm" variant="secondary" onDark onClick={() => setLate(null)}>
              {tr("ยกเลิก", "Cancel")}
            </Button>
          </div>
        </div>
      ) : null}

      {lastOk ? (
        <p
          role="status"
          className="rounded-lg border border-gold/60 bg-gold/15 px-3 py-2 text-base font-bold text-gold"
        >
          ✓ {tr("วางในเลนแล้ว", "Staged")} <span className="font-mono">{lastOk}</span>
        </p>
      ) : null}

      <section>
        <h2 className="mb-2 text-base font-semibold">
          {tr("รอวางในเลนนี้", "Waiting for this lane")}
          {waiting.length > 0 ? (
            <span className="ml-2 font-mono text-sm font-normal text-silver-metal">({waiting.length})</span>
          ) : null}
        </h2>
        {waiting.length === 0 ? (
          <div className="rounded-lg border border-dashed border-silver-metal/50 px-3 py-3">
            <p className="text-sm text-silver-metal">
              {openLane.length > 0
                ? tr("วางครบคิวนี้แล้ว — สร้างใบส่งมอบได้", "Queue cleared — create the manifest.")
                : tr(
                    "ไม่มีพัสดุรอ – แพ็กและออกใบปะหน้าก่อน แล้วพัสดุจะโผล่ที่นี่",
                    "None waiting – pack and print labels first; parcels appear here.",
                  )}
            </p>
            {openLane.length === 0 ? (
              <Link
                href="/pda/pick"
                className="mt-2 inline-block text-sm font-semibold text-gold underline underline-offset-2"
              >
                → {tr("ไปหยิบออเดอร์", "Go pick orders")}
              </Link>
            ) : null}
          </div>
        ) : (
          <ul className="space-y-2">
            {waiting.map((x) => {
              const order = data.orders.find((o) => o.id === x.orderId);
              return (
                <li
                  key={x.id}
                  className="rounded-lg border border-silver-metal/40 px-3 py-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono text-sm font-semibold text-gold">{x.trackingNo}</div>
                      <div className="mt-0.5 text-xs text-silver-metal">
                        {order?.channelOrderNo ?? "-"}
                        {order ? ` · ${st(order.channel)}` : ""}
                      </div>
                      <div className="mt-1 text-sm text-white">
                        {orderItemSummary(order, data.skus, lang)}
                      </div>
                      <div className="mt-1 text-xs text-silver-metal">
                        {tr("ขนส่ง", "Carrier")}: <b className="text-white">{l(cfg.name)}</b>
                        {x.boxSize ? ` · ${x.boxSize}` : ""}
                      </div>
                    </div>
                    <Button size="sm" onClick={() => stageParcel(x.trackingNo)}>
                      {tr("วางในเลน", "Stage")}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-base font-semibold">
          {tr("พัสดุในเลน", "Parcels in lane")}
          {openLane.length > 0 ? (
            <span className="ml-2 font-mono text-sm font-normal text-silver-metal">({openLane.length})</span>
          ) : null}
        </h2>
        {openLane.length === 0 ? (
          <p className="mb-3 text-sm text-silver-metal">{tr("เลนยังว่าง", "Lane is empty")}</p>
        ) : (
          <ul className="mb-3 space-y-2">
            {openLane.map((x) => {
              const order = data.orders.find((o) => o.id === x.orderId);
              const active = x.trackingNo === highlightTracking;
              return (
                <li
                  key={x.id}
                  className={`rounded-lg border px-3 py-2 transition-colors ${
                    active ? "border-gold bg-gold/15" : "border-silver-metal/30"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className={`font-mono text-sm ${active ? "font-semibold text-gold" : ""}`}>
                        {x.trackingNo}
                      </div>
                      <div className="text-xs text-silver-metal">{order?.channelOrderNo ?? "-"}</div>
                      <div className="mt-0.5 text-xs text-silver-metal">
                        {orderItemSummary(order, data.skus, lang)}
                      </div>
                    </div>
                    <span className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                      {active ? (
                        <Badge tone="neutral">{tr("เพิ่งวาง", "Just staged")}</Badge>
                      ) : null}
                      {x.late ? (
                        <Badge tone="outline" icon="!">
                          {tr("ล่าช้า", "Late")}
                        </Badge>
                      ) : null}
                      <StatusPill status="staged" />
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <Button className="w-full" disabled={openLane.length === 0} onClick={createManifest}>
          ✍ {tr("สร้างใบส่งมอบ", "Create manifest")} ({openLane.length})
        </Button>
        <p className="mt-2 text-xs text-silver-metal">
          {tr(
            "ใบส่งมอบใช้ตอนมอบพัสดุให้คนขับ",
            "Manifests are used at driver handover.",
          )}{" "}
          <Link href="/pda/shipping/manifests" className="text-gold underline underline-offset-2">
            {tr("ใบส่งมอบ", "Manifests")}
          </Link>
        </p>
      </section>
    </div>
  );
}
