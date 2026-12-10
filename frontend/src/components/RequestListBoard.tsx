import { useState } from "react";
import { Link } from "react-router-dom";

import { ApiError } from "../api/client";
import type {
  RequestCategory,
  RequestPriority,
  RequestSort,
  RequestStatus,
  UserResponse,
} from "../api/types";
import { CategoryBadge, PriorityBadge, StatusBadge } from "./StatusBadges";
import { useRequestsQuery } from "../hooks/useRequests";
import {
  CATEGORY_OPTIONS,
  PRIORITY_OPTIONS,
  SORT_OPTIONS,
  STATUS_OPTIONS,
  formatDateTime,
} from "../lib/requestOptions";

const PAGE_SIZE = 10;

interface RequestListBoardProps {
  title: string;
  subtitle: string;
  admins?: UserResponse[];
  showAssigneeFilter?: boolean;
}

export function RequestListBoard({
  title,
  subtitle,
  admins = [],
  showAssigneeFilter = false,
}: RequestListBoardProps) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<RequestStatus | "">("");
  const [priority, setPriority] = useState<RequestPriority | "">("");
  const [category, setCategory] = useState<RequestCategory | "">("");
  const [assignedTo, setAssignedTo] = useState("");
  const [sort, setSort] = useState<RequestSort>("created_at_desc");
  const [offset, setOffset] = useState(0);

  const { data, isLoading, isError, error, refetch } = useRequestsQuery({
    status,
    priority,
    category,
    assigned_to: assignedTo || undefined,
    q: search,
    sort,
    limit: PAGE_SIZE,
    offset,
  });

  const handleFilterChange = (updater: () => void) => {
    updater();
    setOffset(0);
  };

  const adminNameById = new Map(admins.map((admin) => [admin.id, admin.full_name]));
  const total = data?.total ?? 0;
  const items = data?.items ?? [];
  const startItem = total === 0 ? 0 : offset + 1;
  const endItem = Math.min(offset + items.length, total);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          <p className="text-sm text-slate-600">{subtitle}</p>
        </div>
        <Link
          to="/requests/new"
          className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          New Request
        </Link>
      </div>

      <section
        aria-label="Filter requests"
        className={`grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 ${
          showAssigneeFilter ? "lg:grid-cols-6" : "lg:grid-cols-5"
        }`}
      >
        <div>
          <label htmlFor="filter-search" className="block text-xs font-medium text-slate-600">
            Search
          </label>
          <input
            id="filter-search"
            type="search"
            value={search}
            onChange={(e) => handleFilterChange(() => setSearch(e.target.value))}
            placeholder="Title or description..."
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="filter-status" className="block text-xs font-medium text-slate-600">
            Status
          </label>
          <select
            id="filter-status"
            value={status}
            onChange={(e) =>
              handleFilterChange(() => setStatus(e.target.value as RequestStatus | ""))
            }
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-slate-900 focus:outline-none"
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-priority" className="block text-xs font-medium text-slate-600">
            Priority
          </label>
          <select
            id="filter-priority"
            value={priority}
            onChange={(e) =>
              handleFilterChange(() => setPriority(e.target.value as RequestPriority | ""))
            }
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-slate-900 focus:outline-none"
          >
            <option value="">All priorities</option>
            {PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-category" className="block text-xs font-medium text-slate-600">
            Category
          </label>
          <select
            id="filter-category"
            value={category}
            onChange={(e) =>
              handleFilterChange(() => setCategory(e.target.value as RequestCategory | ""))
            }
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-slate-900 focus:outline-none"
          >
            <option value="">All categories</option>
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {showAssigneeFilter && (
          <div>
            <label htmlFor="filter-assignee" className="block text-xs font-medium text-slate-600">
              Assignee
            </label>
            <select
              id="filter-assignee"
              value={assignedTo}
              onChange={(e) => handleFilterChange(() => setAssignedTo(e.target.value))}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-slate-900 focus:outline-none"
            >
              <option value="">All assignees</option>
              {admins.map((admin) => (
                <option key={admin.id} value={admin.id}>
                  {admin.full_name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label htmlFor="filter-sort" className="block text-xs font-medium text-slate-600">
            Sort by
          </label>
          <select
            id="filter-sort"
            value={sort}
            onChange={(e) => handleFilterChange(() => setSort(e.target.value as RequestSort))}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-slate-900 focus:outline-none"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {isLoading && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          Loading requests...
        </div>
      )}

      {isError && (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-800"
        >
          <p>{error instanceof ApiError ? error.message : "Failed to load requests."}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 font-medium text-rose-800 hover:bg-rose-100"
          >
            Try again
          </button>
        </div>
      )}

      {!isLoading && !isError && items.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <h2 className="text-base font-semibold text-slate-900">No requests found</h2>
          <p className="mt-1 text-sm text-slate-600">
            Try clearing your filters or create a new support request.
          </p>
          <Link
            to="/requests/new"
            className="mt-4 inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Create Request
          </Link>
        </div>
      )}

      {!isLoading && !isError && items.length > 0 && (
        <div className="space-y-3">
          <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {items.map((req) => (
              <li key={req.id} className="p-4 transition hover:bg-slate-50">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <Link
                      to={`/requests/${req.id}`}
                      className="text-base font-semibold text-slate-900 hover:underline"
                    >
                      {req.title}
                    </Link>
                    <p className="line-clamp-2 text-sm text-slate-600">{req.description}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                    <StatusBadge status={req.status} />
                    <PriorityBadge priority={req.priority} />
                    <CategoryBadge category={req.category} />
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                  <span>Created {formatDateTime(req.created_at)}</span>
                  {showAssigneeFilter && (
                    <span>
                      Assignee:{" "}
                      {req.assigned_to
                        ? (adminNameById.get(req.assigned_to) ?? "Assigned")
                        : "Unassigned"}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-between text-sm text-slate-600">
            <span>
              Showing {startItem}–{endItem} of {total}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={offset === 0}
                onClick={() => setOffset((prev) => Math.max(0, prev - PAGE_SIZE))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={offset + PAGE_SIZE >= total}
                onClick={() => setOffset((prev) => prev + PAGE_SIZE)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
