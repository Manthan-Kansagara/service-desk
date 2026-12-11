import { Link } from "react-router-dom";

import type { ServiceRequest } from "../api/types";
import { PRIORITY_BAR, cx, formatDateTime, relativeTime, shortId } from "../lib/requestOptions";
import { Avatar } from "./Avatar";
import { CategoryTag, PriorityBadge, StatusBadge } from "./StatusBadges";

export interface RequestRowProps {
  request: ServiceRequest;
  assigneeName?: string | null;
  showAssignee?: boolean;
  now?: number;
}

export function RequestRow({
  request,
  assigneeName = null,
  showAssignee = false,
  now,
}: RequestRowProps) {
  const fullTimestamp = formatDateTime(request.created_at);

  return (
    <li className="relative">
      <span
        aria-hidden="true"
        className={cx(
          "pointer-events-none absolute inset-y-0 left-0 z-[1] w-[3px]",
          PRIORITY_BAR[request.priority],
        )}
      />
      <Link
        to={`/requests/${request.id}`}
        className="group flex flex-col gap-3 py-4 pl-5 pr-4 outline-none transition-colors hover:bg-slate-50 focus-visible:bg-indigo-50/40 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-600 sm:pr-5 md:flex-row md:items-center md:gap-6"
      >
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-medium text-slate-900 group-hover:text-indigo-700">
            {request.title}
          </h3>
          <p className="mt-0.5 truncate text-sm text-slate-600">{request.description}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span className="font-mono text-slate-600">{shortId(request.id)}</span>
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
                <span className={assigneeName ? "text-slate-600" : "italic"}>
                  {assigneeName ?? "Unassigned"}
                </span>
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 md:shrink-0 md:justify-end">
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
                assigneeName ? "text-slate-700" : "italic text-slate-500",
              )}
            >
              <span className="sr-only">Assignee: </span>
              {assigneeName ?? "Unassigned"}
            </span>
          </div>
        )}
      </Link>
    </li>
  );
}
