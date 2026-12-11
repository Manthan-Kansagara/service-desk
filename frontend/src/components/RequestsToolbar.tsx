import { useId, useState, type ReactNode } from "react";

import type {
  RequestCategory,
  RequestPriority,
  RequestSort,
  RequestStatus,
  UserResponse,
} from "../api/types";
import {
  CATEGORY_LABEL,
  CATEGORY_OPTIONS,
  PRIORITY_LABEL,
  PRIORITY_OPTIONS,
  SORT_OPTIONS,
  STATUS_LABEL,
  STATUS_OPTIONS,
  cx,
  focusRing,
} from "../lib/requestOptions";
import { ChevronDownIcon, FilterIcon, SearchIcon, XIcon } from "./icons";

export interface RequestFiltersState {
  search: string;
  status: RequestStatus | "";
  priority: RequestPriority | "";
  category: RequestCategory | "";
  assignedTo: string;
  sort: RequestSort;
}

export interface RequestsToolbarProps {
  filters: RequestFiltersState;
  onFiltersChange: (next: RequestFiltersState) => void;
  showAssigneeFilter?: boolean;
  admins?: UserResponse[];
}

type FilterKey = "status" | "priority" | "category" | "assignedTo";

const controlBase =
  "h-9 w-full rounded-lg border border-slate-300 bg-white text-sm text-slate-900 shadow-sm transition-colors hover:border-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-100 dark:hover:border-slate-600 dark:focus:border-indigo-400 dark:focus:ring-indigo-400/20";

function Select({
  label,
  value,
  onChange,
  children,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cx("flex min-w-0 flex-col gap-1", className)}>
      <label htmlFor={id} className="text-xs font-medium text-slate-600 dark:text-slate-400">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cx(controlBase, "appearance-none truncate pl-3 pr-8")}
        >
          {children}
        </select>
        <ChevronDownIcon
          size={14}
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"
        />
      </div>
    </div>
  );
}

function getActiveFilterCount(filters: RequestFiltersState, showAssigneeFilter: boolean): number {
  const keys: FilterKey[] = showAssigneeFilter
    ? ["status", "priority", "category", "assignedTo"]
    : ["status", "priority", "category"];
  return keys.filter((k) => filters[k] !== "").length;
}

export function RequestsToolbar({
  filters,
  onFiltersChange,
  showAssigneeFilter = false,
  admins = [],
}: RequestsToolbarProps) {
  const [panelOpen, setPanelOpen] = useState(false);
  const panelId = useId();
  const searchId = useId();
  const activeCount = getActiveFilterCount(filters, showAssigneeFilter);

  const set = <K extends keyof RequestFiltersState>(key: K, value: RequestFiltersState[K]) =>
    onFiltersChange({ ...filters, [key]: value });

  const assigneeLabel = (id: string) =>
    id === "__unassigned__" ? "Unassigned" : (admins.find((a) => a.id === id)?.full_name ?? id);

  const chips: Array<{ key: FilterKey; label: string }> = [];
  if (filters.status !== "") {
    chips.push({ key: "status", label: `Status: ${STATUS_LABEL[filters.status]}` });
  }
  if (filters.priority !== "") {
    chips.push({ key: "priority", label: `Priority: ${PRIORITY_LABEL[filters.priority]}` });
  }
  if (filters.category !== "") {
    chips.push({ key: "category", label: `Category: ${CATEGORY_LABEL[filters.category]}` });
  }
  if (showAssigneeFilter && filters.assignedTo !== "") {
    chips.push({ key: "assignedTo", label: `Assignee: ${assigneeLabel(filters.assignedTo)}` });
  }

  const selects = (
    <>
      <Select
        label="Status"
        value={filters.status}
        onChange={(v) => set("status", v as RequestStatus | "")}
      >
        <option value="">All statuses</option>
        {STATUS_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </Select>

      <Select
        label="Priority"
        value={filters.priority}
        onChange={(v) => set("priority", v as RequestPriority | "")}
      >
        <option value="">All priorities</option>
        {PRIORITY_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </Select>

      <Select
        label="Category"
        value={filters.category}
        onChange={(v) => set("category", v as RequestCategory | "")}
      >
        <option value="">All categories</option>
        {CATEGORY_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </Select>

      {showAssigneeFilter && (
        <Select label="Assignee" value={filters.assignedTo} onChange={(v) => set("assignedTo", v)}>
          <option value="">All assignees</option>
          <option value="__unassigned__">Unassigned</option>
          {admins.map((admin) => (
            <option key={admin.id} value={admin.id}>
              {admin.full_name}
            </option>
          ))}
        </Select>
      )}

      <Select label="Sort by" value={filters.sort} onChange={(v) => set("sort", v as RequestSort)}>
        {SORT_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </Select>
    </>
  );

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm shadow-slate-900/[0.03] dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/30 sm:p-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end">
        <div className="flex items-end gap-2 xl:w-64 xl:shrink-0">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <label
              htmlFor={searchId}
              className="text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Search
            </label>
            <div className="relative">
              <SearchIcon
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"
              />
              <input
                id={searchId}
                type="search"
                value={filters.search}
                onChange={(e) => set("search", e.target.value)}
                placeholder="Title or description..."
                className={cx(
                  controlBase,
                  "pl-9 pr-3 placeholder:text-slate-500 dark:placeholder:text-slate-500",
                )}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPanelOpen((v) => !v)}
            aria-expanded={panelOpen}
            aria-controls={panelId}
            className={cx(
              "inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm font-medium shadow-sm transition-colors xl:hidden",
              panelOpen || activeCount > 0
                ? "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800/80 dark:bg-indigo-950/70 dark:text-indigo-300"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700",
              focusRing,
            )}
          >
            <FilterIcon size={15} />
            Filters
            {activeCount > 0 && (
              <span className="flex size-5 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-semibold text-white">
                {activeCount}
                <span className="sr-only"> active</span>
              </span>
            )}
          </button>
        </div>

        <div
          id={panelId}
          className={cx(
            "grid-cols-1 gap-3 border-t border-slate-100 pt-3 dark:border-slate-800 sm:grid-cols-2 xl:grid xl:flex-1 xl:border-0 xl:pt-0",
            showAssigneeFilter ? "xl:grid-cols-5" : "xl:grid-cols-4",
            panelOpen ? "grid" : "hidden",
          )}
        >
          {selects}
        </div>
      </div>

      {chips.length > 0 && (
        <ul
          aria-label="Active filters"
          className="mt-3 flex flex-wrap items-center gap-1.5 xl:hidden"
        >
          {chips.map((chip) => (
            <li key={chip.key}>
              <button
                type="button"
                onClick={() => set(chip.key, "")}
                className={cx(
                  "inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 py-1 pl-2.5 pr-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-700",
                  focusRing,
                )}
              >
                {chip.label}
                <XIcon size={12} className="text-slate-500 dark:text-slate-400" />
                <span className="sr-only">Remove filter</span>
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() =>
                onFiltersChange({
                  ...filters,
                  status: "",
                  priority: "",
                  category: "",
                  assignedTo: "",
                })
              }
              className={cx(
                "rounded px-1.5 py-1 text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-400",
                focusRing,
              )}
            >
              Clear all
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}
