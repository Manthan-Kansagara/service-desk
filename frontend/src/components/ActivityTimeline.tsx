import type { ActivityItem } from "../api/types";
import { cx, formatActivityText, formatDateTime, relativeTime } from "../lib/requestOptions";

export interface ActivityTimelineProps {
  items: ActivityItem[];
}

export function ActivityTimeline({ items }: ActivityTimelineProps) {
  if (items.length === 0) {
    return <p className="text-sm text-slate-500 dark:text-slate-400">No activity recorded yet.</p>;
  }

  return (
    <ol className="flex flex-col">
      {items.map((item, i) => {
        const isLast = i === items.length - 1;
        const fullTimestamp = formatDateTime(item.created_at);
        return (
          <li key={item.id} className="relative flex gap-3 pb-4 last:pb-0">
            {!isLast && (
              <span
                className="absolute bottom-0 left-[5px] top-4 w-px bg-slate-200 dark:bg-slate-700"
                aria-hidden="true"
              />
            )}
            <span
              className={cx(
                "relative mt-1.5 size-[11px] shrink-0 rounded-full border-2 bg-white dark:bg-slate-900",
                isLast
                  ? "border-indigo-600 dark:border-indigo-400"
                  : "border-slate-300 dark:border-slate-600",
              )}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1 text-sm leading-relaxed">
              <p className="text-slate-700 dark:text-slate-300">
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {item.actor_name}
                </span>{" "}
                {formatActivityText(item)}
              </p>
              <time
                dateTime={item.created_at}
                title={fullTimestamp}
                className="text-xs text-slate-500 dark:text-slate-400"
              >
                {relativeTime(item.created_at)}
              </time>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
