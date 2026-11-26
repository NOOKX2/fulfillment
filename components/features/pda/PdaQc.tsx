"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { Field, Select, Textarea } from "@/components/ui/form";
import { Stepper } from "@/components/ui/Stepper";
import { fmtDate, QcStatusBadge } from "@/components/features/inbound/qcCells";
import { PoChecklistPrintButton } from "@/components/features/inbound/PoChecklistSheet";
import { skuLabel } from "@/lib/domain/format";
import type { Asn, QcCheckKey, ReceiptLine } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";

const CHECKS: { key: QcCheckKey; th: string; en: string }[] = [
  { key: "packaging", th: "บรรจุภัณฑ์สมบูรณ์", en: "Packaging intact" },
  { key: "label", th: "ฉลาก/บาร์โค้ดตรงตาม PO", en: "Label / barcode matches PO" },
  { key: "quantity", th: "รายการตรงตามใบ PO", en: "Lines match the PO" },
  { key: "damage", th: "ไม่มีรอยชำรุด", en: "No visible damage" },
  { key: "expiry", th: "วันหมดอายุเพียงพอ", en: "Enough shelf life" },
];

const REASONS = [
  { code: "damaged", th: "ชำรุด/เสียหาย", en: "Damaged" },
  { code: "label_wrong", th: "ฉลากผิด / ไม่ตรง PO", en: "Wrong label / not on PO" },
  { code: "short_shelf_life", th: "อายุสินค้าสั้น", en: "Short shelf life" },
  { code: "suspect_fake", th: "สงสัยของไม่แท้", en: "Suspected counterfeit" },
  { code: "other", th: "อื่น ๆ", en: "Other" },
];

function asnPending(a: Asn, receipts: ReceiptLine[]) {
  return receipts.filter((r) => r.asnId === a.id && r.qty - r.qcDone > 0);
}

function asnFinished(a: Asn, receipts: ReceiptLine[]) {
  return receipts.filter((r) => r.asnId === a.id && r.qty > 0 && r.qcDone >= r.qty);
}

/** PDA QC - first inbound step: check goods quality against the PO, then hand off to warehouse scan. */
export function PdaQc() {
  const { tr, lang, l } = useT();
  const data = useWms((s) => s.data);
  const router = useRouter();
  const asnFilter = useSearchParams().get("asn");
  const [openId, setOpenId] = useState<string | null>(null);
  const [inspect, setInspect] = useState(0);
  const [hold, setHold] = useState(0);
  const [quarantine, setQuarantine] = useState(0);
  const [checks, setChecks] = useState<Record<QcCheckKey, boolean>>({
    packaging: true,
    label: true,
    quantity: true,
    damage: true,
    expiry: true,
  });
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");

  const openAsns = useMemo(
    () =>
      data.asns
        .filter((a) => !a.qcApproved)
        .filter((a) => !asnFilter || a.id === asnFilter)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [data.asns, asnFilter],
  );

  const filterAsn = asnFilter
    ? data.asns.find((a) => a.id === asnFilter)
    : undefined;

  const activeAsn = filterAsn && !filterAsn.qcApproved ? filterAsn : undefined;
  const queue = activeAsn ? asnPending(activeAsn, data.receipts) : [];
  const finished = activeAsn ? asnFinished(activeAsn, data.receipts) : [];

  const receipt = data.receipts.find((r) => r.id === openId) ?? null;
  const remaining = receipt ? receipt.qty - receipt.qcDone : 0;
  const pass = inspect - hold - quarantine;
  const bad = hold + quarantine > 0;
  const valid = !!receipt && inspect > 0 && pass >= 0 && (!bad || !!reason);

  const openAsn = (id: string) => {
    actions.stageAsnForQc(id);
    router.push(`/pda/qc?asn=${id}`);
  };

  const openDialog = (r: ReceiptLine) => {
    setOpenId(r.id);
    setInspect(r.qty - r.qcDone);
    setHold(0);
    setQuarantine(0);
    setChecks({
      packaging: true,
      label: true,
      quantity: true,
      damage: true,
      expiry: true,
    });
    setReason("");
    setNote("");
  };

  const submit = () => {
    if (!receipt) return;
    const res = actions.submitQc({
      receiptLineId: receipt.id,
      qtyPass: pass,
      qtyHold: hold,
      qtyQuarantine: quarantine,
      checks: CHECKS.map((c) => ({ key: c.key, ok: checks[c.key] })),
      reasonCode: bad ? reason : undefined,
      note: note.trim() || undefined,
    });
    if (res.ok) setOpenId(null);
  };

  // ASN picker - QC is the first PDA stop for inbound goods.
  if (!activeAsn) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-bold">
          {tr("ตรวจคุณภาพตาม PO (QC)", "QC against PO")}
        </h1>
        <p className="text-sm text-silver-metal">
          {tr(
            "ขั้นแรก: เช็กของว่าตรงใบ PO และคุณภาพผ่าน ก่อนส่งฝ่ายสแกนเข้าคลัง",
            "Step 1: check goods match the PO and pass quality, then hand off to warehouse scan.",
          )}
        </p>
        {asnFilter && !filterAsn ? (
          <p className="text-silver-metal">{tr("ไม่พบ ASN", "ASN not found")}</p>
        ) : null}
        {openAsns.length === 0 ? (
          <p className="text-silver-metal">
            {tr("ไม่มี ASN รอ QC", "No ASNs waiting for QC")} ·{" "}
            <Link
              href="/pda/putaway"
              className="text-gold underline underline-offset-2"
            >
              {tr("ไปสแกนเข้าคลัง", "Go to warehouse scan")}
            </Link>
          </p>
        ) : null}
        <ul className="space-y-3">
          {openAsns.map((a) => {
            const po = data.pos.find((p) => p.id === a.poId);
            const sup = data.suppliers.find((s) => s.id === a.supplierId);
            const pending = asnPending(a, data.receipts).length;
            const doneLots = asnFinished(a, data.receipts).length;
            const exp = a.lines.reduce((n, ln) => n + ln.expectedQty, 0);
            return (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => openAsn(a.id)}
                  className="block w-full rounded-lg border border-silver-metal/50 p-4 text-left hover:border-gold"
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="font-mono text-lg font-bold">{a.asnNo}</span>
                    <Badge tone={pending > 0 || doneLots === 0 ? "outline" : "solid"}>
                      {pending > 0
                        ? tr(`รอตรวจ ${pending} ล็อต`, `${pending} lots left`)
                        : doneLots > 0
                          ? tr("ตรวจครบ · รออนุมัติ", "Done · await approve")
                          : tr("เริ่มตรวจตาม PO", "Start PO check")}
                    </Badge>
                  </div>
                  <div className="mb-1 text-sm text-silver-metal">
                    PO {po?.poNo ?? "-"} · {sup ? l(sup.name) : "-"}
                    {a.dockDoor ? ` · ${tr("ประตู", "dock")} ${a.dockDoor}` : ""}
                  </div>
                  <div className="text-sm tabular-nums text-silver-metal">
                    {tr("ตาม PO", "PO")} {exp} {tr("ชิ้น", "pcs")} · {a.lines.length}{" "}
                    {tr("รายการ", "lines")}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  const po = data.pos.find((p) => p.id === activeAsn.poId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Link
            href="/pda/qc"
            className="mb-1 inline-block text-sm text-gold underline underline-offset-2"
          >
            ← {tr("คิว QC ทั้งหมด", "All QC queue")}
          </Link>
          <h1 className="font-mono text-xl font-bold">{activeAsn.asnNo}</h1>
          <p className="text-sm text-silver-metal">
            PO {po?.poNo ?? "-"} ·{" "}
            {tr("เช็กคุณภาพตามใบ PO ก่อนส่งสแกนเข้าคลัง", "Check quality vs PO before warehouse scan")}
          </p>
        </div>
        <PoChecklistPrintButton asnId={activeAsn.id} onDark />
      </div>

      {queue.length === 0 && finished.length === 0 ? (
        <Button className="w-full min-h-12" onClick={() => openAsn(activeAsn.id)}>
          {tr("เตรียมของเข้าคิวตรวจตาม PO", "Stage goods for PO QC")}
        </Button>
      ) : null}

      {queue.length === 0 && finished.length > 0 ? (
        <p className="rounded-lg border border-success/40 bg-success/10 p-3 text-sm">
          {tr(
            "ตรวจครบแล้ว – รอ console อนุมัติ QC แล้วฝ่ายสแกนเข้าคลังจะนับและจัดเก็บ",
            "Inspection complete - after console approves QC, warehouse scan will count and put away.",
          )}{" "}
          <Link href="/pda/putaway" className="text-gold underline underline-offset-2">
            {tr("ไปสแกนเข้าคลัง", "Warehouse scan")}
          </Link>
        </p>
      ) : null}

      {queue.length > 0 ? (
        <>
          <h2 className="text-base font-semibold">
            {tr("ล็อตรอตรวจคุณภาพ", "Lots awaiting QC")}
          </h2>
          <ul className="space-y-3">
            {queue.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => openDialog(r)}
                  className="block w-full rounded-lg border border-silver-metal/50 p-4 text-left hover:border-gold"
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="font-bold">
                      {skuLabel(data.skus.find((k) => k.id === r.skuId), lang)}
                    </span>
                    <QcStatusBadge r={r} data={data} tr={tr} />
                  </div>
                  <div className="mb-2 text-sm text-silver-metal">
                    {tr("ล็อต", "Lot")} {r.lotNo} · {fmtDate(r.expiryDate)} · {r.qty}{" "}
                    {tr("ชิ้น", "pcs")}
                  </div>
                  <div className="mb-1 text-sm tabular-nums">
                    {r.qcDone} / {r.qty}
                  </div>
                  <ProgressBar value={r.qcDone} max={r.qty} />
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {finished.length > 0 ? (
        <section className="mt-4" aria-labelledby="pda-qc-done">
          <h2 id="pda-qc-done" className="mb-3 text-base font-semibold text-silver-metal">
            {tr("ตรวจ QC สำเร็จแล้ว", "QC complete")}
          </h2>
          <ul className="space-y-3">
            {finished.map((r) => (
              <li
                key={r.id}
                className="rounded-lg border border-success/40 bg-success/10 p-4"
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-bold">
                    {skuLabel(data.skus.find((k) => k.id === r.skuId), lang)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-success">
                    <span aria-hidden>✓</span>
                    {tr("ตรง PO / ผ่าน", "Matches PO / passed")}
                  </span>
                </div>
                <div className="text-sm tabular-nums text-silver-metal">
                  {tr("ล็อต", "Lot")} {r.lotNo} · {r.qcDone}/{r.qty} {tr("ชิ้น", "pcs")}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Dialog
        open={!!receipt}
        onClose={() => setOpenId(null)}
        title={
          receipt
            ? `QC · ${skuLabel(
                data.skus.find((k) => k.id === receipt.skuId),
                lang,
              )}`
            : ""
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenId(null)}>
              {tr("ยกเลิก", "Cancel")}
            </Button>
            <Button disabled={!valid} onClick={submit}>
              {tr("บันทึกผล QC", "Save QC result")}
            </Button>
          </>
        }
      >
        {receipt ? (
            <div className="space-y-4">
              <p className="text-sm text-muted">
                {tr(
                  `เช็กตาม PO · ค้างตรวจ ${remaining} ชิ้น · ล็อต ${receipt.lotNo}`,
                  `Check vs PO · ${remaining} pending · lot ${receipt.lotNo}`,
                )}
              </p>
              <fieldset>
                <legend className="mb-1 text-sm font-semibold">
                  {tr("รายการตรวจคุณภาพ", "Quality checklist")}
                </legend>
                {CHECKS.map((c) => (
                  <label
                    key={c.key}
                    className="flex min-h-11 items-center gap-3 text-sm"
                  >
                    <input
                      type="checkbox"
                      className="size-5 accent-gold-deep"
                      checked={checks[c.key]}
                      onChange={(e) =>
                        setChecks({ ...checks, [c.key]: e.target.checked })
                      }
                    />
                    {tr(c.th, c.en)}
                  </label>
                ))}
              </fieldset>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1 text-sm font-medium">
                    {tr("จำนวนที่ตรวจ", "Quantity inspected")}
                  </div>
                  <Stepper
                    label={tr("จำนวนที่ตรวจ", "Quantity inspected")}
                    value={inspect}
                    min={1}
                    max={remaining}
                    onChange={(n) => {
                      setInspect(n);
                      if (hold + quarantine > n) {
                        setHold(0);
                        setQuarantine(0);
                      }
                    }}
                  />
                </div>
                <div>
                  <div className="mb-1 text-sm font-medium">
                    {tr("ผ่าน (คำนวณ)", "Pass (calculated)")}
                  </div>
                  <Badge tone={pass > 0 ? "solid" : "neutral"}>{pass}</Badge>
                </div>
                <div>
                  <div className="mb-1 text-sm font-medium">
                    {tr("พัก (Hold)", "Hold")}
                  </div>
                  <Stepper
                    label={tr("พัก", "Hold")}
                    value={hold}
                    min={0}
                    max={inspect - quarantine}
                    onChange={setHold}
                  />
                </div>
                <div>
                  <div className="mb-1 text-sm font-medium">
                    {tr("กักกัน", "Quarantine")}
                  </div>
                  <Stepper
                    label={tr("กักกัน", "Quarantine")}
                    value={quarantine}
                    min={0}
                    max={inspect - hold}
                    onChange={setQuarantine}
                  />
                </div>
              </div>

              {bad ? (
                <Field label={tr("เหตุผล (จำเป็น)", "Reason (required)")}>
                  <Select
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  >
                    <option value="">{tr("เลือก…", "Select…")}</option>
                    {REASONS.map((r) => (
                      <option key={r.code} value={r.code}>
                        {tr(r.th, r.en)}
                      </option>
                    ))}
                  </Select>
                </Field>
              ) : null}
              <Field label={tr("หมายเหตุ", "Note")}>
                <Textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </Field>
            </div>
        ) : null}
      </Dialog>
    </div>
  );
}
