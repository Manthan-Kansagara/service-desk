import { Link } from "react-router-dom";

import type { ServiceRequest } from "../api/types";
import {
  PRIORITY_BAR,
  cx,
  focusRing,
  formatDateTime,
  relativeTime,
  shortId,
} from "../lib/requestOptions";
import { Avatar } from "./Avatar";
import { CategoryTag, PriorityBadge, SlaBadge, StatusBadge } from "./StatusBadges";

export interface RequestRowProps {
  request: ServiceRequest;
  assigneeName?: string | null;
  showAssignee?: boolean;
  onAssignToMe?: () => void;
  assigning?: boolean;
  now?: number;
}

export function RequestRow({
  request,
  assigneeName = null,
  showAssignee = false,
  onAssignToMe,
  assigning = false,
  now,
}: RequestRowProps) {
  const fullTimestamp = formatDateTime(request.created_at);

  return (
    <li className="relative flex flex-col transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 md:flex-row md:items-center">
      <span
        aria-hidden="true"
        className={cx(
          "pointer-events-none absolute inset-y-0 left-0 z-[1] w-[3px]",
          PRIORITY_BAR[request.priority],
        )}
      />
      <Link
        to={`/requests/${request.id}`}
        className="group flex min-w-0 flex-1 flex-col gap-3 py-4 pl-5 pr-4 outline-none focus-visible:bg-indigo-50/40 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-600 dark:focus-visible:bg-indigo-950/40 dark:focus-visible:ring-indigo-400 sm:pr-5 md:flex-row md:items-center md:gap-6"
      >
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-medium text-slate-900 group-hover:text-indigo-700 dark:text-slate-100 dark:group-hover:text-indigo-300">
            {request.title}
          </h3>
          <p className="mt-0.5 truncate text-sm text-slate-600 dark:text-slate-400">
            {request.description}
          </p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono text-slate-600 dark:text-slate-300">
              {shortId(request.id)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Opened{" "}
              <time dateTime={request.created_at} title={fullTimestamp} className="cursor-help">
                {relativeTime(request.created_at, now)}
              </time>
              <span className="sr-only"> ({fullTimestamp})</span>
            </span>
            {showAssignee && (
              <span className="flex items-center gap-1.5 lg:hidden">
                <span aria-hidden="true">·</span>
                <Avatar name={assigneeName} size="xs" decorative />
                <span className={assigneeName ? "text-slate-600 dark:text-slate-300" : "italic"}>
                  {assigneeName ?? "Unassigned"}
                </span>
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 md:shrink-0 md:justify-end">
          <SlaBadge
            status={request.status}
            dueAt={request.due_at}
            isOverdue={request.is_overdue}
            now={now}
          />
          <StatusBadge status={request.status} />
          <PriorityBadge priority={request.priority} />
          <CategoryTag category={request.category} />
        </div>

        {showAssignee && (
          <div className="hidden w-40 shrink-0 items-center gap-2 lg:flex">
            <Avatar name={assigneeName} size="sm" decorative />
            <span
              className={cx(
                "truncate text-sm",
                assigneeName
                  ? "text-slate-700 dark:text-slate-300"
                  : "italic text-slate-500 dark:text-slate-400",
              )}
            >
              <span className="sr-only">Assignee: </span>
              {assigneeName ?? "Unassigned"}
            </span>
          </div>
        )}
      </Link>

      {onAssignToMe ? (
        <div className="shrink-0 pb-3 pl-5 pr-4 md:flex md:w-28 md:justify-end md:py-0 md:pl-0 md:pr-5">
          <button
            type="button"
            onClick={onAssignToMe}
            disabled={assigning}
            className={cx(
              "inline-flex h-8 items-center rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700",
              focusRing,
            )}
          >
            {assigning ? "Assigning..." : "Assign to me"}
          </button>
        </div>
      ) : (
        showAssignee && <div className="hidden w-28 shrink-0 md:block" aria-hidden="true" />
      )}
    </li>
  );
}
