"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Badge, StatusPill } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardTitle,
  EmptyState,
  PageHeader,
  ProgressBar,
} from "@/components/ui/Card";
import { PoChecklistPrintButton } from "./PoChecklistSheet";
import { ProductCell } from "./qcCells";
import { asnTotals, pendingQcLots } from "@/lib/domain/inboundStage";
import type { AsnLine } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";

type StepState = "done" | "active" | "todo";
export type AsnDetailContext = "qc" | "putaway";

/** Per-ASN board: QC approve under inbound, warehouse-scan progress under putaway. */
export function AsnDetail({
  asnId,
  context = "qc",
}: {
  asnId: string;
  context?: AsnDetailContext;
}) {
  const { tr, l, lang } = useT();
  const router = useRouter();
  const data = useWms((s) => s.data);
  const asn = data.asns.find((a) => a.id === asnId);
  const backHref = context === "putaway" ? "/console/putaway" : "/console/inbound/qc";
  const putawayHref = `/console/putaway/asn/${asnId}`;

  useEffect(() => {
    if (context === "qc" && asn?.qcApproved) {
      router.replace(putawayHref);
    }
  }, [context, asn?.qcApproved, putawayHref, router]);

  if (!asn) {
    return (
      <EmptyState>
        {tr("ไม่พบ ASN นี้", "ASN not found")}{" "}
        <Link href={backHref} className="text-gold-deep underline">
          {tr("กลับ", "Back")}
        </Link>
      </EmptyState>
    );
  }

  if (context === "qc" && asn.qcApproved) {
    return (
      <EmptyState>
        {tr("ASN นี้ผ่าน QC แล้ว — ไปหน้าสแกนเข้าคลัง", "QC approved — open warehouse scan")}{" "}
        <Link href={putawayHref} className="text-gold-deep underline">
          {tr("เปิด", "Open")}
        </Link>
      </EmptyState>
    );
  }

  const supplier = data.suppliers.find((x) => x.id === asn.supplierId);
  const po = data.pos.find((p) => p.id === asn.poId);
  const receipts = data.receipts.filter((r) => r.asnId === asn.id);
  const { exp } = asnTotals(asn);
  const qcLots = pendingQcLots(asn, data).length;
  const qcTotal = receipts.reduce((n, x) => n + x.qty, 0);
  const qcDoneQty = receipts.reduce((n, x) => n + x.qcDone, 0);
  const ptasks = data.putaway.filter(
    (pt) =>
      pt.status !== "cancelled" &&
      receipts.some((r) => r.skuId === pt.skuId && r.lotNo === pt.lotNo),
  );
  const totalCount = ptasks.length;
  const scannedCount = ptasks.filter((pt) => pt.status === "completed").length;
  const p3 = !!asn.qcApproved;
  const receiptsWithQty = receipts.filter((r) => r.qty > 0);
  const readyToApprove = receiptsWithQty.length > 0 && qcLots === 0 && !p3;

  const lineStatus = (ln: AsnLine) => {
    const lots = receipts.filter((r) => r.skuId === ln.skuId);
    const qty = lots.reduce((n, r) => n + r.qty, 0);
    const qcDone = lots.reduce((n, r) => n + r.qcDone, 0);
    const pending = lots.filter((r) => r.qty - r.qcDone > 0).length;
    const tasks = data.putaway.filter(
      (t) =>
        t.status !== "cancelled" &&
        lots.some((r) => r.skuId === t.skuId && r.lotNo === t.lotNo),
    );
    const putDone = tasks.filter((t) => t.status === "completed").length;
    const putOpen = tasks.filter(
      (t) => t.status === "suggested" || t.status === "in_progress",
    ).length;

    if (asn.putawayApproved || (tasks.length > 0 && putDone === tasks.length && p3)) {
      return {
        badge: (
          <Badge tone="neutral" icon="✓">
            {tr("เข้าคลังแล้ว", "In warehouse")}
          </Badge>
        ),
        detail: tr(`สแกนครบ ${putDone} งาน`, `${putDone} putaway done`),
        bar: { value: putDone, max: Math.max(tasks.length, 1) },
      };
    }
    if (p3 && (putOpen > 0 || (tasks.length > 0 && putDone < tasks.length))) {
      return {
        badge: (
          <Badge tone="outline" icon="⇥">
            {tr("รอ PDA สแกนเข้าคลัง", "Awaiting PDA warehouse scan")}
          </Badge>
        ),
        detail: tr(
          `PDA สแกนแล้ว ${putDone}/${tasks.length}`,
          `PDA scanned ${putDone}/${tasks.length}`,
        ),
        bar: { value: putDone, max: Math.max(tasks.length, 1) },
      };
    }
    if (p3 && tasks.length === 0 && qcDone >= Math.max(qty, 1) && qty > 0) {
      return {
        badge: (
          <Badge tone="dashed" icon="○">
            {tr("QC ผ่าน · รองานเข้าคลัง", "QC passed · await putaway task")}
          </Badge>
        ),
        detail: tr(`QC ${qcDone}/${qty}`, `QC ${qcDone}/${qty}`),
        bar: { value: qcDone, max: Math.max(qty, 1) },
      };
    }
    if (lots.length > 0 && pending > 0) {
      return {
        badge: (
          <Badge tone="outline" icon="●">
            {tr("กำลังตรวจ QC", "QC in progress")}
          </Badge>
        ),
        detail: tr(`QC ${qcDone}/${qty} · เหลือ ${pending} ล็อต`, `QC ${qcDone}/${qty} · ${pending} lot(s)`),
        bar: { value: qcDone, max: Math.max(qty, 1) },
      };
    }
    if (lots.length > 0 && pending === 0 && !p3) {
      return {
        badge: (
          <Badge tone="accent" icon="●">
            {tr("ตรวจครบ · รออนุมัติ QC", "QC done · await approve")}
          </Badge>
        ),
        detail: tr(`QC ${qcDone}/${qty}`, `QC ${qcDone}/${qty}`),
        bar: { value: qcDone, max: Math.max(qty, 1) },
      };
    }
    return {
      badge: (
        <Badge tone="dashed" icon="○">
          {tr("รอเข้าคิว QC", "Waiting for QC")}
        </Badge>
      ),
      detail: tr(`ตาม PO ${ln.expectedQty} ชิ้น`, `PO ${ln.expectedQty} pcs`),
      bar: { value: 0, max: Math.max(ln.expectedQty, 1) },
    };
  };

  const steps: { title: string; sub: string; state: StepState; href?: string }[] = [
    {
      title: tr("1. ตรวจคุณภาพตาม PO (QC)", "1. Quality check vs PO (QC)"),
      sub: p3
        ? tr(`ผ่านแล้ว · QC ${qcDoneQty}/${Math.max(qcTotal, exp)} ชิ้น`, `Passed · QC ${qcDoneQty}/${Math.max(qcTotal, exp)}`)
        : qcTotal > 0
          ? tr(
              `กำลังตรวจ · ${qcDoneQty}/${qcTotal} · เหลือ ${qcLots} ล็อต`,
              `Inspecting · ${qcDoneQty}/${qcTotal} · ${qcLots} lot(s) left`,
            )
          : tr("รอเริ่มตรวจที่คิว QC", "Waiting to start in QC queue"),
      state: p3 ? "done" : "active",
      // Stay on this status page for the QC step - queue approve lives under QC menu.
      href: undefined,
    },
    {
      title: tr("2. สแกนเข้าคลัง (PDA)", "2. Warehouse scan (PDA)"),
      sub: !p3
        ? tr("ต้องผ่าน QC ก่อน", "QC must pass first")
        : asn.putawayApproved
          ? tr("เสร็จสิ้น", "Done")
          : tr(
              `รอ PDA สแกน · ทำแล้ว ${scannedCount}/${Math.max(totalCount, 1)} งาน`,
              `Waiting for PDA · ${scannedCount}/${Math.max(totalCount, 1)} done`,
            ),
      state: !p3 ? "todo" : asn.putawayApproved ? "done" : "active",
      href: undefined,
    },
  ];

  const pillBtn =
    "inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-control px-3 text-sm font-semibold";

  const th =
    "px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted";

  const approve = () => {
    const r = actions.approveQc(asn.id);
    if (r.ok) router.push(putawayHref);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          context === "putaway"
            ? `${tr("สแกนเข้าคลัง", "Warehouse scan")} · ${asn.asnNo}`
            : `${tr("ตรวจคุณภาพ", "Quality control")} · ${asn.asnNo}`
        }
        subtitle={`${supplier ? l(supplier.name) : ""} · PO ${po?.poNo ?? "-"} · ${tr("คาดว่าจะถึง", "expected")} ${asn.expectedAt}${asn.dockDoor ? ` · ${tr("ประตู", "dock")} ${asn.dockDoor}` : ""}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {context === "qc" ? <PoChecklistPrintButton asnId={asn.id} /> : null}
            <StatusPill status={asn.status} />
          </div>
        }
      />

      <nav
        aria-label={tr("นำทาง", "Navigation")}
        className="flex flex-wrap items-center justify-between gap-2"
      >
        <Link href={backHref} className={`${pillBtn} border border-ink text-ink hover:bg-silver`}>
          <span aria-hidden>←</span> {tr("กลับ", "Back")}
        </Link>
        {context === "qc" ? (
          <Button
            size="sm"
            onClick={approve}
            disabled={!readyToApprove}
            title={
              readyToApprove
                ? undefined
                : receiptsWithQty.length === 0
                  ? tr("รอตรวจที่ PDA ตามใบ PO ก่อน", "Inspect on PDA against the PO first")
                  : tr("รอตรวจครบทุกล็อตก่อน", "Inspect every lot first")
            }
          >
            ✓ {tr("อนุมัติ QC", "Approve QC")}
          </Button>
        ) : asn.putawayApproved ? (
          <span
            aria-disabled="true"
            className={`${pillBtn} cursor-default border border-success bg-success/10 text-success`}
          >
            ✓ {tr("เข้าคลังครบ", "In warehouse")}
          </span>
        ) : (
          <span
            aria-disabled="true"
            title={tr(
              "รอฝั่ง PDA เลือกช่องเก็บเข้าคลัง",
              "Waiting for PDA to put items into warehouse bins",
            )}
            className={`${pillBtn} cursor-default border border-dashed border-ink/30 bg-silver text-muted`}
          >
            {tr("รอ PDA เก็บ", "Awaiting PDA putaway")}
          </span>
        )}
      </nav>

      <Card>
        <CardTitle>
          {context === "putaway"
            ? tr("ความคืบหน้าเข้าคลัง", "Warehouse scan progress")
            : tr("ภาพรวมขั้นตอน", "Pipeline overview")}
        </CardTitle>
        <ol className="flex flex-col gap-2 md:flex-row md:items-center">
          {steps.map((s, i) => (
            <li
              key={s.title}
              className="flex flex-1 items-center gap-2"
              aria-current={s.state === "active" ? "step" : undefined}
            >
              <div
                className={`flex-1 rounded-md border-2 px-3 py-1.5 ${
                  s.state === "done"
                    ? "border-gold-deep bg-gold text-ink"
                    : s.state === "active"
                      ? "border-gold bg-white text-ink"
                      : "border-dashed border-muted bg-white text-muted"
                }`}
              >
                <div className="flex items-center gap-1.5 text-sm font-semibold">
                  <span aria-hidden>
                    {s.state === "done" ? "✓" : s.state === "active" ? "●" : "○"}
                  </span>
                  {s.title}
                </div>
                <div className={`text-[11px] leading-tight ${s.state === "active" ? "text-muted" : ""}`}>
                  {s.sub}
                </div>
                {s.href ? (
                  <Link
                    href={s.href}
                    className="mt-1 inline-block text-xs font-semibold text-gold-deep underline underline-offset-2"
                  >
                    {tr("เปิดหน้านี้ →", "Open page →")}
                  </Link>
                ) : null}
              </div>
              {i < steps.length - 1 ? (
                <span aria-hidden className="hidden text-base text-muted md:inline">
                  →
                </span>
              ) : null}
            </li>
          ))}
        </ol>
      </Card>

      <Card>
        <CardTitle>{tr("สถานะสินค้าแต่ละรายการ", "Status per item")}</CardTitle>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] border-collapse text-sm">
            <thead className="border-b border-silver-metal">
              <tr>
                <th className={th}>{tr("สินค้า", "Product")}</th>
                <th className={`${th} text-right`}>{tr("ตาม PO", "PO qty")}</th>
                <th className={th}>{tr("ความคืบหน้า", "Progress")}</th>
                <th className={th}>{tr("สถานะ", "Status")}</th>
                <th className={th}>{tr("รายละเอียด", "Detail")}</th>
              </tr>
            </thead>
            <tbody>
              {asn.lines.map((ln) => {
                const st = lineStatus(ln);
                return (
                  <tr key={ln.id} className="border-b border-silver hover:bg-silver/40">
                    <td className="px-3 py-2">
                      <ProductCell sku={data.skus.find((k) => k.id === ln.skuId)} lang={lang} />
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums font-semibold">
                      {ln.expectedQty}
                    </td>
                    <td className="px-3 py-2">
                      <div className="w-40">
                        <ProgressBar value={st.bar.value} max={st.bar.max} />
                      </div>
                    </td>
                    <td className="px-3 py-2">{st.badge}</td>
                    <td className="px-3 py-2 text-sm text-muted">{st.detail}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
