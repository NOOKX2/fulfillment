"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { SoundToggle } from "../scan/SoundToggle";
import { Hydrated } from "./Hydrated";
import { ProfileMenu } from "./ProfileMenu";
import { useT } from "@/lib/i18n/useT";

/** QC → putaway → pick → ship → returns. Pack continues from the order after pick. */
const TABS = [
  { href: "/staff/qc", icon: "✔", th: "QC", en: "QC" },
  { href: "/staff/putaway", icon: "⇥", th: "เข้าคลัง", en: "In-stock" },
  { href: "/staff/pick", icon: "≋", th: "หยิบ", en: "Pick" },
  { href: "/staff/shipping", icon: "▤", th: "ขนส่ง", en: "Ship" },
  { href: "/staff/returns", icon: "↩", th: "คืน", en: "Returns" },
];

function NavLinks({ layout }: { layout: "bottom" | "side" }) {
  const pathname = usePathname();
  const { tr } = useT();
  const homeActive = pathname === "/staff";
  const linkBase =
    layout === "bottom"
      ? "flex min-h-14 flex-col items-center justify-center text-xs"
      : "flex min-h-12 items-center gap-3 rounded-control border-l-4 px-3 text-sm";

  return (
    <>
      <Link
        href="/staff"
        aria-current={homeActive ? "page" : undefined}
        className={
          layout === "bottom"
            ? `${linkBase} ${homeActive ? "text-gold" : "text-silver"}`
            : `${linkBase} ${
                homeActive
                  ? "border-gold bg-white/10 font-semibold text-white"
                  : "border-transparent text-silver hover:bg-white/5 hover:text-white"
              }`
        }
      >
        <span
          aria-hidden
          className={layout === "bottom" ? "text-lg" : `w-4 text-center ${homeActive ? "text-gold" : "text-silver-metal"}`}
        >
          ◆
        </span>
        {tr("เมนู", "Menu")}
      </Link>
      {TABS.map((tab) => {
        const active = pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={
              layout === "bottom"
                ? `${linkBase} ${active ? "text-gold" : "text-silver"}`
                : `${linkBase} ${
                    active
                      ? "border-gold bg-white/10 font-semibold text-white"
                      : "border-transparent text-silver hover:bg-white/5 hover:text-white"
                  }`
            }
          >
            <span
              aria-hidden
              className={layout === "bottom" ? "text-lg" : `w-4 text-center ${active ? "text-gold" : "text-silver-metal"}`}
            >
              {tab.icon}
            </span>
            {tr(tab.th, tab.en)}
          </Link>
        );
      })}
    </>
  );
}

function BottomBar() {
  const { t } = useT();
  return (
    <nav
      aria-label="Staff"
      className="sticky bottom-0 z-30 grid shrink-0 grid-cols-6 border-t border-silver-metal bg-white md:hidden"
    >
      <NavLinks layout="bottom" />
      <span className="sr-only">{t("pda.home")}</span>
    </nav>
  );
}

function SideNav() {
  const { tr, t } = useT();
  return (
    <aside className="on-ink hidden h-full w-56 shrink-0 flex-col overflow-y-auto bg-ink text-white md:flex lg:w-64">
      <div className="px-5 py-5">
        <Link href="/staff" className="text-lg font-bold tracking-tight">
          <span className="text-gold">◆</span> Staff
        </Link>
        <p className="mt-1 text-xs text-silver-metal">
          {tr("เมนูหน้างานคลัง", "Warehouse floor tasks")}
        </p>
      </div>
      <nav aria-label="Staff" className="flex flex-1 flex-col gap-0.5 px-3 pb-6">
        <NavLinks layout="side" />
        <span className="sr-only">{t("pda.home")}</span>
      </nav>
    </aside>
  );
}

/** Dark hardware-scanner shell: phone bottom tabs, tablet/desktop side nav. */
export function PdaShell({ children }: { children: ReactNode }) {
  const { tr } = useT();
  return (
    <div className="flex h-dvh min-h-0 overflow-hidden bg-white text-ink">
      <a href="#main" className="skip-link">
        {tr("ข้ามไปยังเนื้อหา", "Skip to content")}
      </a>
      <Suspense fallback={null}>
        <SideNav />
      </Suspense>
      <div className="pda-light flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white text-ink">
        <header className="sticky top-0 z-30 flex shrink-0 items-center justify-between gap-2 border-b border-silver-metal bg-white px-4 py-2 md:px-6">
          <Link href="/staff" className="text-base font-bold md:hidden">
            <span className="text-gold">◆</span> Staff
          </Link>
          <p className="hidden text-sm text-muted md:block">
            {tr("ทำงานด้วยการสแกน · เป้าหมายใหญ่ · มือเดียวได้", "Scan-first · large targets · one-handed")}
          </p>
          <div className="ml-auto flex items-center gap-1">
            <SoundToggle />
            <ProfileMenu variant="pda" />
          </div>
        </header>
        <main
          id="main"
          tabIndex={-1}
          className="min-h-0 flex-1 overflow-y-auto px-4 py-4 outline-none md:px-6 md:py-6"
        >
          <Hydrated>{children}</Hydrated>
        </main>
        <Suspense fallback={null}>
          <BottomBar />
        </Suspense>
      </div>
    </div>
  );
}
