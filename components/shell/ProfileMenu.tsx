"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";

/** Demo operator shown in the top bar (no real auth yet). */
const DEMO = {
  console: { initials: "AD", nameTh: "แอดมินคลัง", nameEn: "Warehouse admin", roleTh: "ผู้ดูแล", roleEn: "Admin" },
  pda: { initials: "OP", nameTh: "พนักงานคลัง", nameEn: "Floor operator", roleTh: "ปฏิบัติการ", roleEn: "Ops" },
};

export function ProfileMenu({ variant = "console", onDark = false }: { variant?: "console" | "pda"; onDark?: boolean }) {
  const { tr, t } = useT();
  const demo = DEMO[variant];
  const [open, setOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) {
        setOpen(false);
        setConfirmReset(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setConfirmReset(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const name = tr(demo.nameTh, demo.nameEn);
  const role = tr(demo.roleTh, demo.roleEn);

  return (
    <div ref={root} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex min-h-11 items-center gap-2 rounded-control px-2 text-left ${
          onDark ? "hover:bg-white/10" : "hover:bg-silver"
        }`}
      >
        <span
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gold text-sm font-bold text-ink"
        >
          {demo.initials}
        </span>
        <span className="hidden min-w-0 sm:block">
          <span className="block truncate text-sm font-semibold leading-tight">{name}</span>
          <span className={`block truncate text-xs leading-tight ${onDark ? "text-silver-metal" : "text-muted"}`}>
            {role}
          </span>
        </span>
      </button>

      {open ? (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 z-50 mt-1 w-56 rounded-lg border border-silver-metal bg-white p-2 text-ink shadow-lg"
        >
          <div className="border-b border-silver-metal px-2 pb-2 mb-2">
            <div className="font-semibold">{name}</div>
            <div className="text-xs text-muted">{role} · {tr("ข้อมูลจำลอง", "Demo account")}</div>
          </div>
          {variant === "console" ? (
            <>
              <Link
                role="menuitem"
                href="/console/products"
                className="flex min-h-10 items-center rounded-control px-2 text-sm font-medium hover:bg-silver"
                onClick={() => setOpen(false)}
              >
                ⌂ {t("nav.storageRules")}
              </Link>
              <Link
                role="menuitem"
                href="/console/settings"
                className="flex min-h-10 items-center rounded-control px-2 text-sm font-medium hover:bg-silver"
                onClick={() => setOpen(false)}
              >
                ⚙ {t("nav.settings")}
              </Link>
            </>
          ) : (
            <Link
              role="menuitem"
              href="/console"
              className="flex min-h-10 items-center rounded-control px-2 text-sm font-medium hover:bg-silver"
              onClick={() => setOpen(false)}
            >
              ← {t("mode.console")}
            </Link>
          )}
          {confirmReset ? (
            <div className="mt-2 space-y-2 rounded-control border border-silver-metal p-2 text-sm">
              <p>{t("common.resetDemoConfirm")}</p>
              <div className="flex gap-2">
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    actions.resetDemo();
                    setConfirmReset(false);
                    setOpen(false);
                  }}
                >
                  {t("common.confirm")}
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setConfirmReset(false)}>
                  {t("common.cancel")}
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              role="menuitem"
              className="mt-1 flex min-h-10 w-full items-center rounded-control px-2 text-left text-sm font-medium hover:bg-silver"
              onClick={() => setConfirmReset(true)}
            >
              ↺ {t("common.resetDemo")}
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}
