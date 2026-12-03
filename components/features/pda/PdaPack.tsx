"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AirwayBill } from "@/components/features/pack/AirwayBill";
import { CarrierLogo } from "@/components/features/shipping/CarrierLogo";
import { PrintSheet } from "@/components/print/PrintSheet";
import { RedBeacon } from "@/components/scan/RedBeacon";
import { StatusPill } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field, Select, Textarea } from "@/components/ui/form";
import { SkuThumb } from "@/components/features/products/SkuThumb";
import { mismatchText, skuLabel, type MismatchDetail } from "@/lib/domain/format";
import type { BoxSize } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";

const BOXES: { key: BoxSize; label: string }[] = [
  { key: "ENV_S", label: "ENV_S" },
  { key: "ENV_M", label: "ENV_M" },
  { key: "BOX_S", label: "BOX_S" },
  { key: "BOX_M", label: "BOX_M" },
  { key: "BOX_L", label: "BOX_L" },
];

const ACTIVE = ["open", "verifying", "verified", "blocked"];

/** PDA: pack + label one order (opened from pick after confirming that order). */
export function PdaPackOrder({ orderId }: { orderId: string }) {
  const { tr, lang, st, l } = useT();
  const router = useRouter();
  const data = useWms((s) => s.data);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [box, setBox] = useState<BoxSize | "">("");
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [bootError, setBootError] = useState<string | null>(null);

  const order = data.orders.find((o) => o.id === orderId);
  const session =
    (sessionId ? data.packSessions.find((p) => p.id === sessionId) : undefined) ??
    data.packSessions.find(
      (p) => p.orderId === orderId && (ACTIVE.includes(p.status) || p.status === "label_issued"),
    );
  const shipment = order?.shipmentId
    ? data.shipments.find((x) => x.id === order.shipmentId)
    : session?.status === "label_issued"
      ? data.shipments.find((x) => x.orderId === orderId)
      : undefined;
  const carrierCfg = order ? data.settings.carriers.find((c) => c.code === order.carrier) : undefined;

  useEffect(() => {
    if (!order) return;
    const existing = data.packSessions.find(
      (p) => p.orderId === orderId && (ACTIVE.includes(p.status) || p.status === "label_issued"),
    );
    if (existing) {
      setSessionId(existing.id);
      return;
    }
    if (order.status === "packed" || order.status === "ready_to_ship" || order.status === "handed_over") {
      // Label already issued — show airway bill via shipment, no new session.
      return;
    }
    if (order.status !== "picked" && order.status !== "packing") {
      setBootError(order.status);
      return;
    }
    const res = actions.startPack({ orderId });
    if (res.ok) setSessionId(res.data.sessionId);
    else setBootError(res.code);
    // Boot once per orderId; store updates refresh via selectors.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  const recentMismatch = session?.mismatches[session.mismatches.length - 1];
  const sinceOverride = session
    ? session.mismatches.filter((m) => !session.supervisorOverride || m.at > session.supervisorOverride.at)
      .length
    : 0;
  const needSupervisor = !!session && session.status === "blocked" && sinceOverride >= 3;

  const suggestedBox: BoxSize = useMemo(() => {
    if (!order) return "ENV_S";
    const skus = order.lines.map((ln) => data.skus.find((k) => k.id === ln.skuId));
    if (skus.every((k) => k?.packClass === "envelope")) {
      return order.lines.reduce((n, ln) => n + ln.qty, 0) > 1 ? "ENV_M" : "ENV_S";
    }
    return skus.some((k) => k?.sizeClass === "XL" || k?.sizeClass === "L") ? "BOX_M" : "BOX_S";
  }, [order, data.skus]);

  const confirmItem = (skuId: string) => {
    if (!session || !ACTIVE.includes(session.status)) return;
    const sku = data.skus.find((k) => k.id === skuId);
    const code = sku?.barcodes[0];
    if (!code) return;
    actions.packScan({ sessionId: session.id, raw: code });
  };

  const issue = () => {
    if (!session) return;
    actions.issueLabel({ sessionId: session.id, boxSize: (box || suggestedBox) as BoxSize });
    setBox("");
  };

  const nextReady = data.orders.find(
    (o) => o.id !== orderId && (o.status === "picked" || o.status === "packing"),
  );

  const goNext = () => {
    if (session?.status === "label_issued") actions.closePack(session.id);
    if (nextReady) router.push(`/staff/pack/${nextReady.id}`);
    else router.push("/staff/pick");
  };

  const beaconMsg = recentMismatch
    ? mismatchText(
      data,
      {
        reason: recentMismatch.reason,
        expectedSkuId: recentMismatch.expectedSkuId,
        scannedSkuId: recentMismatch.scannedSkuId,
      } satisfies MismatchDetail,
      lang,
    )
    : undefined;

  if (!order) {
    return (
      <div>
        <p className="text-silver-metal">{tr("ไม่พบออเดอร์", "Order not found")}</p>
        <Link href="/staff/pick" className="mt-2 inline-block text-sm text-gold underline underline-offset-2">
          ← {tr("รอบหยิบ", "Waves")}
        </Link>
      </div>
    );
  }

  if (bootError && !session) {
    return (
      <div className="space-y-3">
        <Link href="/staff/pick" className="inline-block text-sm text-gold underline underline-offset-2">
          ← {tr("รอบหยิบ", "Waves")}
        </Link>
        <p className="text-silver-metal">
          {tr("แพ็กออเดอร์นี้ไม่ได้", "Cannot pack this order")} ({bootError})
        </p>
        <Link href="/staff/pick" className="text-sm font-semibold text-gold underline underline-offset-2">
          → {tr("ไปหยิบ", "Go to pick")}
        </Link>
      </div>
    );
  }

  const alreadyLabeled =
    !session &&
    !!shipment &&
    (order.status === "packed" || order.status === "ready_to_ship" || order.status === "handed_over");

  if (!session && !alreadyLabeled) {
    return <p className="text-silver-metal">{tr("กำลังเปิดออเดอร์…", "Opening order…")}</p>;
  }

  const labeled = alreadyLabeled || session?.status === "label_issued";

  return (
    <div className="space-y-4">
      <Link href="/staff/pick" className="inline-block text-sm text-gold underline underline-offset-2">
        ← {tr("รอบหยิบ", "Waves")}
      </Link>

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h1 className="font-mono text-xl font-bold">{order.channelOrderNo}</h1>
          <p className="text-sm text-silver-metal">
            {order.buyerName} · {st(order.channel)}
          </p>
          {carrierCfg ? (
            <div className="mt-2 flex items-center gap-2 text-sm">
              <CarrierLogo code={carrierCfg.code} size={28} />
              <span>
                {tr("ขนส่ง", "Carrier")}: <b className="text-white">{l(carrierCfg.name)}</b>
              </span>
            </div>
          ) : null}
        </div>
        <StatusPill status={labeled ? "packed" : session!.status} />
      </div>

      {session && !labeled ? <RedBeacon on={session.redLightOn} message={beaconMsg} /> : null}

      {session && !labeled ? (
        <section>
          <h2 className="mb-2 text-base font-semibold">
            {tr("สินค้าในออเดอร์นี้", "Items in this order")}
          </h2>
          <ul className="space-y-2">
            {session.expected.map((e) => {
              const got = session.scanned.find((x) => x.skuId === e.skuId)?.qty ?? 0;
              const complete = got >= e.qty;
              const sku = data.skus.find((k) => k.id === e.skuId);
              return (
                <li
                  key={e.skuId}
                  className={`rounded-lg border px-3 py-3 ${complete ? "border-gold/50 bg-gold/10" : "border-silver-metal/40"
                    }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <SkuThumb sku={sku} size={56} />
                      <div className="min-w-0">
                        <div className="font-medium">
                          {complete ? "✓ " : "○ "}
                          {skuLabel(sku, lang)}
                        </div>
                        <div className="text-xs text-silver-metal tabular-nums">
                          {got} / {e.qty}
                        </div>
                      </div>
                    </div>
                    {!complete && !session.redLightOn ? (
                      <Button size="sm" onClick={() => confirmItem(e.skuId)}>
                        {tr("ใส่แล้ว", "Packed")}
                      </Button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {labeled && shipment ? (
        <section className="space-y-3 rounded-lg border border-gold/60 bg-gold/10 p-3" role="status">
          <p className="text-base font-bold text-gold">
            ✓ {tr("ออกใบปะหน้าแล้ว", "Label issued")}{" "}
            <span className="font-mono text-white">{shipment.trackingNo}</span>
          </p>
          <div className="overflow-x-auto rounded border border-silver-metal/40 bg-white p-2 text-ink">
            <AirwayBill shipmentId={shipment.id} />
          </div>
          <div className="flex flex-col gap-2">
            <Button className="w-full" onClick={() => window.print()}>
              🖨 {tr("พิมพ์ใบปะหน้า", "Print label")}
            </Button>
            <Link
              href={`/staff/shipping/${shipment.carrier}`}
              className="inline-flex min-h-11 items-center justify-center rounded-control bg-gold px-4 text-sm font-semibold text-ink"
            >
              → {tr("ไปวางเลนขนส่ง", "Go to shipping lane")}
            </Link>
            <Button variant="secondary" className="w-full" onClick={goNext}>
              {nextReady ? tr("แพ็กออเดอร์ถัดไป", "Pack next order") : tr("กลับไปหยิบ", "Back to pick")}
            </Button>
          </div>
        </section>
      ) : session ? (
        <section className="space-y-3 rounded-lg border border-silver-metal/40 p-3">
          <h2 className="text-base font-semibold">{tr("ออกใบปะหน้า", "Issue label")}</h2>
          <Field
            label={tr("ขนาดกล่อง/ซอง", "Box / envelope")}
            hint={tr(`แนะนำ ${suggestedBox}`, `Suggested ${suggestedBox}`)}
          >
            <Select
              value={box || suggestedBox}
              onChange={(e) => setBox(e.target.value as BoxSize)}
              className="text-ink"
            >
              {BOXES.map((b) => (
                <option key={b.key} value={b.key}>
                  {b.label}
                </option>
              ))}
            </Select>
          </Field>
          <Button
            size="lg"
            className="w-full"
            disabled={session.status !== "verified" || session.redLightOn}
            onClick={issue}
          >
            🏷 {tr("ออกใบปะหน้า", "Issue label")}
          </Button>
          {session.status !== "verified" ? (
            <p className="text-sm text-silver-metal">
              {session.redLightOn
                ? tr("ไฟแดงติดอยู่ – ออกใบปะหน้าไม่ได้", "Red light on – label blocked")
                : tr("ยืนยันสินค้าในออเดอร์ให้ครบก่อน", "Confirm every item in this order first")}
            </p>
          ) : null}

          {session.status === "blocked" ? (
            <div className="space-y-2 rounded-lg border-2 border-dashed border-gold p-3">
              {recentMismatch?.reason === "over_qty" && !needSupervisor ? (
                <Button size="sm" variant="secondary" onClick={() => actions.packClearAlarm(session.id)}>
                  {tr("เอาออกแล้ว – ปิดไฟแดง", "Removed – clear alarm")}
                </Button>
              ) : null}
              {needSupervisor ? (
                <p className="text-sm font-semibold">
                  {tr("ผิดซ้ำ 3 ครั้ง – ต้องให้หัวหน้างานอนุมัติ", "3 mismatches – supervisor required")}
                </p>
              ) : null}
              <Button size="sm" variant="secondary" onClick={() => setOverrideOpen(true)}>
                🔑 {tr("หัวหน้างานปลดล็อก", "Supervisor override")}
              </Button>
            </div>
          ) : null}
        </section>
      ) : null}

      {session ? (
        <Dialog
          open={overrideOpen}
          onClose={() => setOverrideOpen(false)}
          title={tr("หัวหน้างานปลดล็อก", "Supervisor override")}
          footer={
            <>
              <Button variant="secondary" onClick={() => setOverrideOpen(false)}>
                {tr("ยกเลิก", "Cancel")}
              </Button>
              <Button
                disabled={!reason.trim()}
                onClick={() => {
                  const res = actions.packOverride({ sessionId: session.id, reason });
                  if (res.ok) {
                    setOverrideOpen(false);
                    setReason("");
                  }
                }}
              >
                {tr("ยืนยัน", "Confirm")}
              </Button>
            </>
          }
        >
          <Field label={tr("เหตุผล", "Reason")}>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </Dialog>
      ) : null}

      {shipment ? (
        <PrintSheet page="awb">
          <AirwayBill shipmentId={shipment.id} />
        </PrintSheet>
      ) : null}
    </div>
  );
}
