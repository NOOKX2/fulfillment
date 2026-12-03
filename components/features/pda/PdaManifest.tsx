"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CarrierLogo } from "@/components/features/shipping/CarrierLogo";
import { ManifestSheet } from "@/components/features/shipping/ManifestSheet";
import { PrintSheet } from "@/components/print/PrintSheet";
import { SignaturePad } from "@/components/scan/SignaturePad";
import { Badge, StatusPill } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/form";
import { localDate, localHM } from "@/lib/clock";
import { laneId } from "@/lib/domain/carriers";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { saveSignature } from "@/lib/store/persist";
import { useWms } from "@/lib/store/store";

/** PDA: open manifests for driver handover. */
export function PdaManifestList() {
  const { tr, l } = useT();
  const data = useWms((s) => s.data);
  const open = [...data.manifests]
    .filter((m) => m.status !== "handed_over")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const done = [...data.manifests]
    .filter((m) => m.status === "handed_over")
    .sort((a, b) => (b.signedAt ?? b.createdAt).localeCompare(a.signedAt ?? a.createdAt))
    .slice(0, 5);

  return (
    <div>
      <Link href="/staff/shipping" className="mb-3 inline-block text-sm text-gold-deep underline underline-offset-2">
        ← {tr("รอบขนส่ง", "Shipping rounds")}
      </Link>
      <h1 className="mb-1 text-xl font-bold">{tr("ใบส่งมอบ", "Manifests")}</h1>
      <p className="mb-4 text-sm text-muted">
        {tr("เช็คพัสดุขึ้นรถ แล้วให้คนขับเซ็นรับ", "Confirm parcels onto the truck, then get the driver signature.")}
      </p>

      {open.length === 0 ? (
        <p className="mb-4 text-sm text-muted">
          {tr("ยังไม่มีใบส่งมอบค้าง – สร้างจากเลนขนส่ง", "No open manifests – create one from a carrier lane.")}{" "}
          <Link href="/staff/shipping" className="text-gold-deep underline underline-offset-2">
            {tr("รอบขนส่ง", "Shipping")}
          </Link>
        </p>
      ) : (
        <ul className="mb-6 divide-y-2 divide-silver-metal/40 border-y-2 border-silver-metal/40">
          {open.map((m) => {
            const cfg = data.settings.carriers.find((c) => c.code === m.carrier);
            return (
              <li key={m.id}>
                <Link
                  href={`/staff/shipping/manifests/${m.id}`}
                  className="block min-h-14 border-l-8 border-gold py-3.5 pl-3.5 pr-1 hover:bg-white/5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-lg font-bold">{m.manifestNo}</span>
                    <StatusPill status={m.status} />
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-sm text-muted">
                    {cfg ? <CarrierLogo code={cfg.code} size={28} /> : null}
                    <span>
                      {cfg ? l(cfg.name) : m.carrier} · {m.shipmentIds.length} {tr("พัสดุ", "parcels")}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {done.length > 0 ? (
        <section>
          <h2 className="mb-2 text-base font-semibold">{tr("ส่งมอบล่าสุด", "Recent handovers")}</h2>
          <ul className="space-y-2 text-sm">
            {done.map((m) => (
              <li key={m.id}>
                <Link href={`/staff/shipping/manifests/${m.id}`} className="text-gold-deep underline underline-offset-2">
                  {m.manifestNo}
                </Link>
                <span className="text-muted">
                  {" "}
                  · {m.driverName} · {m.signedAt ? `${localDate(m.signedAt)} ${localHM(m.signedAt)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

/** PDA: confirm parcels on a manifest + driver signature (tap, no scan). */
export function PdaManifestDetail({ manifestId }: { manifestId: string }) {
  const { tr, l, st } = useT();
  const data = useWms((s) => s.data);
  const m = data.manifests.find((x) => x.id === manifestId);
  const [driver, setDriver] = useState("");
  const [plate, setPlate] = useState("");
  const [sig, setSig] = useState<string | null>(null);
  const [sigError, setSigError] = useState(false);

  const rows = useMemo(
    () =>
      (m?.shipmentIds ?? [])
        .map((id) => data.shipments.find((x) => x.id === id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [m, data.shipments],
  );

  if (!m) {
    return (
      <div>
        <p className="text-muted">{tr("ไม่พบใบส่งมอบ", "Manifest not found")}</p>
        <Link href="/staff/shipping/manifests" className="mt-2 inline-block text-sm text-gold-deep underline underline-offset-2">
          ← {tr("ใบส่งมอบ", "Manifests")}
        </Link>
      </div>
    );
  }

  const cfg = data.settings.carriers.find((c) => c.code === m.carrier);
  const scanning = m.status === "draft" || m.status === "scanning";
  const exceptionOf = (id: string) => m.exceptions.find((e) => e.shipmentId === id)?.reason;
  const unresolved = rows.filter((x) => !m.scannedShipmentIds.includes(x.id) && !exceptionOf(x.id)).length;
  const confirmed = m.scannedShipmentIds.length;

  const confirmParcel = (trackingNo: string) => {
    actions.manifestScan({ manifestId: m.id, raw: trackingNo });
  };

  const sign = () => {
    if (!sig) return;
    const key = `manifest-${m.id}`;
    if (!saveSignature(key, sig)) {
      setSigError(true);
      return;
    }
    setSigError(false);
    actions.signManifest({
      manifestId: m.id,
      driverName: driver,
      vehiclePlate: plate,
      signatureKey: key,
    });
  };

  return (
    <div className="space-y-4">
      <Link href="/staff/shipping/manifests" className="inline-block text-sm text-gold-deep underline underline-offset-2">
        ← {tr("ใบส่งมอบ", "Manifests")}
      </Link>

      <div className="flex items-start gap-3">
        {cfg ? <CarrierLogo code={cfg.code} size={44} /> : null}
        <div className="min-w-0">
          <h1 className="font-mono text-xl font-bold">{m.manifestNo}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
            <span>{cfg ? l(cfg.name) : st(m.carrier)}</span>
            {cfg ? (
              <>
                <span>·</span>
                <span className="font-mono">{laneId(cfg)}</span>
              </>
            ) : null}
            <StatusPill status={m.status} />
          </div>
        </div>
      </div>

      {scanning ? (
        <div className="space-y-1.5 rounded-lg border border-silver-metal/40 px-3 py-3">
          <div className="flex justify-between text-sm">
            <span className="tabular-nums font-semibold text-ink">
              {confirmed} / {rows.length} {tr("ขึ้นรถแล้ว", "on truck")}
            </span>
            {unresolved > 0 ? (
              <span className="text-muted">
                {tr("รอ", "Pending")} {unresolved}
              </span>
            ) : null}
          </div>
          <ProgressBar value={confirmed} max={Math.max(rows.length, 1)} />
        </div>
      ) : null}

      <section>
        <h2 className="mb-2 text-base font-semibold">{tr("พัสดุในใบส่งมอบ", "Parcels")}</h2>
        <ul className="divide-y-2 divide-silver-metal/40 border-y-2 border-silver-metal/40">
          {rows.map((x) => {
            const done = m.scannedShipmentIds.includes(x.id);
            const ex = exceptionOf(x.id);
            const order = data.orders.find((o) => o.id === x.orderId);
            return (
              <li
                key={x.id}
                className={`border-l-8 py-3 pl-3.5 pr-1 ${
                  done ? "border-gold/50 bg-gold/10" : "border-gold"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-sm font-semibold text-gold-deep">{x.trackingNo}</div>
                    <div className="text-xs text-muted">
                      {order?.channelOrderNo ?? "-"} · {order?.buyerName ?? ""}
                    </div>
                    {x.late ? (
                      <Badge tone="outline" icon="!">
                        {tr("ล่าช้า", "Late")}
                      </Badge>
                    ) : null}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {done ? (
                      <Badge tone="accent" icon="✓">
                        {tr("ขึ้นรถแล้ว", "On truck")}
                      </Badge>
                    ) : ex ? (
                      <Badge tone="outline" icon="!">
                        {ex === "missing" ? tr("หาย", "Missing") : tr("เสียหาย", "Damaged")}
                      </Badge>
                    ) : scanning ? (
                      <Button size="sm" onClick={() => confirmParcel(x.trackingNo)}>
                        {tr("ขึ้นรถ", "Load")}
                      </Button>
                    ) : (
                      <Badge tone="dashed" icon="○">
                        {tr("รอ", "Pending")}
                      </Badge>
                    )}
                    {scanning && !done && !ex ? (
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            actions.manifestException({
                              manifestId: m.id,
                              shipmentId: x.id,
                              reason: "missing",
                            })
                          }
                        >
                          {tr("หาย", "Missing")}
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            actions.manifestException({
                              manifestId: m.id,
                              shipmentId: x.id,
                              reason: "damaged",
                            })
                          }
                        >
                          {tr("เสีย", "Damaged")}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {scanning ? (
        <div className="space-y-2">
          <Button className="w-full" onClick={() => actions.finishManifest({ manifestId: m.id })}>
            {tr("ปิดรายการ – พร้อมเซ็น", "Finish – ready to sign")}
          </Button>
          {unresolved > 0 ? (
            <p className="text-xs text-muted">
              {tr(
                `เหลือ ${unresolved} ชิ้นที่ยังไม่ยืนยันหรือบันทึกความผิดปกติ`,
                `${unresolved} parcel(s) still unconfirmed or without an exception`,
              )}
            </p>
          ) : null}
        </div>
      ) : null}

      {m.status === "awaiting_signature" ? (
        <section className="space-y-3 rounded-lg border border-gold p-3">
          <h2 className="text-base font-semibold">{tr("คนขับเซ็นรับ", "Driver signature")}</h2>
          <Field label={tr("ชื่อคนขับ", "Driver name")}>
            <Input value={driver} onChange={(e) => setDriver(e.target.value)} className="text-ink" />
          </Field>
          <Field label={tr("ทะเบียนรถ", "Vehicle plate")}>
            <Input value={plate} onChange={(e) => setPlate(e.target.value)} className="text-ink" />
          </Field>
          <div className="rounded bg-white p-1">
            <SignaturePad onChange={setSig} />
          </div>
          {sigError ? (
            <p role="alert" className="text-sm font-semibold text-danger">
              {tr("บันทึกลายเซ็นไม่ได้ – ลบข้อมูลเดโมเก่าในหน้าตั้งค่า", "Could not save signature – clear demo data in Settings.")}
            </p>
          ) : null}
          <Button
            className="w-full"
            disabled={!sig || !driver.trim() || !plate.trim()}
            onClick={sign}
          >
            ✓ {tr("ยืนยันส่งมอบ", "Confirm handover")} ({rows.length})
          </Button>
        </section>
      ) : null}

      {m.status === "handed_over" ? (
        <section className="space-y-3 rounded-lg border border-gold/50 bg-gold/10 p-3" role="status">
          <h2 className="text-base font-semibold text-gold-deep">{tr("ส่งมอบแล้ว", "Handed over")}</h2>
          <p className="text-sm">
            {m.driverName} · {m.vehiclePlate}
            {m.signedAt ? ` · ${localDate(m.signedAt)} ${localHM(m.signedAt)}` : ""}
          </p>
          <Button className="w-full" onClick={() => window.print()}>
            🖨 {tr("พิมพ์ใบส่งมอบ", "Print manifest")}
          </Button>
          <Link href="/staff/shipping" className="inline-block text-sm text-gold-deep underline underline-offset-2">
            ← {tr("กลับรอบขนส่ง", "Back to shipping")}
          </Link>
        </section>
      ) : null}

      <PrintSheet page="a4">
        <ManifestSheet manifestId={m.id} />
      </PrintSheet>
    </div>
  );
}
