"use client";

import { useEffect, type ReactNode } from "react";
import { ScanFeedbackHost } from "../scan/ScanFeedbackHost";
import { actions } from "@/lib/store/actions";
import { installFlushHandlers, STORE_KEY } from "@/lib/store/persist";
import { useWms } from "@/lib/store/store";
import { useUi } from "@/lib/store/ui";
import { OutboxRunner } from "./OutboxRunner";

/**
 * Hydrates the localStorage-backed store after mount. The module-level store
 * starts empty so server and first client render match (cacheComponents-safe);
 * `useHydrated()` gates every data view behind a skeleton.
 */
export function StoreProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    let cancelled = false;
    const removeFlush = installFlushHandlers();
    Promise.resolve(useWms.persist.rehydrate()).then(() => {
      if (cancelled) return;
      actions.seedIfEmpty();
      useUi.getState().setHydrated(true);
    });
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORE_KEY) return;
      void useWms.persist.rehydrate();
      useUi.getState().notify({
        kind: "info",
        text: "ข้อมูลถูกแก้ไขจากแท็บอื่น",
      });
    };
    window.addEventListener("storage", onStorage);
    return () => {
      cancelled = true;
      removeFlush();
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = "th";
  }, []);

  return (
    <>
      {children}
      <ScanFeedbackHost />
      <OutboxRunner />
    </>
  );
}
