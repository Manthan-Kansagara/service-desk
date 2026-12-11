import { useEffect, useId, useRef, useState } from "react";

import { ApiError } from "../api/client";
import type { UserResponse, UserRole } from "../api/types";
import { Avatar } from "../components/Avatar";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { Pagination } from "../components/Pagination";
import { useToast } from "../components/ToastProvider";
import { AlertIcon, ChevronDownIcon, SearchIcon, UsersIcon } from "../components/icons";
import { useUpdateUserMutation, useUsersQuery } from "../hooks/useAdmin";
import { useAuth } from "../hooks/useAuth";
import { cx, focusRing, formatDateTime } from "../lib/requestOptions";

const PAGE_SIZE = 20;

const controlBase =
  "h-9 w-full rounded-lg border border-slate-300 bg-white text-sm text-slate-900 shadow-sm transition-colors hover:border-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-100 dark:hover:border-slate-600 dark:focus:border-indigo-400 dark:focus:ring-indigo-400/20";

function UsersSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="Loading users"
      className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900"
    >
      <span className="sr-only">Loading users...</span>
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="size-8 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
            <div className="space-y-2">
              <div className="h-3.5 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-3 w-44 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            </div>
          </div>
          <div className="hidden items-center gap-4 sm:flex">
            <div className="h-7 w-20 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-6 w-16 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
            <div className="h-7 w-20 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          </div>
        </div>
      ))}
    </div>
  );
}

function DeactivateConfirmDialog({
  user,
  isPending,
  onCancel,
  onConfirm,
}: {
  user: UserResponse;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const titleId = useId();
  const descId = useId();
  const cancelBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    cancelBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isPending) {
        onCancel();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus();
    };
  }, [isPending, onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-5 dark:bg-black/70"
      role="presentation"
      onClick={() => {
        if (!isPending) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[420px] rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex size-11 items-center justify-center rounded-xl bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-400">
          <AlertIcon size={20} />
        </div>
        <h2
          id={titleId}
          className="mt-5 text-lg font-semibold tracking-tight text-slate-950 dark:text-white"
        >
          Deactivate account?
        </h2>
        <p id={descId} className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
          <span className="font-medium text-slate-900 dark:text-slate-100">{user.full_name}</span>{" "}
          will no longer be able to sign in or submit requests. You can activate this account again
          later.
        </p>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            ref={cancelBtnRef}
            type="button"
            disabled={isPending}
            onClick={onCancel}
            className={cx(
              "inline-flex h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700",
              focusRing,
            )}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={onConfirm}
            className={cx(
              "inline-flex h-9 items-center justify-center rounded-lg bg-red-700 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60",
              focusRing,
            )}
          >
            {isPending ? "Deactivating..." : "Deactivate account"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRole | "">("");
  const [activeFilter, setActiveFilter] = useState<"" | "true" | "false">("");
  const [offset, setOffset] = useState(0);
  const [pendingDeactivateUser, setPendingDeactivateUser] = useState<UserResponse | null>(null);

  const usersQuery = useUsersQuery({
    q: search,
    role: roleFilter,
    is_active: activeFilter === "" ? "" : activeFilter === "true",
    limit: PAGE_SIZE,
    offset,
  });
  const updateUserMutation = useUpdateUserMutation();

  const handleFilterChange = (updater: () => void) => {
    updater();
    setOffset(0);
  };

  const handleRoleChange = async (target: UserResponse, nextRole: UserRole) => {
    if (target.id === currentUser?.id) return;
    try {
      await updateUserMutation.mutateAsync({
        userId: target.id,
        payload: { role: nextRole },
      });
      showToast("success", `Updated ${target.full_name}'s role to ${nextRole}.`);
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Failed to update role.");
    }
  };

  const applyActiveState = async (target: UserResponse, nextActive: boolean) => {
    if (target.id === currentUser?.id) return false;
    try {
      await updateUserMutation.mutateAsync({
        userId: target.id,
        payload: { is_active: nextActive },
      });
      showToast("success", `${target.full_name} is now ${nextActive ? "active" : "inactive"}.`);
      return true;
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Failed to update status.");
      return false;
    }
  };

  const handleToggleClick = (target: UserResponse) => {
    if (target.id === currentUser?.id) return;
    if (target.is_active) {
      setPendingDeactivateUser(target);
    } else {
      void applyActiveState(target, true);
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!pendingDeactivateUser) return;
    const ok = await applyActiveState(pendingDeactivateUser, false);
    if (ok) {
      setPendingDeactivateUser(null);
    }
  };

  const items = usersQuery.data?.items ?? [];
  const total = usersQuery.data?.total ?? 0;
  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div>
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-400">
          Admin
        </p>
        <h1 className="text-balance text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
          Users Management
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage user roles and deactivate accounts when needed.
        </p>
      </div>

      <section
        aria-label="Filter users"
        className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/[0.03] dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/30 sm:grid-cols-3"
      >
        <div className="flex flex-col gap-1">
          <label
            htmlFor="users-search"
            className="text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Search
          </label>
          <div className="relative">
            <SearchIcon
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
            />
            <input
              id="users-search"
              type="search"
              value={search}
              onChange={(e) => handleFilterChange(() => setSearch(e.target.value))}
              placeholder="Name or email..."
              className={cx(
                controlBase,
                "pl-9 pr-3 placeholder:text-slate-400 dark:placeholder:text-slate-500",
              )}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor="users-role"
            className="text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Role
          </label>
          <div className="relative">
            <select
              id="users-role"
              value={roleFilter}
              onChange={(e) =>
                handleFilterChange(() => setRoleFilter(e.target.value as UserRole | ""))
              }
              className={cx(controlBase, "appearance-none pl-3 pr-8")}
            >
              <option value="">All roles</option>
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </select>
            <ChevronDownIcon
              size={14}
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor="users-active"
            className="text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Account Status
          </label>
          <div className="relative">
            <select
              id="users-active"
              value={activeFilter}
              onChange={(e) =>
                handleFilterChange(() => setActiveFilter(e.target.value as "" | "true" | "false"))
              }
              className={cx(controlBase, "appearance-none pl-3 pr-8")}
            >
              <option value="">All statuses</option>
              <option value="true">Active</option>
              <option value="false">Deactivated</option>
            </select>
            <ChevronDownIcon
              size={14}
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"
            />
          </div>
        </div>
      </section>

      {usersQuery.isLoading && <UsersSkeleton />}

      {usersQuery.isError && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <ErrorState
            title="Couldn't load users"
            description={
              usersQuery.error instanceof ApiError
                ? usersQuery.error.message
                : "Failed to load users."
            }
            onRetry={() => void usersQuery.refetch()}
          />
        </div>
      )}

      {!usersQuery.isLoading && !usersQuery.isError && items.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <EmptyState
            icon={<UsersIcon size={20} />}
            title="No users found"
            description="Try a different search term or adjust your role and status filters."
          />
        </div>
      )}

      {!usersQuery.isLoading && !usersQuery.isError && items.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.03] dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/30">
          <div className="md:overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="hidden border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400 md:table-header-group">
                <tr>
                  <th scope="col" className="px-4 py-3.5">
                    User
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Role
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Created
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((account) => {
                  const isSelf = account.id === currentUser?.id;
                  return (
                    <tr
                      key={account.id}
                      className="grid grid-cols-1 gap-3 p-4 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40 md:table-row md:p-0"
                    >
                      <td className="md:px-4 md:py-3.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar name={account.full_name} size="md" decorative />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                                {account.full_name}
                              </span>
                              {isSelf && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600 ring-1 ring-inset ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">
                                  You
                                </span>
                              )}
                            </div>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {account.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="flex items-center justify-between gap-3 md:table-cell md:px-4 md:py-3.5">
                        <span
                          aria-hidden="true"
                          className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 md:hidden"
                        >
                          Role
                        </span>
                        <label htmlFor={`role-${account.id}`} className="sr-only">
                          Role for {account.full_name}
                        </label>
                        <div className="relative w-28 md:w-24">
                          <select
                            id={`role-${account.id}`}
                            value={account.role}
                            disabled={isSelf || updateUserMutation.isPending}
                            title={isSelf ? "You can't change your own role" : undefined}
                            onChange={(e) =>
                              void handleRoleChange(account, e.target.value as UserRole)
                            }
                            className={cx(
                              "h-8 w-full appearance-none rounded-lg border border-slate-300 bg-white pl-2.5 pr-7 text-xs font-medium text-slate-800 transition-colors hover:border-slate-400 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-55 dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-200 dark:hover:border-slate-600 dark:disabled:bg-slate-800",
                              focusRing,
                            )}
                          >
                            <option value="user">User</option>
                            <option value="admin">Admin</option>
                          </select>
                          <ChevronDownIcon
                            size={12}
                            className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"
                          />
                        </div>
                      </td>

                      <td className="flex items-center justify-between gap-3 md:table-cell md:px-4 md:py-3.5">
                        <span
                          aria-hidden="true"
                          className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 md:hidden"
                        >
                          Status
                        </span>
                        <span
                          className={cx(
                            "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset",
                            account.is_active
                              ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/80"
                              : "bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-700",
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cx(
                              "size-1.5 rounded-full",
                              account.is_active
                                ? "bg-emerald-500 dark:bg-emerald-400"
                                : "bg-slate-400 dark:bg-slate-500",
                            )}
                          />
                          {account.is_active ? "Active" : "Deactivated"}
                        </span>
                      </td>

                      <td className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 md:table-cell md:whitespace-nowrap md:px-4 md:py-3.5">
                        <span
                          aria-hidden="true"
                          className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 md:hidden"
                        >
                          Created
                        </span>
                        <span>{formatDateTime(account.created_at)}</span>
                      </td>

                      <td className="flex items-center justify-between gap-3 md:table-cell md:whitespace-nowrap md:px-4 md:py-3.5 md:text-right">
                        <span
                          aria-hidden="true"
                          className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 md:hidden"
                        >
                          Actions
                        </span>
                        <button
                          type="button"
                          disabled={isSelf || updateUserMutation.isPending}
                          title={isSelf ? "You can't deactivate your own account" : undefined}
                          onClick={() => handleToggleClick(account)}
                          className={cx(
                            "inline-flex h-8 items-center justify-center rounded-lg border px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55",
                            account.is_active
                              ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                              : "border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70",
                            focusRing,
                          )}
                        >
                          {account.is_active ? "Deactivate" : "Activate"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pagination
            page={currentPage}
            pageSize={PAGE_SIZE}
            total={total}
            onPageChange={(nextPage) => setOffset((nextPage - 1) * PAGE_SIZE)}
          />
        </div>
      )}

      {pendingDeactivateUser && (
        <DeactivateConfirmDialog
          user={pendingDeactivateUser}
          isPending={updateUserMutation.isPending}
          onCancel={() => setPendingDeactivateUser(null)}
          onConfirm={() => void handleConfirmDeactivate()}
        />
      )}
    </div>
  );
}
