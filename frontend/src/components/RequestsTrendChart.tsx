import { useId } from "react";

import type { DailyRequestCount } from "../api/types";
import { cx, utcDayLabel } from "../lib/requestOptions";

export interface RequestsTrendChartProps {
  data: DailyRequestCount[];
  today?: string;
  title?: string;
}

const PLOT_HEIGHT = 160;

export function RequestsTrendChart({
  data,
  today,
  title = "Requests created, last 14 days",
}: RequestsTrendChartProps) {
  const headingId = useId();
  const todayKey = today ?? data[data.length - 1]?.date;
  const max = Math.max(1, ...data.map((d) => d.count));
  const total = data.reduce((sum, d) => sum + d.count, 0);

  return (
    <section
      aria-labelledby={headingId}
      className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/30 sm:p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={headingId} className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {title}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          <span className="font-medium tabular-nums text-slate-900 dark:text-slate-100">
            {total}
          </span>{" "}
          total · UTC
        </p>
      </div>

      {/* Scroll only inside this wrapper on narrow screens so the page does not overflow. */}
      <div className="-mx-4 mt-2 overflow-x-auto px-4 sm:-mx-5 sm:px-5">
        <div className="relative min-w-[36rem] pt-12">
          <div
            className="pointer-events-none absolute inset-x-0 top-12 border-t border-dashed border-slate-200 dark:border-slate-700"
            aria-hidden="true"
          >
            <span className="absolute -top-2.5 right-0 bg-white pl-1.5 text-[11px] tabular-nums text-slate-400 dark:bg-slate-900 dark:text-slate-500">
              {max}
            </span>
          </div>

          <ol
            className="flex items-end gap-1.5 border-b border-slate-300 dark:border-slate-700"
            style={{ height: PLOT_HEIGHT }}
          >
            {data.map((d, i) => {
              const isToday = d.date === todayKey;
              const label = `${utcDayLabel(d.date, {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}: ${d.count} ${d.count === 1 ? "request" : "requests"}${isToday ? " (today)" : ""}`;
              const height =
                d.count === 0 ? 2 : Math.max(6, Math.round((d.count / max) * PLOT_HEIGHT));
              return (
                <li
                  key={d.date}
                  className="group relative flex h-full flex-1 items-end justify-center"
                >
                  <span
                    tabIndex={0}
                    aria-label={label}
                    className="flex h-full w-full cursor-default items-end justify-center rounded-t-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:focus-visible:ring-indigo-400"
                  >
                    <span
                      className={cx(
                        "w-full max-w-7 rounded-t-[3px] transition-colors",
                        d.count === 0
                          ? "bg-slate-200 dark:bg-slate-800"
                          : isToday
                            ? "bg-indigo-600 dark:bg-indigo-500"
                            : "bg-indigo-200 group-hover:bg-indigo-300 group-focus-within:bg-indigo-300 dark:bg-indigo-500/35 dark:group-hover:bg-indigo-500/55 dark:group-focus-within:bg-indigo-500/55",
                      )}
                      style={{ height }}
                      aria-hidden="true"
                    />
                  </span>
                  <span
                    className={cx(
                      "pointer-events-none absolute z-10 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-xs text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 dark:border dark:border-slate-700 dark:bg-slate-800",
                      i === 0
                        ? "left-0"
                        : i === data.length - 1
                          ? "right-0"
                          : "left-1/2 -translate-x-1/2",
                    )}
                    style={{ bottom: height + 6 }}
                    aria-hidden="true"
                  >
                    <span className="font-medium tabular-nums">{d.count}</span>
                    <span className="text-slate-300"> · {utcDayLabel(d.date)}</span>
                  </span>
                </li>
              );
            })}
          </ol>

          <ol className="mt-2 flex gap-1.5" aria-hidden="true">
            {data.map((d) => {
              const isToday = d.date === todayKey;
              return (
                <li
                  key={d.date}
                  className={cx(
                    "flex-1 text-center text-[11px] tabular-nums",
                    isToday
                      ? "font-semibold text-indigo-700 dark:text-indigo-400"
                      : "text-slate-500 dark:text-slate-400",
                  )}
                >
                  {isToday ? "Today" : utcDayLabel(d.date, { day: "numeric" })}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
