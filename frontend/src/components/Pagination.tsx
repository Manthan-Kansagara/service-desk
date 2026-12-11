import { cx, focusRing } from "../lib/requestOptions";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

export interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

const btn =
  "inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:disabled:hover:bg-slate-800";

export function Pagination({ page, pageSize, total, onPageChange }: PaginationProps) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 dark:border-slate-800 sm:px-5"
    >
      <p className="text-xs text-slate-600 dark:text-slate-400" aria-live="polite">
        Showing <span className="font-medium text-slate-900 dark:text-slate-100">{from}</span>
        {"–"}
        <span className="font-medium text-slate-900 dark:text-slate-100">{to}</span> of{" "}
        <span className="font-medium text-slate-900 dark:text-slate-100">{total}</span>
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={cx(btn, focusRing)}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeftIcon size={14} />
          <span>Previous</span>
        </button>
        <button
          type="button"
          className={cx(btn, focusRing)}
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
        >
          <span>Next</span>
          <ChevronRightIcon size={14} />
        </button>
      </div>
    </nav>
  );
}
