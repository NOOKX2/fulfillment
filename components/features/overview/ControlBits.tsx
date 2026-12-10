"use client";

import type { ReactNode } from "react";

export function ControlHero({
  kicker,
  title,
  subtitle,
  actions,
  children,
}: {
  kicker: string;
  title: string;
  subtitle: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="on-ink bg-ink px-5 py-6 text-white md:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-gold">{kicker}</p>
          <h1 className="mt-1 text-2xl font-bold">{title}</h1>
          <p className="mt-1 max-w-3xl text-sm text-silver">{subtitle}</p>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

export function KpiTile({
  label,
  value,
  hint,
  pressed,
  onClick,
  alert = false,
}: {
  label: string;
  value: number | string;
  hint?: string;
  pressed?: boolean;
  onClick?: () => void;
  alert?: boolean;
}) {
  const hot = alert && Number(value) > 0;
  const className = `rounded-lg border px-4 py-3 text-left ${
    pressed ? "border-gold bg-gold/15" : "border-silver-metal bg-white"
  } ${onClick ? "hover:border-ink" : ""} ${hot ? "border-danger" : ""}`;
  const body = (
    <>
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className={`text-2xl font-bold tabular-nums ${hot ? "text-danger" : "text-ink"}`}>{value}</div>
      {hint ? <div className="text-xs text-muted">{hint}</div> : null}
    </>
  );
  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-pressed={pressed} className={className}>
        {body}
      </button>
    );
  }
  return <div className={className}>{body}</div>;
}

export function Pipeline({
  steps,
}: {
  steps: { label: string; value: number; hint?: string }[];
}) {
  return (
    <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
      {steps.map((s, i) => (
        <li key={s.label} className="rounded-lg border border-silver-metal bg-white px-3 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
            {i + 1} · {s.label}
          </div>
          <div className="mt-1 text-xl font-bold tabular-nums">{s.value}</div>
          {s.hint ? <div className="text-xs text-muted">{s.hint}</div> : null}
        </li>
      ))}
    </ol>
  );
}

export function ReviewBanner({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-gold-deep bg-gold/10 px-4 py-3 text-sm text-ink">
      {children}
    </div>
  );
}
