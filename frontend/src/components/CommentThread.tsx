import type { CommentItem, UserRole } from "../api/types";
import { cx, formatDateTime, relativeTime } from "../lib/requestOptions";
import { Avatar } from "./Avatar";
import { MessageIcon } from "./icons";

const ROLE_TAG: Record<UserRole, { label: string; className: string }> = {
  admin: {
    label: "Admin",
    className:
      "bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:ring-indigo-800/80",
  },
  user: {
    label: "User",
    className:
      "bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
  },
};

function RoleTag({ role }: { role: UserRole }) {
  const tag = ROLE_TAG[role];
  return (
    <span
      className={cx(
        "rounded px-1.5 py-px text-[11px] font-medium ring-1 ring-inset",
        tag.className,
      )}
    >
      {tag.label}
    </span>
  );
}

export interface CommentThreadProps {
  comments: CommentItem[];
  currentUserId?: string;
}

export function CommentThread({ comments, currentUserId }: CommentThreadProps) {
  if (comments.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-dashed border-slate-300 px-4 py-6 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
        <MessageIcon size={16} className="shrink-0 text-slate-400 dark:text-slate-500" />
        No comments yet. Replies from you and the support team will appear here.
      </div>
    );
  }

  return (
    <ol className="flex flex-col gap-5">
      {comments.map((comment) => {
        const fullTimestamp = formatDateTime(comment.created_at);
        return (
          <li key={comment.id} className="flex gap-3">
            <Avatar name={comment.author_name} size="md" decorative />
            <article className="min-w-0 flex-1" aria-label={`Comment by ${comment.author_name}`}>
              <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {comment.author_name}
                </span>
                <RoleTag role={comment.author_role} />
                {comment.is_internal && (
                  <span className="rounded bg-amber-50 px-1.5 py-px text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800/80">
                    Internal note
                  </span>
                )}
                {comment.author_id === currentUserId && (
                  <span className="text-xs text-slate-500 dark:text-slate-400">(you)</span>
                )}
                <span className="text-xs text-slate-400 dark:text-slate-500" aria-hidden="true">
                  ·
                </span>
                <time
                  dateTime={comment.created_at}
                  title={fullTimestamp}
                  className="text-xs text-slate-500 dark:text-slate-400"
                >
                  {relativeTime(comment.created_at)}
                </time>
              </header>
              <div
                className={cx(
                  "mt-1.5 whitespace-pre-wrap break-words rounded-lg rounded-tl-sm border px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200",
                  comment.is_internal
                    ? "border-amber-200 bg-amber-50/60 dark:border-amber-800/70 dark:bg-amber-950/35"
                    : comment.author_role === "admin"
                      ? "border-indigo-100 bg-indigo-50/50 dark:border-indigo-900/70 dark:bg-indigo-950/35"
                      : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900",
                )}
              >
                {comment.body}
              </div>
            </article>
          </li>
        );
      })}
    </ol>
  );
}
