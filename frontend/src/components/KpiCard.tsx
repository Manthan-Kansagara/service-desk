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
    <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/30 sm:p-5">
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
