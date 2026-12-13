import { ApiError } from "../api/client";
import type {
  DashboardStatsResponse,
  RequestCategory,
  RequestPriority,
  RequestStatus,
} from "../api/types";
import { BreakdownCard, type BreakdownItem } from "../components/BreakdownCard";
import { ErrorState } from "../components/ErrorState";
import { KpiCard } from "../components/KpiCard";
import { RequestsTrendChart } from "../components/RequestsTrendChart";
import { CategoryIcon } from "../components/StatusBadges";
import { useDashboardStatsQuery } from "../hooks/useAdmin";
import {
  CATEGORY_LABEL,
  PRIORITY_BAR,
  PRIORITY_LABEL,
  STATUS_BAR,
  STATUS_LABEL,
  formatDuration,
  percent,
} from "../lib/requestOptions";

const STATUS_ORDER: RequestStatus[] = ["open", "in_progress", "resolved", "closed"];
const PRIORITY_ORDER: RequestPriority[] = ["urgent", "high", "medium", "low"];
const CATEGORY_ORDER: RequestCategory[] = ["hardware", "software", "access", "network", "other"];

const PRIORITY_FILL: Record<RequestPriority, string> = {
  ...PRIORITY_BAR,
  low: "bg-slate-400 dark:bg-slate-500",
};

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-4 sm:gap-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-1 gap-4 @lg:grid-cols-2 @3xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="mt-4 h-7 w-16 rounded bg-slate-200 dark:bg-slate-800" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div
            key={i}
            className="h-56 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
    </div>
  );
}

function DashboardContent({ stats }: { stats: DashboardStatsResponse }) {
  const total = stats.total_requests;
  const open = stats.by_status.open ?? 0;
  const inProgress = stats.by_status.in_progress ?? 0;

  const statusItems: BreakdownItem[] = STATUS_ORDER.map((status) => ({
    key: status,
    label: STATUS_LABEL[status],
    count: stats.by_status[status] ?? 0,
    barClass: STATUS_BAR[status],
  }));

  const priorityItems: BreakdownItem[] = PRIORITY_ORDER.map((priority) => ({
    key: priority,
    label: PRIORITY_LABEL[priority],
    count: stats.by_priority[priority] ?? 0,
    barClass: PRIORITY_FILL[priority],
  }));

  const categoryItems: BreakdownItem[] = CATEGORY_ORDER.map((category) => ({
    key: category,
    label: CATEGORY_LABEL[category],
    count: stats.by_category[category] ?? 0,
    barClass: "bg-slate-600 dark:bg-slate-400",
    icon: (
      <CategoryIcon
        category={category}
        size={14}
        className="shrink-0 text-slate-500 dark:text-slate-400"
      />
    ),
  }));

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <dl className="grid grid-cols-1 gap-4 @lg:grid-cols-2 @3xl:grid-cols-4">
        <KpiCard label="Total requests" value={total} hint="All time" />
        <KpiCard
          label="Open queue"
          accent={STATUS_BAR.open}
          value={open}
          hint={`${percent(open, total)}% of all requests`}
        />
        <KpiCard
          label="In progress"
          accent={STATUS_BAR.in_progress}
          value={inProgress}
          hint={`${percent(inProgress, total)}% of all requests`}
        />
        {stats.avg_resolution_hours === null ? (
          <KpiCard
            label="Avg resolution time"
            accent={STATUS_BAR.resolved}
            value="No resolved requests yet"
            muted
          />
        ) : (
          <KpiCard
            label="Avg resolution time"
            accent={STATUS_BAR.resolved}
            value={formatDuration(stats.avg_resolution_hours)}
            hint="From created to resolved"
          />
        )}
      </dl>

      {stats.sla_compliance_rate !== undefined && (
        <dl className="grid grid-cols-1 gap-4 @lg:grid-cols-2">
          <KpiCard
            label="SLA compliance"
            accent="bg-emerald-500"
            value={`${stats.sla_compliance_rate.toFixed(1)}%`}
            hint="Requests resolved or progressing within SLA window"
          />
          <KpiCard
            label="Active overdue"
            accent="bg-red-500"
            value={stats.overdue_requests ?? 0}
            hint="Open or in-progress requests past SLA deadline"
          />
        </dl>
      )}

      <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-3">
        <BreakdownCard title="By status" items={statusItems} total={total} />
        <BreakdownCard title="By priority" items={priorityItems} total={total} />
        <BreakdownCard title="By category" items={categoryItems} total={total} />
      </div>

      <RequestsTrendChart data={stats.created_last_14_days} />
    </div>
  );
}

export function AdminDashboardPage() {
  const statsQuery = useDashboardStatsQuery();

  return (
    <div className="@container flex min-w-0 flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-balance text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
          Dashboard
        </h1>
        <p className="text-pretty text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Request volume, resolution speed and how the queue breaks down.
        </p>
      </header>

      {statsQuery.isLoading && <DashboardSkeleton />}

      {statsQuery.isError && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <ErrorState
            title="Couldn't load dashboard"
            description={
              statsQuery.error instanceof ApiError
                ? statsQuery.error.message
                : "Unable to load dashboard stats."
            }
            onRetry={() => void statsQuery.refetch()}
          />
        </div>
      )}

      {!statsQuery.isLoading && !statsQuery.isError && statsQuery.data && (
        <DashboardContent stats={statsQuery.data} />
      )}
    </div>
  );
}
