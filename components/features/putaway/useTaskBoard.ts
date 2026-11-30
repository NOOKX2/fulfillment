"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";
import { filterTaskRows, isOpen, taskZones, type TabState } from "./putawayLogic";

/** Filters, rows and the "complete with suggested bins" office shortcut for the task board. */
export function useTaskBoard() {
  const { lang } = useT();
  const data = useWms((s) => s.data);
  const [tab, setTabState] = useState<TabState>("open");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [zone, setZone] = useState("all");
  const [shortcutOpen, setShortcutOpen] = useState(false);
  const [shortcutResult, setShortcutResult] = useState<{ ok: number; failed: number } | null>(null);

  const rows = filterTaskRows(data, { tab, status, zone, query: q, lang });
  const shortcutTasks = rows.filter(isOpen);

  /** Office shortcut: accept top suggested bin for every listed open task (no floor scan). */
  const completeWithSuggested = () => {
    let ok = 0;
    let failed = 0;
    for (const t of shortcutTasks) {
      const bin = data.bins.find((b) => b.id === t.suggestions[0]?.binId);
      if (!bin) {
        failed++;
        continue;
      }
      const res = actions.putawayBin({ taskId: t.id, raw: bin.barcode });
      if (res.ok) ok++;
      else failed++;
    }
    setShortcutResult({ ok, failed });
    setShortcutOpen(false);
  };

  return {
    tab,
    setTab: (k: TabState) => {
      setTabState(k);
      setStatus("all");
    },
    q,
    setQ,
    status,
    setStatus,
    zone,
    setZone,
    rows,
    zones: taskZones(data),
    statuses:
      tab === "open"
        ? (["suggested", "in_progress"] as const)
        : (["completed", "cancelled"] as const),
    shortcutTasks,
    shortcutOpen,
    setShortcutOpen,
    shortcutResult,
    completeWithSuggested,
  };
}

export type TaskBoardState = ReturnType<typeof useTaskBoard>;
