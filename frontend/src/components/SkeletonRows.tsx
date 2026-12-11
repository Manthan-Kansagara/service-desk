import { cx } from "../lib/requestOptions";

function Bone({ className }: { className?: string }) {
  return (
    <div className={cx("animate-pulse rounded bg-slate-200/70 dark:bg-slate-800", className)} />
  );
}

export function SkeletonRows({
  count = 6,
  showAssignee = false,
}: {
  count?: number;
  showAssignee?: boolean;
}) {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading requests...</span>
      <ul aria-hidden="true" className="divide-y divide-slate-100 dark:divide-slate-800">
        {Array.from({ length: count }).map((_, i) => (
          <li key={i} className="flex items-start gap-4 py-4 pl-5 pr-4 sm:pr-5">
            <div className="min-w-0 flex-1">
              <Bone className={cx("h-4", i % 2 ? "w-1/2" : "w-2/3")} />
              <Bone className="mt-2.5 h-3 w-5/6" />
              <div className="mt-3 flex gap-2">
                <Bone className="h-3 w-14" />
                <Bone className="h-3 w-16" />
              </div>
            </div>
            <div className="hidden items-center gap-2 md:flex">
              <Bone className="h-5 w-20 rounded-full" />
              <Bone className="h-5 w-16 rounded-full" />
              <Bone className="h-5 w-20 rounded-md" />
            </div>
            {showAssignee && (
              <div className="hidden w-40 items-center gap-2 lg:flex">
                <Bone className="size-6 rounded-full" />
                <Bone className="h-3 w-24" />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
