"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";

export function PdaHome() {
  const { tr } = useT();
  const data = useWms((s) => s.data);

  useEffect(() => {
    actions.ensureReleasedWaves();
  }, []);
  const qcWaiting = data.asns.filter((a) => !a.qcApproved).length;
  const putawayOpen = data.putaway.filter(
    (p) => p.status === "suggested" || p.status === "in_progress",
  ).length;
  const tiles = [
    {
      href: "/staff/qc",
      icon: "✔",
      title: tr("ตรวจคุณภาพตาม PO (QC)", "QC against PO"),
      sub: tr(
        `${qcWaiting} ASN รอเช็กตามใบ PO`,
        `${qcWaiting} ASN(s) waiting for PO check`,
      ),
    },
    {
      href: "/staff/putaway",
      icon: "⇥",
      title: tr("สแกนเข้าคลัง", "Warehouse scan"),
      sub: tr(
        `${putawayOpen} งานนับ + จัดเก็บหลัง QC`,
        `${putawayOpen} count + putaway task(s) after QC`,
      ),
    },
    {
      href: "/staff/pick",
      icon: "≋",
      title: tr("หยิบสินค้า", "Pick"),
      sub: tr(
        `${data.waves.filter((w) => w.status === "released" || w.status === "picking").length} รอบพร้อมหยิบ`,
        `${data.waves.filter((w) => w.status === "released" || w.status === "picking").length} waves ready`,
      ),
    },
    {
      href: "/staff/shipping",
      icon: "▤",
      title: tr("หยิบเข้าขนส่ง", "Stage to courier"),
      sub: tr(
        `${data.shipments.filter((x) => x.status === "label_printed").length} พัสดุรอวางเลน`,
        `${data.shipments.filter((x) => x.status === "label_printed").length} parcel(s) to stage`,
      ),
    },
    {
      href: "/staff/returns",
      icon: "↩",
      title: tr("รับคืน", "Returns"),
      sub: tr(
        `${data.returns.filter((r) => r.status !== "completed" && r.status !== "rejected").length} รายการค้าง`,
        `${data.returns.filter((r) => r.status !== "completed" && r.status !== "rejected").length} open`,
      ),
    },
  ];
  return (
    <div>
      <h1 className="mb-1 text-xl font-bold">{tr("เมนูหน้างาน", "Floor tasks")}</h1>
      <p className="mb-4 text-sm text-silver-metal">
        {tr(
          "เข้าคลัง: QC → จัดเก็บ · ส่งออก: หยิบ (ออกใบปะหน้าอัตโนมัติ) → ขนส่ง → ส่งมอบ",
          "Inbound: QC → putaway · Outbound: pick (auto-label) → ship → handover",
        )}
      </p>
      <ul className="grid grid-cols-2 gap-3">
        {tiles.map((t) => (
          <li key={t.href}>
            <Link
              href={t.href}
              className="flex min-h-32 flex-col justify-between rounded-lg border-2 border-gold p-4 hover:bg-white/10"
            >
              <span aria-hidden className="text-3xl text-gold">
                {t.icon}
              </span>
              <span>
                <span className="block text-lg font-bold">{t.title}</span>
                <span className="block text-sm text-silver-metal">{t.sub}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
