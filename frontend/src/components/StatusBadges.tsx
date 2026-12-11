import type { RequestCategory, RequestPriority, RequestStatus } from "../api/types";
import { CATEGORY_LABEL, PRIORITY_LABEL, STATUS_LABEL, cx } from "../lib/requestOptions";
import { AppWindowIcon, KeyIcon, LaptopIcon, TagIcon, WifiIcon } from "./icons";

const STATUS_STYLES: Record<RequestStatus, { pill: string; dot: string }> = {
  open: { pill: "bg-sky-50 text-sky-800 ring-sky-200", dot: "bg-sky-500" },
  in_progress: { pill: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-500" },
  resolved: { pill: "bg-emerald-50 text-emerald-800 ring-emerald-200", dot: "bg-emerald-500" },
  closed: { pill: "bg-slate-100 text-slate-700 ring-slate-200", dot: "bg-slate-400" },
};

const PRIORITY_STYLES: Record<RequestPriority, string> = {
  low: "bg-slate-100 text-slate-700 ring-slate-200",
  medium: "bg-blue-50 text-blue-800 ring-blue-200",
  high: "bg-orange-50 text-orange-800 ring-orange-200",
  urgent: "bg-red-100 text-red-800 ring-red-300 font-semibold",
};

const PRIORITY_LEVEL: Record<RequestPriority, number> = {
  low: 1,
  medium: 2,
  high: 3,
  urgent: 3,
};

const CATEGORY_ICON: Record<RequestCategory, typeof LaptopIcon> = {
  hardware: LaptopIcon,
  software: AppWindowIcon,
  access: KeyIcon,
  network: WifiIcon,
  other: TagIcon,
};

function PriorityBars({ priority }: { priority: RequestPriority }) {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="shrink-0">
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={i * 3.5}
          y={7 - i * 3}
          width="2.5"
          height={3 + i * 3}
          rx="0.75"
          fill="currentColor"
          opacity={i < PRIORITY_LEVEL[priority] ? 1 : 0.25}
        />
      ))}
    </svg>
  );
}

export function StatusBadge({ status, className }: { status: RequestStatus; className?: string }) {
  const style = STATUS_STYLES[status];
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        style.pill,
        className,
      )}
    >
      <span className={cx("size-1.5 rounded-full", style.dot)} aria-hidden="true" />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function PriorityBadge({
  priority,
  className,
}: {
  priority: RequestPriority;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        PRIORITY_STYLES[priority],
        className,
      )}
    >
      <PriorityBars priority={priority} />
      <span className="sr-only">Priority: </span>
      {PRIORITY_LABEL[priority]}
    </span>
  );
}

export function CategoryIcon({
  category,
  size = 12,
  className = "text-slate-500",
}: {
  category: RequestCategory;
  size?: number;
  className?: string;
}) {
  const Icon = CATEGORY_ICON[category];
  return <Icon size={size} className={className} />;
}

export function CategoryTag({
  category,
  className,
}: {
  category: RequestCategory;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-xs text-slate-600",
        className,
      )}
    >
      <CategoryIcon category={category} size={12} className="text-slate-500" />
      {CATEGORY_LABEL[category]}
    </span>
  );
}

export function CategoryBadge({ category }: { category: RequestCategory }) {
  return <CategoryTag category={category} />;
}
