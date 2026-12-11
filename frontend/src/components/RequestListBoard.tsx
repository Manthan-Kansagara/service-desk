import { useState } from "react";
import { Link } from "react-router-dom";

import { ApiError } from "../api/client";
import type { UserResponse } from "../api/types";
import { useRequestsQuery } from "../hooks/useRequests";
import { cx, focusRing } from "../lib/requestOptions";
import { EmptyState } from "./EmptyState";
import { ErrorState } from "./ErrorState";
import { Pagination } from "./Pagination";
import { RequestRow } from "./RequestRow";
import { RequestsToolbar, type RequestFiltersState } from "./RequestsToolbar";
import { SkeletonRows } from "./SkeletonRows";
import { PlusIcon, SearchIcon } from "./icons";

const PAGE_SIZE = 10;

const INITIAL_FILTERS: RequestFiltersState = {
  search: "",
  status: "",
  priority: "",
  category: "",
  assignedTo: "",
  sort: "created_at_desc",
};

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
  const [filters, setFilters] = useState<RequestFiltersState>(INITIAL_FILTERS);
  const [offset, setOffset] = useState(0);

  const { data, isLoading, isError, error, refetch } = useRequestsQuery({
    status: filters.status,
    priority: filters.priority,
    category: filters.category,
    assigned_to: filters.assignedTo || undefined,
    q: filters.search,
    sort: filters.sort,
    limit: PAGE_SIZE,
    offset,
  });

  const handleFiltersChange = (next: RequestFiltersState) => {
    setFilters(next);
    setOffset(0);
  };

  const handleClearFilters = () => {
    setFilters((prev) => ({
      ...INITIAL_FILTERS,
      sort: prev.sort,
    }));
    setOffset(0);
  };

  const adminNameById = new Map(admins.map((admin) => [admin.id, admin.full_name]));
  const total = data?.total ?? 0;
  const items = data?.items ?? [];
  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;
  const isFiltered =
    filters.search.trim() !== "" ||
    filters.status !== "" ||
    filters.priority !== "" ||
    filters.category !== "" ||
    (showAssigneeFilter && filters.assignedTo !== "");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-balance text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px] sm:leading-9">
            {title}
          </h1>
          <p className="mt-1 text-pretty text-sm leading-relaxed text-slate-600">{subtitle}</p>
        </div>
        <Link
          to="/requests/new"
          className={cx(
            "inline-flex h-9 items-center justify-center gap-1.5 self-start rounded-lg bg-indigo-600 px-3.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-indigo-700 sm:self-auto",
            focusRing,
          )}
        >
          <PlusIcon size={16} strokeWidth={2} />
          New Request
        </Link>
      </div>

      <RequestsToolbar
        filters={filters}
        onFiltersChange={handleFiltersChange}
        showAssigneeFilter={showAssigneeFilter}
        admins={admins}
      />

      <section
        aria-label={title}
        aria-busy={isLoading}
        className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.03]"
      >
        <div className="hidden items-center gap-6 border-b border-slate-200 bg-slate-50/60 py-2 pl-5 pr-5 text-xs font-medium text-slate-500 md:flex">
          <span className="flex-1">Request</span>
          <span>Status · Priority · Category</span>
          {showAssigneeFilter && <span className="hidden w-40 lg:block">Assignee</span>}
        </div>

        {isLoading && <SkeletonRows count={6} showAssignee={showAssigneeFilter} />}

        {isError && (
          <ErrorState
            description={error instanceof ApiError ? error.message : "Failed to load requests."}
            onRetry={() => void refetch()}
          />
        )}

        {!isLoading &&
          !isError &&
          items.length === 0 &&
          (isFiltered ? (
            <EmptyState
              icon={<SearchIcon size={20} />}
              title="No requests match your filters"
              description="Try a different search term, or clear the filters to see every request."
              action={
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className={cx(
                    "rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 shadow-sm transition-colors hover:bg-slate-50",
                    focusRing,
                  )}
                >
                  Clear filters
                </button>
              }
            />
          ) : (
            <EmptyState
              title={showAssigneeFilter ? "No requests yet" : "You haven't raised any requests"}
              description={
                showAssigneeFilter
                  ? "When people submit requests they'll appear here for triage."
                  : "Something not working? Create a request and the IT team will pick it up."
              }
              action={
                !showAssigneeFilter && (
                  <Link
                    to="/requests/new"
                    className={cx(
                      "inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700",
                      focusRing,
                    )}
                  >
                    <PlusIcon size={14} strokeWidth={2} />
                    New Request
                  </Link>
                )
              }
            />
          ))}

        {!isLoading && !isError && items.length > 0 && (
          <>
            <ul className="divide-y divide-slate-100">
              {items.map((request) => {
                const assigneeName = request.assigned_to
                  ? (adminNameById.get(request.assigned_to) ?? "Assigned")
                  : null;
                return (
                  <RequestRow
                    key={request.id}
                    request={request}
                    assigneeName={assigneeName}
                    showAssignee={showAssigneeFilter}
                  />
                );
              })}
            </ul>

            <Pagination
              page={currentPage}
              pageSize={PAGE_SIZE}
              total={total}
              onPageChange={(nextPage) => setOffset((nextPage - 1) * PAGE_SIZE)}
            />
          </>
        )}
      </section>
    </div>
  );
}
