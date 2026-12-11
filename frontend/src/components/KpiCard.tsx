import type { ReactNode } from "react";

import { cx } from "../lib/requestOptions";

export interface KpiCardProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  accent?: string;
  muted?: boolean;
}

export function KpiCard({ label, value, hint, accent, muted = false }: KpiCardProps) {
  return (
    <div className="relative flex min-w-0 flex-col gap-2 overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-white via-sky-50/35 to-amber-50/25 p-4 shadow-sm backdrop-blur-sm transition-colors hover:border-sky-200 dark:border-slate-800 dark:from-slate-900/90 dark:via-slate-900/85 dark:to-indigo-950/30 dark:shadow-black/30 dark:hover:border-indigo-800/70 sm:p-5">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-sky-400/50 to-transparent dark:via-indigo-400/50"
      />
      <dt className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400">
        {accent && (
          <span className={cx("size-2 shrink-0 rounded-full", accent)} aria-hidden="true" />
        )}
        <span className="truncate">{label}</span>
      </dt>
      <dd
        className={cx(
          "tabular-nums",
          muted
            ? "text-sm leading-relaxed text-slate-500 dark:text-slate-400"
            : "text-3xl font-semibold tracking-tight text-slate-900 dark:text-white",
        )}
      >
        {value}
      </dd>
      {hint && <dd className="text-xs text-slate-500 dark:text-slate-400">{hint}</dd>}
    </div>
  );
}
