import { useId, type ReactNode } from "react";

import type {
  RequestCategory,
  RequestPriority,
  RequestStatus,
  RequestUpdateInput,
  ServiceRequest,
  UserResponse,
} from "../api/types";
import {
  CATEGORY_OPTIONS,
  PRIORITY_OPTIONS,
  STATUS_OPTIONS,
  cx,
  focusRing,
  formatDateTime,
  relativeTime,
  selectClass,
} from "../lib/requestOptions";
import { Avatar } from "./Avatar";
import { CategoryTag, PriorityBadge, StatusBadge } from "./StatusBadges";
import { ChevronDownIcon } from "./icons";

export interface RequestMetaPanelProps {
  request: ServiceRequest;
  editable: boolean;
  admins: UserResponse[];
  currentUserId?: string;
  updating?: boolean;
  error?: string | null;
  onUpdate?: (patch: RequestUpdateInput) => void;
}

const UNASSIGNED = "__unassigned__";

function Row({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-3 py-2">
      <dt className="text-sm text-slate-500 dark:text-slate-400">
        {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : label}
      </dt>
      <dd className="min-w-0 text-sm text-slate-900 dark:text-slate-100">{children}</dd>
    </div>
  );
}

function Select({
  id,
  value,
  disabled = false,
  onChange,
  options,
}: {
  id: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={selectClass}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDownIcon
        size={14}
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"
      />
    </div>
  );
}

function DateValue({ iso }: { iso: string | null }) {
  if (!iso) return <span className="text-slate-400 dark:text-slate-500">—</span>;
  const fullTimestamp = formatDateTime(iso);
  return (
    <time dateTime={iso} title={fullTimestamp} className="flex flex-col leading-snug">
      <span>{fullTimestamp}</span>
      <span className="text-xs text-slate-500 dark:text-slate-400">{relativeTime(iso)}</span>
    </time>
  );
}

export function RequestMetaPanel({
  request,
  editable,
  admins,
  currentUserId,
  updating = false,
  error = null,
  onUpdate,
}: RequestMetaPanelProps) {
  const ids = {
    status: useId(),
    priority: useId(),
    category: useId(),
    assignee: useId(),
  };

  const update = (patch: RequestUpdateInput) => onUpdate?.(patch);
  const resolvedAdminName = request.assigned_to
    ? (admins.find((admin) => admin.id === request.assigned_to)?.full_name ?? "Assigned")
    : null;

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-900/70 dark:bg-red-950/60 dark:text-red-300"
        >
          {error}
        </div>
      )}

      <dl className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800">
        <Row label="Status" htmlFor={editable ? ids.status : undefined}>
          {editable ? (
            <Select
              id={ids.status}
              value={request.status}
              disabled={updating}
              onChange={(value) => update({ status: value as RequestStatus })}
              options={STATUS_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label }))}
            />
          ) : (
            <StatusBadge status={request.status} />
          )}
        </Row>

        <Row label="Priority" htmlFor={editable ? ids.priority : undefined}>
          {editable ? (
            <Select
              id={ids.priority}
              value={request.priority}
              disabled={updating}
              onChange={(value) => update({ priority: value as RequestPriority })}
              options={PRIORITY_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label }))}
            />
          ) : (
            <PriorityBadge priority={request.priority} />
          )}
        </Row>

        <Row label="Category" htmlFor={editable ? ids.category : undefined}>
          {editable ? (
            <Select
              id={ids.category}
              value={request.category}
              disabled={updating}
              onChange={(value) => update({ category: value as RequestCategory })}
              options={CATEGORY_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label }))}
            />
          ) : (
            <CategoryTag category={request.category} />
          )}
        </Row>

        <Row label="Assignee" htmlFor={editable ? ids.assignee : undefined}>
          {editable ? (
            <div className="flex flex-col items-start gap-1.5">
              <Select
                id={ids.assignee}
                value={request.assigned_to ?? UNASSIGNED}
                disabled={updating}
                onChange={(value) => update({ assigned_to: value === UNASSIGNED ? null : value })}
                options={[
                  { value: UNASSIGNED, label: "Unassigned" },
                  ...admins.map((admin) => ({ value: admin.id, label: admin.full_name })),
                ]}
              />
              {currentUserId && request.assigned_to !== currentUserId && (
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => update({ assigned_to: currentUserId })}
                  className={cx(
                    "rounded text-xs font-medium text-indigo-700 hover:text-indigo-800 disabled:cursor-not-allowed disabled:opacity-60 dark:text-indigo-400 dark:hover:text-indigo-300",
                    focusRing,
                  )}
                >
                  Assign to me
                </button>
              )}
            </div>
          ) : (
            <span className="flex min-w-0 items-center gap-2">
              <Avatar name={resolvedAdminName} size="xs" decorative />
              <span
                className={resolvedAdminName ? "truncate" : "text-slate-500 dark:text-slate-400"}
              >
                {resolvedAdminName ?? "Unassigned"}
              </span>
            </span>
          )}
        </Row>

        <Row label="Created">
          <DateValue iso={request.created_at} />
        </Row>
        <Row label="Updated">
          <DateValue iso={request.updated_at} />
        </Row>
        <Row label="Resolved">
          <DateValue iso={request.resolved_at} />
        </Row>
      </dl>
    </div>
  );
}
