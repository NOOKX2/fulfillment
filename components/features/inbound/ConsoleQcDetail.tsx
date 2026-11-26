"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle, PageHeader } from "@/components/ui/Card";
import { asnTotals, pendingQcLots } from "@/lib/domain/inboundStage";
import { skuLabel } from "@/lib/domain/format";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";
import { fmtDate, ProductCell, QcProgress, QcResult, QcStatusBadge } from "./qcCells";

const navBtn =
  "inline-flex min-h-10 items-center rounded-control px-4 text-sm font-semibold";

/** Separate QC line detail page for one ASN (opened from the QC queue). */
export function ConsoleQcDetail({ asnId }: { asnId: string }) {
  const { tr, l, lang } = useT();
  const data = useWms((s) => s.data);
  const asn = data.asns.find((a) => a.id === asnId);
  if (!asn) {
    return (
      <div>
        <p className="mb-3">{tr("ไม่พบ ASN", "ASN not found")}</p>
        <Link href="/console/inbound/qc" className="text-gold-deep underline underline-offset-2">
          ← {tr("กลับคิว QC", "Back to QC queue")}
        </Link>
      </div>
    );
  }

  const po = data.pos.find((p) => p.id === asn.poId);
  const supplier = data.suppliers.find((s) => s.id === asn.supplierId);
  const receipts = data.receipts.filter((r) => r.asnId === asn.id && r.qty > 0);
  const pending = pendingQcLots(asn, data).length;
  const ready = receipts.length > 0 && pending === 0 && !asn.qcApproved;
  const { exp } = asnTotals(asn);
  const poLines =
    po?.lines ?? asn.lines.map((ln) => ({ skuId: ln.skuId, qty: ln.expectedQty }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${tr("รายการ QC", "QC lines")} · ${asn.asnNo}`}
        subtitle={`PO ${po?.poNo ?? "-"} · ${supplier ? l(supplier.name) : "-"}${
          asn.dockDoor ? ` · ${tr("ประตู", "dock")} ${asn.dockDoor}` : ""
        }`}
        actions={
          <div className="flex flex-wrap gap-2">
            {asn.qcApproved ? (
              <Link
                href="/console/putaway"
                className={`${navBtn} bg-success text-white hover:brightness-95`}
              >
                {tr("ไปสแกนเข้าคลัง →", "Scan into warehouse →")}
              </Link>
            ) : ready ? (
              <Button onClick={() => actions.approveQc(asn.id)}>
                ✓ {tr("อนุมัติผล QC", "Approve QC")}
              </Button>
            ) : (
              <Button
                disabled
                title={tr(
                  receipts.length === 0
                    ? "รอตรวจที่ PDA ตามใบ PO ก่อน"
                    : "รอตรวจครบทุกล็อตก่อน",
                  receipts.length === 0
                    ? "Inspect on PDA against the PO first"
                    : "Inspect every lot first",
                )}
              >
                ✓ {tr("อนุมัติผล QC", "Approve QC")}
              </Button>
            )}
          </div>
        }
      />

      <nav aria-label={tr("นำทาง", "Navigation")}>
        <Link
          href="/console/inbound/qc"
          className={`${navBtn} border border-ink text-ink hover:bg-silver`}
        >
          <span aria-hidden>←</span> {tr("กลับคิว QC", "Back to QC queue")}
        </Link>
      </nav>

      <Card>
        <CardTitle>
          {receipts.length > 0
            ? tr("ล็อตที่ตรวจคุณภาพ", "QC lots")
            : tr("รายการตามใบ PO", "PO lines")}
        </CardTitle>
        {receipts.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] border-collapse text-sm">
              <thead className="border-b border-silver-metal text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-3 py-2">{tr("สินค้า", "Product")}</th>
                  <th className="px-3 py-2">{tr("ล็อต", "Lot")}</th>
                  <th className="px-3 py-2">{tr("หมดอายุ", "Expiry")}</th>
                  <th className="px-3 py-2 text-right">{tr("จำนวน", "Qty")}</th>
                  <th className="px-3 py-2">{tr("ความคืบหน้า", "Progress")}</th>
                  <th className="px-3 py-2">{tr("ผล", "Result")}</th>
                  <th className="px-3 py-2">{tr("สถานะ", "Status")}</th>
                </tr>
              </thead>
              <tbody>
                {receipts.map((r) => (
                  <tr key={r.id} className="border-b border-silver">
                    <td className="px-3 py-2">
                      <ProductCell sku={data.skus.find((k) => k.id === r.skuId)} lang={lang} />
                    </td>
                    <td className="px-3 py-2 font-mono text-xs">{r.lotNo}</td>
                    <td className="px-3 py-2">{fmtDate(r.expiryDate)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{r.qty}</td>
                    <td className="px-3 py-2">
                      <QcProgress r={r} />
                    </td>
                    <td className="px-3 py-2">
                      <QcResult r={r} data={data} tr={tr} />
                    </td>
                    <td className="px-3 py-2">
                      <QcStatusBadge r={r} data={data} tr={tr} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <p className="mb-2 text-sm text-muted">
              {tr(
                `ยังไม่เริ่มตรวจ – รายการตามใบ PO (${exp} ชิ้น)`,
                `Inspection not started yet - PO lines (${exp} pcs)`,
              )}
            </p>
            <table className="w-full min-w-[520px] border-collapse text-sm">
              <thead className="border-b border-silver-metal text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">{tr("สินค้า", "Product")}</th>
                  <th className="px-3 py-2 text-right">{tr("ตาม PO", "PO qty")}</th>
                </tr>
              </thead>
              <tbody>
                {poLines.map((ln, i) => (
                  <tr key={`${ln.skuId}-${i}`} className="border-b border-silver">
                    <td className="px-3 py-2">{i + 1}</td>
                    <td className="px-3 py-2">
                      {skuLabel(data.skus.find((k) => k.id === ln.skuId), lang)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums font-semibold">{ln.qty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
