import type { RequestCategory, RequestPriority, RequestSort, RequestStatus } from "../api/types";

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
