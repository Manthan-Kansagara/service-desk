import { useId, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";

import { ApiError } from "../api/client";
import type { RequestUpdateInput } from "../api/types";
import { ActivityTimeline } from "../components/ActivityTimeline";
import { CommentThread } from "../components/CommentThread";
import { ErrorState } from "../components/ErrorState";
import { ReplyBox } from "../components/ReplyBox";
import { RequestMetaPanel } from "../components/RequestMetaPanel";
import { PriorityBadge, StatusBadge } from "../components/StatusBadges";
import { useToast } from "../components/ToastProvider";
import { ArrowLeftIcon } from "../components/icons";
import { useUsersQuery } from "../hooks/useAdmin";
import { useAuth } from "../hooks/useAuth";
import {
  useActivityQuery,
  useAddCommentMutation,
  useCommentsQuery,
  useRequestQuery,
  useUpdateRequestMutation,
} from "../hooks/useRequests";
import { cx, focusRing, formatDateTime, relativeTime, shortId } from "../lib/requestOptions";

function SidebarCard({ title, children }: { title: string; children: ReactNode }) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/30"
    >
      <h2
        id={headingId}
        className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

function DetailSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading request"
      className="grid grid-cols-1 items-start gap-6 @3xl:grid-cols-[minmax(0,1fr)_19rem] @5xl:grid-cols-[minmax(0,1fr)_21rem]"
    >
      <div className="flex flex-col gap-5">
        <div className="space-y-3">
          <div className="h-3 w-20 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-8 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-5 w-48 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
        <div className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
      </div>
      <div className="flex flex-col gap-4">
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
        <div className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
      </div>
    </div>
  );
}

export function RequestDetailPage() {
  const { requestId = "" } = useParams<{ requestId: string }>();
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();
  const commentsHeadingId = useId();

  const requestQuery = useRequestQuery(requestId);
  const commentsQuery = useCommentsQuery(requestId);
  const activityQuery = useActivityQuery(requestId);
  const adminsQuery = useUsersQuery({ role: "admin", is_active: true, limit: 100 }, isAdmin);
  const addCommentMutation = useAddCommentMutation(requestId);
  const updateRequestMutation = useUpdateRequestMutation(requestId);

  const [commentError, setCommentError] = useState<string | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const backHref = isAdmin ? "/admin/requests" : "/requests";
  const backLabel = isAdmin ? "Back to All Requests" : "Back to My Requests";

  if (requestQuery.isLoading) {
    return (
      <div className="@container flex min-w-0 flex-col gap-5">
        <Link
          to={backHref}
          className={cx(
            "inline-flex w-fit items-center gap-1.5 rounded-md text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100",
            focusRing,
          )}
        >
          <ArrowLeftIcon size={14} />
          {backLabel}
        </Link>
        <DetailSkeleton />
      </div>
    );
  }

  if (requestQuery.isError || !requestQuery.data) {
    const message =
      requestQuery.error instanceof ApiError
        ? requestQuery.error.message
        : "Unable to load request.";
    return (
      <div className="@container flex min-w-0 flex-col gap-5">
        <Link
          to={backHref}
          className={cx(
            "inline-flex w-fit items-center gap-1.5 rounded-md text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100",
            focusRing,
          )}
        >
          <ArrowLeftIcon size={14} />
          {backLabel}
        </Link>
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <ErrorState
            title="Couldn't load request"
            description={message}
            onRetry={() => void requestQuery.refetch()}
          />
        </div>
      </div>
    );
  }

  const req = requestQuery.data;
  const comments = commentsQuery.data?.items ?? [];
  const activities = activityQuery.data?.items ?? [];
  const admins = isAdmin ? (adminsQuery.data?.items ?? []) : [];
  const isOwner = user?.id === req.created_by;
  const canOwnerClose = req.status === "resolved" && isOwner && !isAdmin;
  const closed = req.status === "closed";

  const handleCloseRequest = async () => {
    setUpdateError(null);
    try {
      await updateRequestMutation.mutateAsync({ status: "closed" });
      showToast("success", "Request closed.");
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Unable to close request.";
      setUpdateError(message);
      showToast("error", message);
    }
  };

  const handleAdminUpdate = async (patch: RequestUpdateInput) => {
    setUpdateError(null);
    try {
      await updateRequestMutation.mutateAsync(patch);
      showToast("success", "Request updated.");
    } catch (err) {
      setUpdateError(err instanceof ApiError ? err.message : "Failed to update request.");
    }
  };

  const handleAddComment = async (body: string, isInternal: boolean) => {
    setCommentError(null);
    try {
      await addCommentMutation.mutateAsync({ body, is_internal: isInternal });
      showToast("success", isInternal ? "Internal note added." : "Comment posted.");
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Failed to post comment.";
      setCommentError(message);
      throw err;
    }
  };

  const createdFull = formatDateTime(req.created_at);

  return (
    <div className="@container flex min-w-0 flex-col gap-5">
      <Link
        to={backHref}
        className={cx(
          "inline-flex w-fit items-center gap-1.5 rounded-md text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100",
          focusRing,
        )}
      >
        <ArrowLeftIcon size={14} />
        {backLabel}
      </Link>

      <div className="grid grid-cols-1 items-start gap-6 @3xl:grid-cols-[minmax(0,1fr)_19rem] @5xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <header className="flex flex-col gap-3">
            <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {shortId(req.id)}
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <h1 className="text-balance break-words text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
                {req.title}
              </h1>
              {canOwnerClose && (
                <button
                  type="button"
                  disabled={updateRequestMutation.isPending}
                  onClick={() => void handleCloseRequest()}
                  className={cx(
                    "shrink-0 self-start rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60",
                    focusRing,
                  )}
                >
                  {updateRequestMutation.isPending ? "Closing..." : "Close Request"}
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={req.status} />
              <PriorityBadge priority={req.priority} />
              <span className="text-sm text-slate-500 dark:text-slate-400">
                Opened{" "}
                {isOwner ? (
                  <>
                    by <span className="text-slate-700 dark:text-slate-200">you</span>{" "}
                  </>
                ) : null}
                <time dateTime={req.created_at} title={createdFull}>
                  {relativeTime(req.created_at)}
                </time>
              </span>
            </div>
          </header>

          <section
            aria-label="Description"
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5"
          >
            <h2 className="sr-only">Description</h2>
            <p className="whitespace-pre-wrap break-words text-pretty text-sm leading-relaxed text-slate-800 dark:text-slate-200 sm:text-base sm:leading-relaxed">
              {req.description}
            </p>
          </section>

          <section aria-labelledby={commentsHeadingId} className="flex flex-col gap-4">
            <h2
              id={commentsHeadingId}
              className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Comments
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {comments.length}
              </span>
            </h2>

            {commentsQuery.isLoading && (
              <p className="text-sm text-slate-500 dark:text-slate-400">Loading comments...</p>
            )}
            {commentsQuery.isError && (
              <p role="alert" className="text-sm text-red-700 dark:text-red-400">
                Unable to load comments.
              </p>
            )}
            {!commentsQuery.isLoading && !commentsQuery.isError && (
              <CommentThread comments={comments} currentUserId={user?.id} />
            )}

            {closed ? (
              <p className="rounded-lg bg-slate-100 px-4 py-3 text-sm text-slate-600 dark:bg-slate-800/80 dark:text-slate-300">
                This request is closed.{" "}
                {isAdmin
                  ? "Reopen it to continue the conversation."
                  : "Open a new request if you still need help."}
              </p>
            ) : (
              user && (
                <ReplyBox
                  currentUser={user}
                  onSubmit={handleAddComment}
                  submitting={addCommentMutation.isPending}
                  error={commentError}
                />
              )
            )}
          </section>
        </div>

        <aside
          className="flex min-w-0 flex-col gap-4 @3xl:sticky @3xl:top-20"
          aria-label="Request details"
        >
          <SidebarCard title="Details">
            <RequestMetaPanel
              request={req}
              editable={isAdmin}
              admins={admins}
              currentUserId={user?.id}
              updating={updateRequestMutation.isPending}
              error={updateError}
              onUpdate={(patch) => void handleAdminUpdate(patch)}
            />
          </SidebarCard>

          <SidebarCard title="Activity">
            <div className="pt-2">
              {activityQuery.isLoading && (
                <p className="text-sm text-slate-500 dark:text-slate-400">Loading activity...</p>
              )}
              {activityQuery.isError && (
                <p role="alert" className="text-sm text-red-700 dark:text-red-400">
                  Unable to load activity.
                </p>
              )}
              {!activityQuery.isLoading && !activityQuery.isError && (
                <ActivityTimeline items={activities} />
              )}
            </div>
          </SidebarCard>
        </aside>
      </div>
    </div>
  );
}
