"use client";

import { useMemo, useState } from "react";
import type { SimChip } from "@/components/scan/ScanSimulator";
import { skuLabel } from "@/lib/domain/format";
import { waveOrderPickLists } from "@/lib/domain/pickLists";
import type { CarrierCode } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";

export type Handoff = {
  orderId: string;
  channelOrderNo: string;
  toteId: string;
  waveDone: boolean;
  carrier?: CarrierCode;
  trackingNo?: string;
};

/** State, derived data and handlers for the route-ordered pick flow. */
export function usePickFlow(waveId: string, pda: boolean) {
  const { tr, lang } = useT();
  const data = useWms((s) => s.data);
  const [handoff, setHandoff] = useState<Handoff | null>(null);

  const wave = data.waves.find((w) => w.id === waveId);
  const tasks = useMemo(
    () => data.pickTasks.filter((t) => t.waveId === waveId).sort((a, b) => a.seq - b.seq),
    [data.pickTasks, waveId],
  );
  const orderLists = useMemo(() => {
    if (!wave) return [];
    // Keep confirmed orders on the page (checked) — pending first (route order), then done.
    const pending = (status: string) => status === "in_wave" || status === "picking";
    const firstStop = (lines: { pickSeq: number }[]) =>
      lines.reduce((m, l) => Math.min(m, l.pickSeq), Number.MAX_SAFE_INTEGER);
    return waveOrderPickLists(data, wave.orderIds, lang).sort((a, b) => {
      const ap = pending(a.order.status) ? 0 : 1;
      const bp = pending(b.order.status) ? 0 : 1;
      if (ap !== bp) return ap - bp;
      return firstStop(a.lines) - firstStop(b.lines);
    });
  }, [data, wave, lang]);
  const pickedOrderCount = wave
    ? wave.orderIds.filter((id) => {
        const o = data.orders.find((x) => x.id === id);
        return o && !["in_wave", "picking"].includes(o.status);
      }).length
    : 0;
  const pending = tasks.filter((t) => t.status === "pending");
  const task = pending[0];
  const sku = task ? data.skus.find((k) => k.id === task.skuId) : undefined;
  const bin = task ? data.bins.find((b) => b.id === task.binId) : undefined;
  const taskOrders = useMemo(() => {
    if (!task) return [];
    const ids = new Set(
      task.allocationIds
        .map((id) => data.allocations.find((a) => a.id === id)?.orderId)
        .filter((id): id is string => !!id),
    );
    return [...ids]
      .map((id) => data.orders.find((o) => o.id === id))
      .filter((o): o is NonNullable<typeof o> => !!o);
  }, [task, data.allocations, data.orders]);

  const chips = ((): SimChip[] => {
    if (!task || !sku || !bin) return [];
    const list: SimChip[] = [];
    if (!task.binScanned) {
      list.push({ label: bin.path, value: bin.barcode });
      const other = tasks.find((t) => t.binId !== task.binId);
      const ob = other ? data.bins.find((b) => b.id === other.binId) : undefined;
      if (ob) list.push({ label: `${tr("ช่องผิด", "Wrong bin")}: ${ob.path}`, value: ob.barcode, wrong: true });
      list.push({ label: `${tr("สแกนสินค้าก่อน", "Item first")}: ${skuLabel(sku, lang)}`, value: sku.barcodes[0], wrong: true });
    } else {
      list.push({ label: skuLabel(sku, lang), value: sku.barcodes[0] });
      const other = data.skus.find((k) => k.id !== sku.id);
      if (other) list.push({ label: `${tr("สินค้าผิด", "Wrong item")}: ${skuLabel(other, lang)}`, value: other.barcodes[0], wrong: true });
    }
    return list;
  })();

  const tote = task ? data.totes.find((t) => t.id === task.toteId) : undefined;

  const onScan = (raw: string) => {
    actions.pickScan({ waveId, raw });
  };

  const confirmOrder = (orderId: string): boolean => {
    if (pda) {
      const res = actions.confirmOrderPickAndShip({ waveId, orderId });
      if (!res.ok) return false;
      setHandoff({
        orderId: res.data.orderId,
        channelOrderNo: res.data.channelOrderNo,
        toteId: res.data.toteId,
        waveDone: res.data.waveDone,
        carrier: res.data.carrier,
        trackingNo: res.data.trackingNo,
      });
      return true;
    }
    const res = actions.confirmOrderPick({ waveId, orderId });
    if (!res.ok) return false;
    setHandoff({
      orderId: res.data.orderId,
      channelOrderNo: res.data.channelOrderNo,
      toteId: res.data.toteId,
      waveDone: res.data.waveDone,
    });
    return true;
  };

  return {
    data,
    wave,
    tasks,
    pending,
    task,
    sku,
    bin,
    tote,
    taskOrders,
    orderLists,
    pickedOrderCount,
    doneCount: tasks.filter((t) => t.status !== "pending").length,
    chips,
    handoff,
    clearHandoff: () => setHandoff(null),
    onScan,
    confirmOrder,
    packListHref: pda ? "/staff/shipping" : "/admin/pack/bench",
  };
}
