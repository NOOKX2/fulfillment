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

  const openAsns = useMemo(
    () =>
      data.asns
        .filter((a) => !a.qcApproved)
        .filter((a) => !asnFilter || a.id === asnFilter)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [data.asns, asnFilter],
  );

  const filterAsn = asnFilter ? data.asns.find((a) => a.id === asnFilter) : undefined;
  const activeAsn = filterAsn && !filterAsn.qcApproved ? filterAsn : undefined;

  const openAsn = (id: string) => {
    actions.stageAsnForQc(id);
    router.push(`/pda/qc?asn=${id}`);
  };

  if (!activeAsn) {
    return <QcAsnPicker asns={openAsns} notFound={!!asnFilter && !filterAsn} onOpen={openAsn} />;
  }
  return <QcAsnDetail asn={activeAsn} onStart={openAsn} />;
}
