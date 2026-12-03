"use client";

import { useMemo, useState } from "react";
import { BarcodeSvg } from "@/components/scan/BarcodeSvg";
import { PrintSheet } from "@/components/print/PrintSheet";
import { SkuThumb } from "./SkuThumb";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Dialog } from "@/components/ui/Dialog";
import { Field, Input, Select } from "@/components/ui/form";
import { localDate } from "@/lib/clock";
import { skuLabel } from "@/lib/domain/format";
import type { AppState, Sku } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";

const ZONE_KIND: Record<string, { th: string; en: string }> = {
  pickface: { th: "หน้าหยิบ", en: "Pick face" },
  storage: { th: "จัดเก็บ", en: "Storage" },
};

function zoneOptions(data: AppState, lang: "th" | "en") {
  const map = new Map<string, string>();
  for (const b of data.bins) {
    if (!b.active || (b.zoneType !== "storage" && b.zoneType !== "pickface")) continue;
    if (!map.has(b.zone)) {
      const kind = ZONE_KIND[b.zoneType][lang];
      map.set(b.zone, lang === "th" ? `โซน ${b.zone} — ${kind}` : `Zone ${b.zone} — ${kind}`);
    }
  }
  const list = [...map.entries()].map(([zone, label]) => ({ zone, label })).sort((a, b) => a.zone.localeCompare(b.zone));
  return list.length > 0
    ? list
    : [
        { zone: "A", label: lang === "th" ? "โซน A — หน้าหยิบ" : "Zone A — Pick face" },
        { zone: "B", label: lang === "th" ? "โซน B — จัดเก็บ" : "Zone B — Storage" },
      ];
}

/** One simple table: product code, location, min/max, status — with add + print sheet. */
export function ProductMaster() {
  const { tr, lang } = useT();
  const data = useWms((s) => s.data);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Sku | null>(null);
  const [adding, setAdding] = useState(false);
  const [printing, setPrinting] = useState(false);
  const zones = useMemo(() => zoneOptions(data, lang), [data, lang]);
  const zoneLabel = (z: string) => zones.find((x) => x.zone === z)?.label ?? (z || "-");

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return data.skus
      .filter((k) => {
        if (!needle) return true;
        return [k.code, k.name.th, k.name.en, k.location ?? ""].join(" ").toLowerCase().includes(needle);
      })
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [data.skus, q]);

  const printSheet = () => {
    setPrinting(true);
    requestAnimationFrame(() => {
      window.print();
      setTimeout(() => setPrinting(false), 500);
    });
  };

  const cols: Column<Sku>[] = [
    {
      key: "name",
      header: tr("ชื่อสินค้า", "Product name"),
      cell: (k) => (
        <span className="flex items-center gap-3">
          <SkuThumb sku={k} size={44} />
          <span className="text-base font-bold leading-snug">{skuLabel(k, lang)}</span>
        </span>
      ),
    },
    {
      key: "code",
      header: tr("SKU", "SKU"),
      cell: (k) => <span className="font-mono text-sm text-muted">{k.code}</span>,
    },
    {
      key: "location",
      header: tr("ที่เก็บ", "Product location"),
      cell: (k) => <span className="font-medium">{zoneLabel(k.location)}</span>,
    },
    {
      key: "minmax",
      header: tr("น้อยสุด / มากสุด", "Min / Max"),
      align: "right",
      cell: (k) => (
        <span className="tabular-nums">
          {k.minQty ?? 0} – {k.maxQty ?? 0}
        </span>
      ),
    },
    {
      key: "status",
      header: tr("สถานะ", "Status"),
      cell: (k) =>
        k.active !== false ? (
          <Badge tone="accent">{tr("ใช้งาน", "Active")}</Badge>
        ) : (
          <Badge tone="dashed">{tr("ปิดใช้งาน", "Inactive")}</Badge>
        ),
    },
    {
      key: "act",
      header: "",
      cell: (k) => (
        <Button size="sm" variant="secondary" onClick={() => setEdit(k)}>
          {tr("แก้ไข", "Edit")}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={tr("ที่เก็บสินค้า", "Product locations")}
        subtitle={tr(
          "เพิ่ม/แก้ที่เก็บ แล้วพิมพ์ใบให้พนักงานสแกนสินค้าแล้วดูว่าต้องวางโซนไหน",
          "Add or edit locations, then print a sheet so staff can scan items and see where to put them",
        )}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={tr("ค้นหารหัสสินค้า", "Search product code")}
              className="w-48"
            />
            <Button size="sm" variant="secondary" onClick={printSheet} disabled={rows.length === 0}>
              🖨 {tr("พิมพ์ใบที่เก็บ", "Print sheet")}
            </Button>
            <Button size="sm" onClick={() => setAdding(true)}>
              {tr("เพิ่มสินค้า", "Add product")}
            </Button>
          </div>
        }
      />
      <DataTable
        rows={rows}
        columns={cols}
        rowKey={(k) => k.id}
        empty={
          <div className="space-y-3">
            <p>{tr("ยังไม่มีข้อมูลที่เก็บสินค้า", "No product locations yet")}</p>
            <Button size="sm" onClick={() => setAdding(true)}>
              {tr("เพิ่มสินค้า", "Add product")}
            </Button>
          </div>
        }
      />
      {edit ? <LocationDialog mode="edit" sku={edit} zones={zones} onClose={() => setEdit(null)} /> : null}
      {adding ? <LocationDialog mode="add" zones={zones} onClose={() => setAdding(false)} /> : null}
      {printing ? <LocationPrintSheet rows={rows.filter((k) => k.active !== false)} zoneLabel={zoneLabel} /> : null}
    </div>
  );
}

function LocationDialog({
  mode,
  sku,
  zones,
  onClose,
}: {
  mode: "add" | "edit";
  sku?: Sku;
  zones: { zone: string; label: string }[];
  onClose: () => void;
}) {
  const { tr, lang } = useT();
  const [nameTh, setNameTh] = useState(sku?.name.th ?? "");
  const [nameEn, setNameEn] = useState(sku?.name.en ?? "");
  const [location, setLocation] = useState(sku?.location ?? zones[0]?.zone ?? "A");
  const [minQty, setMinQty] = useState(String(sku?.minQty ?? 5));
  const [maxQty, setMaxQty] = useState(String(sku?.maxQty ?? 60));
  const [active, setActive] = useState(sku?.active !== false);

  const save = () => {
    if (mode === "add") {
      const r = actions.createSkuLocation({
        nameTh,
        nameEn: nameEn || nameTh,
        location,
        minQty: Number(minQty),
        maxQty: Number(maxQty),
        active,
      });
      if (r.ok) onClose();
      return;
    }
    if (!sku) return;
    const r = actions.updateSkuMaster({
      skuId: sku.id,
      location,
      minQty: Number(minQty),
      maxQty: Number(maxQty),
      active,
    });
    if (r.ok) onClose();
  };

  return (
    <Dialog
      open
      title={mode === "add" ? tr("เพิ่มสินค้า", "Add product") : tr("แก้ไขที่เก็บสินค้า", "Edit product location")}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {tr("ยกเลิก", "Cancel")}
          </Button>
          <Button onClick={save}>{tr("บันทึก", "Save")}</Button>
        </>
      }
    >
      <div className="space-y-3 p-5">
        {mode === "add" ? (
          <>
            <p className="rounded-control border border-dashed border-muted bg-silver/40 px-3 py-2 text-sm text-muted">
              {tr(
                "รหัสสินค้าสร้างอัตโนมัติเป็น SKU-xxxx ตามลำดับในระบบ",
                "Product code is auto-generated as SKU-xxxx in sequence",
              )}
            </p>
            <Field label={tr("ชื่อ (ไทย)", "Name (TH)")}>
              <Input value={nameTh} onChange={(e) => setNameTh(e.target.value)} />
            </Field>
            <Field label={tr("ชื่อ (EN)", "Name (EN)")}>
              <Input value={nameEn} onChange={(e) => setNameEn(e.target.value)} placeholder={nameTh || undefined} />
            </Field>
          </>
        ) : (
          <Field label={tr("รหัสสินค้า", "Product code")}>
            <Input value={sku?.code ?? ""} disabled className="font-mono" />
            {sku ? <p className="mt-1 text-xs text-muted">{skuLabel(sku, lang)}</p> : null}
          </Field>
        )}
        <Field label={tr("ที่เก็บ", "Product location")}>
          <Select value={location} onChange={(e) => setLocation(e.target.value)}>
            {zones.map((z) => (
              <option key={z.zone} value={z.zone}>
                {z.label}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={tr("น้อยสุด (ชิ้น)", "Min qty")}>
            <Input type="number" min={0} value={minQty} onChange={(e) => setMinQty(e.target.value)} />
          </Field>
          <Field label={tr("มากสุด (ชิ้น)", "Max qty")}>
            <Input type="number" min={0} value={maxQty} onChange={(e) => setMaxQty(e.target.value)} />
          </Field>
        </div>
        <Field label={tr("สถานะ", "Status")}>
          <Select value={active ? "1" : "0"} onChange={(e) => setActive(e.target.value === "1")}>
            <option value="1">{tr("ใช้งาน", "Active")}</option>
            <option value="0">{tr("ปิดใช้งาน", "Inactive")}</option>
          </Select>
        </Field>
      </div>
    </Dialog>
  );
}

/** Floor sheet: scan product barcode, then look up location on this page. */
function LocationPrintSheet({
  rows,
  zoneLabel,
}: {
  rows: Sku[];
  zoneLabel: (z: string) => string;
}) {
  const { tr, lang } = useT();
  const printed = localDate(new Date().toISOString());
  return (
    <PrintSheet page="a4">
      <div className="p-6 text-ink">
        <header className="mb-4 border-b border-ink pb-3">
          <h1 className="text-xl font-bold">{tr("ใบที่เก็บสินค้า", "Product location sheet")}</h1>
          <p className="mt-1 text-sm">
            {tr(
              "สแกนบาร์โค้ดสินค้า แล้วดูคอลัมน์ที่เก็บเพื่อนำไปวางให้ถูกโซน",
              "Scan the product barcode, then use the location column to put stock in the right zone",
            )}
          </p>
          <p className="mt-1 text-xs text-muted">
            {tr("พิมพ์เมื่อ", "Printed")} {printed} · {rows.length} {tr("รายการ", "items")}
          </p>
        </header>
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="border-b-2 border-ink text-left">
              <th className="py-2 pr-2">{tr("บาร์โค้ด / รหัส", "Barcode / code")}</th>
              <th className="py-2 pr-2">{tr("ชื่อ", "Name")}</th>
              <th className="py-2 pr-2">{tr("ที่เก็บ", "Location")}</th>
              <th className="py-2 pr-2 text-right">{tr("น้อยสุด", "Min")}</th>
              <th className="py-2 text-right">{tr("มากสุด", "Max")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((k) => (
              <tr key={k.id} className="border-b border-silver-metal align-top">
                <td className="py-3 pr-2">
                  <BarcodeSvg value={k.barcodes[0] ?? k.code} height={36} moduleWidth={1.1} className="max-w-[160px]" />
                  <div className="mt-1 font-mono text-[10px] font-semibold">{k.code}</div>
                </td>
                <td className="py-3 pr-2">{skuLabel(k, lang)}</td>
                <td className="py-3 pr-2 text-sm font-bold">{zoneLabel(k.location)}</td>
                <td className="py-3 pr-2 text-right tabular-nums">{k.minQty ?? 0}</td>
                <td className="py-3 text-right tabular-nums">{k.maxQty ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PrintSheet>
  );
}
