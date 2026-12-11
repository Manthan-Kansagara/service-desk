import type { CommentItem, UserRole } from "../api/types";
import { cx, formatDateTime, relativeTime } from "../lib/requestOptions";
import { Avatar } from "./Avatar";
import { MessageIcon } from "./icons";

const ROLE_TAG: Record<UserRole, { label: string; className: string }> = {
  admin: { label: "Admin", className: "bg-indigo-50 text-indigo-700 ring-indigo-200" },
  user: { label: "User", className: "bg-slate-100 text-slate-600 ring-slate-200" },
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
      <div className="flex items-center gap-3 rounded-lg border border-dashed border-slate-300 px-4 py-6 text-sm text-slate-500">
        <MessageIcon size={16} className="shrink-0 text-slate-400" />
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
                <span className="text-sm font-medium text-slate-900">{comment.author_name}</span>
                <RoleTag role={comment.author_role} />
                {comment.is_internal && (
                  <span className="rounded px-1.5 py-px text-[11px] font-semibold bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200">
                    Internal note
                  </span>
                )}
                {comment.author_id === currentUserId && (
                  <span className="text-xs text-slate-500">(you)</span>
                )}
                <span className="text-xs text-slate-400" aria-hidden="true">
                  ·
                </span>
                <time
                  dateTime={comment.created_at}
                  title={fullTimestamp}
                  className="text-xs text-slate-500"
                >
                  {relativeTime(comment.created_at)}
                </time>
              </header>
              <div
                className={cx(
                  "mt-1.5 whitespace-pre-wrap break-words rounded-lg rounded-tl-sm border px-3.5 py-2.5 text-sm leading-relaxed text-slate-800",
                  comment.is_internal
                    ? "border-amber-200 bg-amber-50/60"
                    : comment.author_role === "admin"
                      ? "border-indigo-100 bg-indigo-50/50"
                      : "border-slate-200 bg-white",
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
