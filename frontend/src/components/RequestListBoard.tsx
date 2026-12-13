import { useState } from "react";
import { Link } from "react-router-dom";

import { ApiError } from "../api/client";
import { exportRequestsCsv } from "../api/requests";
import type { UserResponse } from "../api/types";
import { useAuth } from "../hooks/useAuth";
import { useQuickUpdateRequestMutation, useRequestsQuery } from "../hooks/useRequests";
import { cx, focusRing } from "../lib/requestOptions";
import { EmptyState } from "./EmptyState";
import { ErrorState } from "./ErrorState";
import { Pagination } from "./Pagination";
import { RequestRow } from "./RequestRow";
import { RequestsToolbar, type RequestFiltersState } from "./RequestsToolbar";
import { SkeletonRows } from "./SkeletonRows";
import { useToast } from "./ToastProvider";
import { PlusIcon, SearchIcon } from "./icons";

const PAGE_SIZE = 10;

type QueueTab = "all" | "unassigned" | "mine" | "urgent" | "overdue";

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
  const { token, user } = useAuth();
  const { showToast } = useToast();
  const quickUpdateMutation = useQuickUpdateRequestMutation();
  const [filters, setFilters] = useState<RequestFiltersState>(INITIAL_FILTERS);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [offset, setOffset] = useState(0);

  const isUnassignedFilter = filters.assignedTo === "__unassigned__";
  const queryParams = {
    status: filters.status,
    priority: filters.priority,
    category: filters.category,
    assigned_to: isUnassignedFilter ? undefined : filters.assignedTo || undefined,
    unassigned: isUnassignedFilter ? true : undefined,
    overdue: overdueOnly ? true : undefined,
    q: filters.search,
    sort: filters.sort,
    limit: PAGE_SIZE,
    offset,
  };
  const { data, isLoading, isError, error, refetch } = useRequestsQuery(queryParams);

  const handleFiltersChange = (next: RequestFiltersState) => {
    setFilters(next);
    setOverdueOnly(false);
    setOffset(0);
  };

  const handleClearFilters = () => {
    setFilters((prev) => ({
      ...INITIAL_FILTERS,
      sort: prev.sort,
    }));
    setOverdueOnly(false);
    setOffset(0);
  };

  const handleSelectQueueTab = (tab: QueueTab) => {
    setOverdueOnly(tab === "overdue");
    setFilters((prev) => {
      const base = { ...INITIAL_FILTERS, sort: prev.sort };
      if (tab === "unassigned") {
        return { ...base, assignedTo: "__unassigned__" };
      }
      if (tab === "mine") {
        return { ...base, assignedTo: user?.id ?? "" };
      }
      if (tab === "urgent") {
        return { ...base, priority: "urgent" };
      }
      return base;
    });
    setOffset(0);
  };

  const handleExportCsv = async () => {
    if (!token || exporting) return;
    setExporting(true);
    try {
      const csvText = await exportRequestsCsv(token, queryParams);
      const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "requests-export.csv";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast("success", "Exported filtered requests CSV.");
    } catch {
      showToast("error", "Could not export requests CSV.");
    } finally {
      setExporting(false);
    }
  };

  const handleAssignToMe = async (requestId: string) => {
    if (!user) return;
    try {
      await quickUpdateMutation.mutateAsync({
        requestId,
        payload: { assigned_to: user.id },
      });
      showToast("success", "Assigned to you.");
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Could not assign request.");
    }
  };

  const activeQueueTab: QueueTab | null = (() => {
    if (overdueOnly) {
      return "overdue";
    }
    if (filters.status !== "" || filters.category !== "") {
      return null;
    }
    if (filters.assignedTo === "__unassigned__" && filters.priority === "") {
      return "unassigned";
    }
    if (user?.id && filters.assignedTo === user.id && filters.priority === "") {
      return "mine";
    }
    if (filters.priority === "urgent" && filters.assignedTo === "") {
      return "urgent";
    }
    if (filters.assignedTo === "" && filters.priority === "") {
      return "all";
    }
    return null;
  })();

  const queueTabs: Array<{ id: QueueTab; label: string }> = [
    { id: "all", label: "All" },
    { id: "unassigned", label: "Unassigned" },
    { id: "mine", label: "Assigned to me" },
    { id: "urgent", label: "Urgent" },
    { id: "overdue", label: "Overdue" },
  ];

  const adminNameById = new Map(admins.map((admin) => [admin.id, admin.full_name]));
  const total = data?.total ?? 0;
  const items = data?.items ?? [];
  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;
  const isFiltered =
    overdueOnly ||
    filters.search.trim() !== "" ||
    filters.status !== "" ||
    filters.priority !== "" ||
    filters.category !== "" ||
    (showAssigneeFilter && filters.assignedTo !== "");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-balance text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-[28px] sm:leading-9">
            {title}
          </h1>
          <p className="mt-1 text-pretty text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {showAssigneeFilter && (
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportCsv()}
              className={cx(
                "inline-flex h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800",
                focusRing,
              )}
            >
              {exporting ? "Exporting..." : "Export CSV"}
            </button>
          )}
          <Link
            to="/requests/new"
            className={cx(
              "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-indigo-700",
              focusRing,
            )}
          >
            <PlusIcon size={16} strokeWidth={2} />
            New Request
          </Link>
        </div>
      </div>

      {showAssigneeFilter && (
        <div role="group" aria-label="Queue filters" className="flex flex-wrap items-center gap-2">
          {queueTabs.map((tab) => {
            const active = activeQueueTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectQueueTab(tab.id)}
                className={cx(
                  "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:ring-indigo-800/80"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
                  focusRing,
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      <RequestsToolbar
        filters={filters}
        onFiltersChange={handleFiltersChange}
        showAssigneeFilter={showAssigneeFilter}
        admins={admins}
      />

      <section
        aria-label={title}
        aria-busy={isLoading}
        className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.03] dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/30"
      >
        <div className="hidden items-center gap-6 border-b border-slate-200 bg-slate-50/60 py-2 pl-5 pr-5 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400 md:flex">
          <span className="flex-1">Request</span>
          <span>Status · Priority · Category</span>
          {showAssigneeFilter && <span className="hidden w-40 lg:block">Assignee</span>}
          {showAssigneeFilter && <span className="hidden w-28 md:block" aria-hidden="true" />}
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
                    "rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 shadow-sm transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700",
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
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((request) => {
                const assigneeName = request.assigned_to
                  ? (adminNameById.get(request.assigned_to) ?? "Assigned")
                  : null;
                const canAssignToMe =
                  showAssigneeFilter && Boolean(user) && request.assigned_to !== user?.id;
                const isAssigningThisRow =
                  quickUpdateMutation.isPending &&
                  quickUpdateMutation.variables?.requestId === request.id;

                return (
                  <RequestRow
                    key={request.id}
                    request={request}
                    assigneeName={assigneeName}
                    showAssignee={showAssigneeFilter}
                    onAssignToMe={
                      canAssignToMe ? () => void handleAssignToMe(request.id) : undefined
                    }
                    assigning={isAssigningThisRow}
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
