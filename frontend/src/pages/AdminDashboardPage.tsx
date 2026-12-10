import { ApiError } from "../api/client";
import { useDashboardStatsQuery } from "../hooks/useAdmin";

interface BreakdownCardProps {
  title: string;
  data: Record<string, number>;
  total: number;
  barColor: string;
}

function BreakdownCard({ title, data, total, barColor }: BreakdownCardProps) {
  const entries = Object.entries(data);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      <ul className="mt-4 space-y-3">
        {entries.map(([label, count]) => {
          const pct = total > 0 ? Math.round((count / total) * 100) : 0;
          return (
            <li key={label} className="space-y-1">
              <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                <span className="capitalize">{label.replace("_", " ")}</span>
                <span>
                  {count} ({pct}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function AdminDashboardPage() {
  const statsQuery = useDashboardStatsQuery();

  if (statsQuery.isLoading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Loading dashboard metrics...
      </div>
    );
  }

  if (statsQuery.isError || !statsQuery.data) {
    return (
      <div
        role="alert"
        className="flex flex-col items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-800"
      >
        <p>
          {statsQuery.error instanceof ApiError
            ? statsQuery.error.message
            : "Unable to load dashboard stats."}
        </p>
        <button
          type="button"
          onClick={() => void statsQuery.refetch()}
          className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 font-medium text-rose-800"
        >
          Try again
        </button>
      </div>
    );
  }

  const stats = statsQuery.data;
  const maxDaily = Math.max(1, ...stats.created_last_14_days.map((day) => day.count));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Operations Dashboard</h1>
        <p className="text-sm text-slate-600">
          Live service request volume, resolution speed, and queue breakdown.
        </p>
      </div>

      <section aria-label="Summary metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Total Requests
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{stats.total_requests}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Open Queue</p>
          <p className="mt-2 text-3xl font-bold text-sky-700">{stats.by_status.open ?? 0}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">In Progress</p>
          <p className="mt-2 text-3xl font-bold text-amber-700">
            {stats.by_status.in_progress ?? 0}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Avg Resolution Time
          </p>
          <p className="mt-2 text-3xl font-bold text-emerald-700">
            {stats.avg_resolution_hours !== null ? `${stats.avg_resolution_hours}h` : "—"}
          </p>
        </div>
      </section>

      {stats.total_requests === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
          No requests have been submitted yet. Charts will populate once tickets arrive.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <BreakdownCard
          title="By Status"
          data={stats.by_status}
          total={stats.total_requests}
          barColor="bg-slate-800"
        />
        <BreakdownCard
          title="By Priority"
          data={stats.by_priority}
          total={stats.total_requests}
          barColor="bg-amber-600"
        />
        <BreakdownCard
          title="By Category"
          data={stats.by_category}
          total={stats.total_requests}
          barColor="bg-sky-600"
        />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">
          Requests Created (Last 14 Days, UTC)
        </h2>
        <div className="mt-4 flex h-44 items-end gap-1.5 overflow-x-auto pt-4">
          {stats.created_last_14_days.map((day) => {
            const heightPct =
              day.count > 0 ? Math.max(8, Math.round((day.count / maxDaily) * 100)) : 2;
            const shortLabel = day.date.slice(5);
            return (
              <div
                key={day.date}
                className="flex min-w-[2.2rem] flex-1 flex-col items-center gap-1"
              >
                <span className="text-[11px] font-medium text-slate-600">{day.count}</span>
                <div className="flex h-28 w-full items-end rounded bg-slate-100 p-0.5">
                  <div
                    title={`${day.date}: ${day.count}`}
                    className={`w-full rounded ${day.count > 0 ? "bg-slate-900" : "bg-slate-200"}`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className="text-[10px] text-slate-500">{shortLabel}</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
