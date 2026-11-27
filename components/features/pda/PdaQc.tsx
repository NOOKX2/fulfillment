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
import { AsnStockPrintButton, asnStockRows } from "@/components/features/putaway/AsnStockSheet";
import { asnSetLabel, skuLabel } from "@/lib/domain/format";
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
  const { tr, lang } = useT();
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
        <h1 className="text-xl font-bold">{tr("ตรวจคุณภาพ (QC)", "Quality control")}</h1>
        {asnFilter && !filterAsn ? (
          <p className="text-silver-metal">{tr("ไม่พบ ASN", "ASN not found")}</p>
        ) : null}
        {openAsns.length === 0 ? (
          <p className="text-silver-metal">
            {tr("ไม่มีคิว QC", "No QC queue")} ·{" "}
            <Link href="/pda/putaway" className="text-gold underline underline-offset-2">
              {tr("เข้าคลัง", "Putaway")}
            </Link>
          </p>
        ) : null}
        <ul className="space-y-3">
          {openAsns.map((a) => {
            const po = data.pos.find((p) => p.id === a.poId);
            const pending = asnPending(a, data.receipts).length;
            const doneLots = asnFinished(a, data.receipts).length;
            const itemCount = a.lines.length;
            return (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => openAsn(a.id)}
                  className="block w-full rounded-lg border border-silver-metal/50 p-4 text-left hover:border-gold"
                >
                  <div className="mb-1 flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-lg font-bold leading-snug">
                        {asnSetLabel(data, a, lang)}
                      </div>
                      <div className="mt-0.5 text-sm text-silver-metal">
                        {tr(`${itemCount} รายการในชุด`, `${itemCount} items in set`)}
                      </div>
                    </div>
                    <Badge tone={pending > 0 || doneLots === 0 ? "outline" : "solid"} className="shrink-0">
                      {pending > 0
                        ? tr(`รอ ${pending} ล็อต`, `${pending} lots`)
                        : doneLots > 0
                          ? tr("รออนุมัติ", "Await approve")
                          : tr("เริ่มตรวจ", "Start")}
                    </Badge>
                  </div>
                  <div className="text-sm text-silver-metal">
                    <span className="font-mono">{a.asnNo}</span>
                    <span className="mx-1.5">·</span>
                    {po?.poNo ?? "-"}
                    {a.dockDoor ? (
                      <>
                        <span className="mx-1.5">·</span>
                        {a.dockDoor}
                      </>
                    ) : null}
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
  const setName = asnSetLabel(data, activeAsn, lang);
  const stockHints = useMemo(
    () => asnStockRows(data, activeAsn, lang),
    [data, activeAsn, lang],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <Link
            href="/pda/qc"
            className="mb-1 inline-block text-sm text-gold underline underline-offset-2"
          >
            ← {tr("คิว QC", "QC queue")}
          </Link>
          <h1 className="text-xl font-bold leading-snug">{setName}</h1>
          <p className="text-sm text-silver-metal">
            <span className="font-mono">{activeAsn.asnNo}</span>
            <span className="mx-1.5">·</span>
            {po?.poNo ?? "-"}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <PoChecklistPrintButton asnId={activeAsn.id} onDark />
          <AsnStockPrintButton asnId={activeAsn.id} onDark />
        </div>
      </div>

      <section aria-labelledby="pda-qc-set-items">
        <h2 id="pda-qc-set-items" className="mb-2 text-base font-semibold">
          {tr("สินค้าในชุด", "Items in set")}
          <span className="ml-2 text-sm font-normal text-silver-metal">
            {stockHints.length}
          </span>
        </h2>
        <ul className="space-y-2">
          {stockHints.map((row) => (
            <li
              key={row.lineId}
              className="rounded-lg border border-silver-metal/40 px-3 py-2.5"
            >
              <div className="font-semibold leading-snug">{row.name}</div>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-sm text-silver-metal">
                <span>{row.qtyLabel}</span>
                {row.primaryPath ? (
                  <span className="font-mono font-semibold text-gold">→ {row.primaryPath}</span>
                ) : (
                  <span>{tr("ยังไม่มีช่องแนะนำ", "No bin yet")}</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {queue.length === 0 && finished.length === 0 ? (
        <Button className="w-full min-h-12" onClick={() => openAsn(activeAsn.id)}>
          {tr("เริ่มคิวตรวจ", "Start QC queue")}
        </Button>
      ) : null}

      {queue.length === 0 && finished.length > 0 ? (
        <p className="rounded-lg border border-success/40 bg-success/10 p-3 text-sm">
          {tr("ตรวจครบ — รออนุมัติ", "Done — await approve")} ·{" "}
          <Link href="/pda/putaway" className="text-gold underline underline-offset-2">
            {tr("เข้าคลัง", "Putaway")}
          </Link>
        </p>
      ) : null}

      {queue.length > 0 ? (
        <>
          <h2 className="text-base font-semibold">{tr("รอตรวจ", "Pending")}</h2>
          <ul className="space-y-3">
            {queue.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => openDialog(r)}
                  className="block w-full rounded-lg border border-silver-metal/50 p-4 text-left hover:border-gold"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-bold leading-snug">
                      {skuLabel(data.skus.find((k) => k.id === r.skuId), lang)}
                    </span>
                    <QcStatusBadge r={r} data={data} tr={tr} />
                  </div>
                  <div className="mb-1 text-sm tabular-nums text-silver-metal">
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
            {tr("ผ่านแล้ว", "Passed")}
          </h2>
          <ul className="space-y-3">
            {finished.map((r) => (
              <li
                key={r.id}
                className="rounded-lg border border-success/40 bg-success/10 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold leading-snug">
                    {skuLabel(data.skus.find((k) => k.id === r.skuId), lang)}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-success">
                    <span aria-hidden>✓</span>
                    {tr("ผ่าน", "Passed")}
                  </span>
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
              {tr("บันทึก", "Save")}
            </Button>
          </>
        }
      >
        {receipt ? (
            <div className="space-y-4">
              <p className="text-sm text-muted">
                {tr("ล็อต", "Lot")} {receipt.lotNo}
                {receipt.expiryDate ? (
                  <>
                    <span className="mx-1.5">·</span>
                    {fmtDate(receipt.expiryDate)}
                  </>
                ) : null}
                <span className="mx-1.5">·</span>
                {remaining} {tr("ชิ้น", "pcs")}
              </p>
              <fieldset>
                <legend className="mb-1 text-sm font-semibold">
                  {tr("เช็กลิสต์", "Checklist")}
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
