import { useId, type ReactNode } from "react";

import { cx, percent } from "../lib/requestOptions";

export interface BreakdownItem {
  key: string;
  label: string;
  count: number;
  barClass: string;
  icon?: ReactNode;
}

export interface BreakdownCardProps {
  title: string;
  items: BreakdownItem[];
  total?: number;
}

export function BreakdownCard({ title, items, total }: BreakdownCardProps) {
  const headingId = useId();
  const denominator = total ?? items.reduce((sum, i) => sum + i.count, 0);

  return (
    <section
      aria-labelledby={headingId}
      className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/30 sm:p-5"
    >
      <h2 id={headingId} className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h2>
      <ul className="mt-4 flex flex-col gap-3.5">
        {items.map((item) => {
          const pct = percent(item.count, denominator);
          return (
            <li key={item.key} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="flex min-w-0 items-center gap-1.5 text-slate-700 dark:text-slate-300">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="shrink-0 tabular-nums text-slate-900 dark:text-slate-100">
                  <span className="font-medium">{item.count}</span>
                  <span className="ml-1.5 text-slate-500 dark:text-slate-400">{pct}%</span>
                </span>
              </div>
              <div
                className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                aria-hidden="true"
              >
                <div
                  className={cx(
                    "h-full rounded-full",
                    item.barClass,
                    item.count === 0 && "opacity-0",
                  )}
                  style={{ width: `${Math.max(pct, item.count > 0 ? 2 : 0)}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
