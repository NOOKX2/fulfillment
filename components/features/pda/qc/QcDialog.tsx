"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field, Select, Textarea } from "@/components/ui/form";
import { Stepper } from "@/components/ui/Stepper";
import { fmtDate } from "@/components/features/inbound/qcCells";
import { SkuThumb } from "@/components/features/products/SkuThumb";
import { skuLabel } from "@/lib/domain/format";
import type { QcCheckKey, ReceiptLine } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";
import { allChecksPassing, CHECKS, REASONS } from "./qcConfig";

/**
 * QC form dialog for one receipt line. Mount with `key` = receipt id (or a "closed" key)
 * so the form state resets each time it is opened.
 */
export function QcDialog({
  receipt,
  onClose,
}: {
  receipt: ReceiptLine | null;
  onClose: () => void;
}) {
  const { tr, lang } = useT();
  const data = useWms((s) => s.data);
  const [inspect, setInspect] = useState(receipt ? receipt.qty - receipt.qcDone : 0);
  const [hold, setHold] = useState(0);
  const [quarantine, setQuarantine] = useState(0);
  const [checks, setChecks] = useState<Record<QcCheckKey, boolean>>(allChecksPassing);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");

  const remaining = receipt ? receipt.qty - receipt.qcDone : 0;
  const pass = inspect - hold - quarantine;
  const bad = hold + quarantine > 0;
  const valid = !!receipt && inspect > 0 && pass >= 0 && (!bad || !!reason);
  const sku = receipt ? data.skus.find((k) => k.id === receipt.skuId) : undefined;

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
    if (res.ok) onClose();
  };

  return (
    <Dialog
      open={!!receipt}
      onClose={onClose}
      title={receipt ? `QC · ${skuLabel(sku, lang)}` : ""}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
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
          <div className="flex items-center gap-3">
            <SkuThumb sku={sku} size={64} />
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
          </div>
          <fieldset>
            <legend className="mb-1 text-sm font-semibold">{tr("เช็กลิสต์", "Checklist")}</legend>
            {CHECKS.map((c) => (
              <label key={c.key} className="flex min-h-11 items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  className="size-5 accent-gold-deep"
                  checked={checks[c.key]}
                  onChange={(e) => setChecks({ ...checks, [c.key]: e.target.checked })}
                />
                {tr(c.th, c.en)}
              </label>
            ))}
          </fieldset>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-sm font-medium">{tr("จำนวนที่ตรวจ", "Quantity inspected")}</div>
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
              <div className="mb-1 text-sm font-medium">{tr("ผ่าน (คำนวณ)", "Pass (calculated)")}</div>
              <Badge tone={pass > 0 ? "solid" : "neutral"}>{pass}</Badge>
            </div>
            <div>
              <div className="mb-1 text-sm font-medium">{tr("พัก (Hold)", "Hold")}</div>
              <Stepper
                label={tr("พัก", "Hold")}
                value={hold}
                min={0}
                max={inspect - quarantine}
                onChange={setHold}
              />
            </div>
            <div>
              <div className="mb-1 text-sm font-medium">{tr("กักกัน", "Quarantine")}</div>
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
              <Select value={reason} onChange={(e) => setReason(e.target.value)}>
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
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
      ) : null}
    </Dialog>
  );
}
