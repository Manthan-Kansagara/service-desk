import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";

import { ApiError } from "../api/client";
import type {
  ActivityItem,
  RequestCategory,
  RequestPriority,
  RequestStatus,
  RequestUpdateInput,
  ServiceRequest,
} from "../api/types";
import { CategoryBadge, PriorityBadge, StatusBadge } from "../components/StatusBadges";
import { useToast } from "../components/ToastProvider";
import { useUsersQuery } from "../hooks/useAdmin";
import { useAuth } from "../hooks/useAuth";
import {
  useActivityQuery,
  useAddCommentMutation,
  useCommentsQuery,
  useRequestQuery,
  useUpdateRequestMutation,
} from "../hooks/useRequests";
import {
  CATEGORY_OPTIONS,
  PRIORITY_OPTIONS,
  STATUS_OPTIONS,
  formatDateTime,
} from "../lib/requestOptions";

const ALLOWED_NEXT_STATUSES: Record<RequestStatus, RequestStatus[]> = {
  open: ["open", "in_progress"],
  in_progress: ["in_progress", "resolved"],
  resolved: ["resolved", "in_progress", "closed"],
  closed: ["closed"],
};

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

function AdminTriagePanel({ req }: { req: ServiceRequest }) {
  const { showToast } = useToast();
  const updateMutation = useUpdateRequestMutation(req.id);
  const adminsQuery = useUsersQuery({ role: "admin", is_active: true, limit: 100 });

  const [status, setStatus] = useState<RequestStatus>(req.status);
  const [priority, setPriority] = useState<RequestPriority>(req.priority);
  const [category, setCategory] = useState<RequestCategory>(req.category);
  const [assignedTo, setAssignedTo] = useState<string>(req.assigned_to ?? "");
  const [triageError, setTriageError] = useState<string | null>(null);

  const allowedStatuses = ALLOWED_NEXT_STATUSES[req.status];
  const admins = adminsQuery.data?.items ?? [];

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTriageError(null);

    const payload: RequestUpdateInput = {};
    if (status !== req.status) payload.status = status;
    if (priority !== req.priority) payload.priority = priority;
    if (category !== req.category) payload.category = category;
    const nextAssignee = assignedTo || null;
    if (nextAssignee !== req.assigned_to) payload.assigned_to = nextAssignee;

    if (Object.keys(payload).length === 0) {
      showToast("info", "No changes to save.");
      return;
    }

    try {
      await updateMutation.mutateAsync(payload);
      showToast("success", "Request updated.");
    } catch (err) {
      setTriageError(err instanceof ApiError ? err.message : "Failed to update request.");
    }
  };

  return (
    <section
      aria-label="Admin controls"
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <h2 className="text-base font-semibold text-slate-900">Admin Controls</h2>
      <p className="mt-0.5 text-xs text-slate-500">
        Update workflow status, priority, category, or assign an administrator.
      </p>

      {triageError && (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
        >
          {triageError}
        </div>
      )}

      <form onSubmit={handleSave} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="admin-status" className="block text-xs font-medium text-slate-600">
            Status
          </label>
          <select
            id="admin-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as RequestStatus)}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
          >
            {STATUS_OPTIONS.filter((opt) => allowedStatuses.includes(opt.value)).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="admin-priority" className="block text-xs font-medium text-slate-600">
            Priority
          </label>
          <select
            id="admin-priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as RequestPriority)}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
          >
            {PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="admin-category" className="block text-xs font-medium text-slate-600">
            Category
          </label>
          <select
            id="admin-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as RequestCategory)}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="admin-assignee" className="block text-xs font-medium text-slate-600">
            Assignee
          </label>
          <select
            id="admin-assignee"
            value={assignedTo}
            onChange={(e) => setAssignedTo(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
          >
            <option value="">Unassigned</option>
            {admins.map((admin) => (
              <option key={admin.id} value={admin.id}>
                {admin.full_name}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
          <button
            type="submit"
            disabled={updateMutation.isPending}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {updateMutation.isPending ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </section>
  );
}

export function RequestDetailPage() {
  const { requestId = "" } = useParams<{ requestId: string }>();
  const { user, isAdmin } = useAuth();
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
  const canOwnerClose = req.status === "resolved" && user?.id === req.created_by && !isAdmin;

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
        <Link
          to={isAdmin ? "/admin/requests" : "/requests"}
          className="text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          ← Back to {isAdmin ? "All Requests" : "My Requests"}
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

          {canOwnerClose && (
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

      {isAdmin && <AdminTriagePanel key={`${req.id}-${req.updated_at}`} req={req} />}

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
