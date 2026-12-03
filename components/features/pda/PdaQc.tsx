"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { useWms } from "@/lib/store/store";
import { actions } from "@/lib/store/actions";
import { QcAsnDetail } from "./qc/QcAsnDetail";
import { QcAsnPicker } from "./qc/QcAsnPicker";

/** PDA QC - first inbound step: check goods quality against the PO, then hand off to warehouse scan. */
export function PdaQc() {
  const data = useWms((s) => s.data);
  const router = useRouter();
  const asnFilter = useSearchParams().get("asn");

  const queueAsns = useMemo(
    () =>
      data.asns
        .filter((a) => !asnFilter || a.id === asnFilter)
        .sort((a, b) => {
          // Open QC first, then newest within each group
          if (!!a.qcApproved !== !!b.qcApproved) return a.qcApproved ? 1 : -1;
          return a.createdAt < b.createdAt ? 1 : -1;
        }),
    [data.asns, asnFilter],
  );

  const filterAsn = asnFilter ? data.asns.find((a) => a.id === asnFilter) : undefined;
  // Keep detail open after approval so the operator sees the done state
  const activeAsn = filterAsn;

  const openAsn = (id: string) => {
    const asn = data.asns.find((a) => a.id === id);
    if (!asn?.qcApproved) actions.stageAsnForQc(id);
    router.push(`/staff/qc?asn=${id}`);
  };

  if (!activeAsn) {
    return <QcAsnPicker asns={queueAsns} notFound={!!asnFilter && !filterAsn} onOpen={openAsn} />;
  }
  return <QcAsnDetail asn={activeAsn} onStart={openAsn} />;
}
