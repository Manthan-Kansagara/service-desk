import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";

import { ApiError } from "../api/client";
import type { ActivityItem } from "../api/types";
import { CategoryBadge, PriorityBadge, StatusBadge } from "../components/StatusBadges";
import { useToast } from "../components/ToastProvider";
import { useAuth } from "../hooks/useAuth";
import {
  useActivityQuery,
  useAddCommentMutation,
  useCommentsQuery,
  useRequestQuery,
  useUpdateRequestMutation,
} from "../hooks/useRequests";
import { formatDateTime } from "../lib/requestOptions";

function formatActivityText(entry: ActivityItem): string {
  const details = entry.details;
  switch (entry.action) {
    case "created":
      return "created this request";
    case "commented":
      return "added a comment";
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

export function RequestDetailPage() {
  const { requestId = "" } = useParams<{ requestId: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();

  const requestQuery = useRequestQuery(requestId);
  const commentsQuery = useCommentsQuery(requestId);
  const activityQuery = useActivityQuery(requestId);
  const addCommentMutation = useAddCommentMutation(requestId);
  const updateRequestMutation = useUpdateRequestMutation(requestId);

  const [commentBody, setCommentBody] = useState("");
  const [commentError, setCommentError] = useState<string | null>(null);

  if (requestQuery.isLoading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Loading request details...
      </div>
    );
  }

  if (requestQuery.isError || !requestQuery.data) {
    const message =
      requestQuery.error instanceof ApiError
        ? requestQuery.error.message
        : "Unable to load request.";
    return (
      <div
        role="alert"
        className="mx-auto max-w-lg rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-800"
      >
        <p>{message}</p>
        <Link
          to="/requests"
          className="mt-4 inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
        >
          Back to My Requests
        </Link>
      </div>
    );
  }

  const req = requestQuery.data;
  const canClose =
    req.status === "resolved" && (user?.id === req.created_by || user?.role === "admin");

  const handleCloseRequest = async () => {
    try {
      await updateRequestMutation.mutateAsync({ status: "closed" });
      showToast("success", "Request closed.");
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Unable to close request.");
    }
  };

  const handleAddComment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCommentError(null);
    const cleaned = commentBody.trim();
    if (!cleaned || cleaned.length > 2000) {
      setCommentError("Comment must be between 1 and 2000 characters.");
      return;
    }

    try {
      await addCommentMutation.mutateAsync({ body: cleaned });
      setCommentBody("");
      showToast("success", "Comment posted.");
    } catch (err) {
      setCommentError(err instanceof ApiError ? err.message : "Failed to post comment.");
    }
  };

  const comments = commentsQuery.data?.items ?? [];
  const activities = activityQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <div>
        <Link to="/requests" className="text-sm font-medium text-slate-600 hover:text-slate-900">
          ← Back to My Requests
        </Link>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-slate-900">{req.title}</h1>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={req.status} />
              <PriorityBadge priority={req.priority} />
              <CategoryBadge category={req.category} />
            </div>
          </div>

          {canClose && (
            <button
              type="button"
              disabled={updateRequestMutation.isPending}
              onClick={() => void handleCloseRequest()}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {updateRequestMutation.isPending ? "Closing..." : "Close Request"}
            </button>
          )}
        </div>

        <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
          {req.description}
        </p>

        <dl className="mt-6 grid gap-3 border-t border-slate-100 pt-4 text-xs text-slate-600 sm:grid-cols-3">
          <div>
            <dt className="font-medium text-slate-500">Created</dt>
            <dd className="mt-0.5 text-slate-900">{formatDateTime(req.created_at)}</dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Last Updated</dt>
            <dd className="mt-0.5 text-slate-900">{formatDateTime(req.updated_at)}</dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Resolved</dt>
            <dd className="mt-0.5 text-slate-900">
              {req.resolved_at ? formatDateTime(req.resolved_at) : "Not resolved yet"}
            </dd>
          </div>
        </dl>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <h2 className="text-lg font-semibold text-slate-900">Comments ({comments.length})</h2>

          {commentsQuery.isLoading && <p className="text-sm text-slate-500">Loading comments...</p>}
          {commentsQuery.isError && (
            <p role="alert" className="text-sm text-rose-700">
              Unable to load comments.
            </p>
          )}
          {!commentsQuery.isLoading && !commentsQuery.isError && comments.length === 0 && (
            <p className="text-sm text-slate-500">No comments yet. Start the conversation below.</p>
          )}

          {comments.length > 0 && (
            <ul className="space-y-3">
              {comments.map((comment) => (
                <li
                  key={comment.id}
                  className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-slate-800">
                      {comment.author_name}{" "}
                      <span className="font-normal uppercase">({comment.author_role})</span>
                    </span>
                    <span>{formatDateTime(comment.created_at)}</span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-slate-700">{comment.body}</p>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={handleAddComment} className="space-y-3 border-t border-slate-100 pt-4">
            {commentError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
              >
                {commentError}
              </div>
            )}
            <div>
              <label htmlFor="comment-body" className="block text-sm font-medium text-slate-700">
                Add a comment
              </label>
              <textarea
                id="comment-body"
                rows={3}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                maxLength={2000}
                placeholder="Write an update or question..."
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={addCommentMutation.isPending}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {addCommentMutation.isPending ? "Posting..." : "Post Comment"}
              </button>
            </div>
          </form>
        </section>

        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Activity Timeline</h2>

          {activityQuery.isLoading && <p className="text-sm text-slate-500">Loading activity...</p>}
          {activityQuery.isError && (
            <p role="alert" className="text-sm text-rose-700">
              Unable to load activity.
            </p>
          )}
          {!activityQuery.isLoading && !activityQuery.isError && activities.length === 0 && (
            <p className="text-sm text-slate-500">No activity recorded yet.</p>
          )}

          {activities.length > 0 && (
            <ol className="space-y-3 border-l-2 border-slate-200 pl-4">
              {activities.map((entry) => (
                <li key={entry.id} className="text-sm">
                  <p className="text-slate-800">
                    <span className="font-semibold">{entry.actor_name}</span>{" "}
                    {formatActivityText(entry)}
                  </p>
                  <p className="text-xs text-slate-500">{formatDateTime(entry.created_at)}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
