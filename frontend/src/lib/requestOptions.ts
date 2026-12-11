import type {
  ActivityItem,
  RequestCategory,
  RequestPriority,
  RequestSort,
  RequestStatus,
} from "../api/types";

export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-indigo-400 dark:focus-visible:ring-offset-slate-900";

export const selectClass =
  "w-full appearance-none rounded-lg border border-slate-300 bg-white py-1.5 pl-2.5 pr-8 text-sm text-slate-900 shadow-sm transition-colors hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:border-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-600 dark:focus-visible:border-indigo-400 dark:focus-visible:ring-indigo-400";

export const CATEGORY_LABEL: Record<RequestCategory, string> = {
  hardware: "Hardware",
  software: "Software",
  access: "Access",
  network: "Network",
  other: "Other",
};

export const PRIORITY_LABEL: Record<RequestPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

export const STATUS_LABEL: Record<RequestStatus, string> = {
  open: "Open",
  in_progress: "In Progress",
  resolved: "Resolved",
  closed: "Closed",
};

export const STATUS_BAR: Record<RequestStatus, string> = {
  open: "bg-sky-500",
  in_progress: "bg-amber-500",
  resolved: "bg-emerald-500",
  closed: "bg-slate-400",
};

export const PRIORITY_BAR: Record<RequestPriority, string> = {
  low: "bg-slate-300 dark:bg-slate-600",
  medium: "bg-blue-500",
  high: "bg-orange-500",
  urgent: "bg-red-600",
};

export const CATEGORY_OPTIONS: readonly { value: RequestCategory; label: string }[] = [
  { value: "hardware", label: "Hardware" },
  { value: "software", label: "Software" },
  { value: "access", label: "Access" },
  { value: "network", label: "Network" },
  { value: "other", label: "Other" },
];

export const PRIORITY_OPTIONS: readonly { value: RequestPriority; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

export const STATUS_OPTIONS: readonly { value: RequestStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
];

export const SORT_OPTIONS: readonly { value: RequestSort; label: string }[] = [
  { value: "created_at_desc", label: "Newest first" },
  { value: "created_at_asc", label: "Oldest first" },
  { value: "updated_at_desc", label: "Recently updated" },
  { value: "priority_desc", label: "Highest priority" },
];

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function shortId(id: string): string {
  return `#${id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

export function relativeTime(iso: string, now: number = Date.now()): string {
  const timestamp = new Date(iso).getTime();
  if (Number.isNaN(timestamp)) return iso;
  const diff = Math.max(0, now - timestamp);
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (
    ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() ||
    "?"
  );
}

export function formatDuration(hours: number): string {
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m`;
  if (hours < 48) return `${Number(hours.toFixed(1))}h`;
  return `${Number((hours / 24).toFixed(1))}d`;
}

export function percent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

export function utcDayLabel(
  date: string,
  opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" },
): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, {
    ...opts,
    timeZone: "UTC",
  });
}

export function formatActivityText(entry: ActivityItem): string {
  const details = entry.details;
  switch (entry.action) {
    case "created":
      return "created this request";
    case "commented":
      return details.is_internal === true ? "added an internal note" : "added a comment";
    case "status_changed":
      return `changed status from ${String(details.old ?? "?")} to ${String(details.new ?? "?")}`;
    case "priority_changed":
      return `changed priority from ${String(details.old ?? "?")} to ${String(details.new ?? "?")}`;
    case "category_changed":
      return `changed category from ${String(details.old ?? "?")} to ${String(details.new ?? "?")}`;
    case "assigned":
      return details.new ? "assigned the request" : "unassigned the request";
    default:
      return entry.action;
  }
}
