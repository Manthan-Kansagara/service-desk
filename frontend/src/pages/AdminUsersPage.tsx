import { useState } from "react";

import { ApiError } from "../api/client";
import type { UserResponse, UserRole } from "../api/types";
import { useToast } from "../components/ToastProvider";
import { useUpdateUserMutation, useUsersQuery } from "../hooks/useAdmin";
import { useAuth } from "../hooks/useAuth";
import { formatDateTime } from "../lib/requestOptions";

const PAGE_SIZE = 20;

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRole | "">("");
  const [activeFilter, setActiveFilter] = useState<"" | "true" | "false">("");
  const [offset, setOffset] = useState(0);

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

  const handleToggleActive = async (target: UserResponse) => {
    const nextActive = !target.is_active;
    try {
      await updateUserMutation.mutateAsync({
        userId: target.id,
        payload: { is_active: nextActive },
      });
      showToast("success", `${target.full_name} is now ${nextActive ? "active" : "inactive"}.`);
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Failed to update status.");
    }
  };

  const items = usersQuery.data?.items ?? [];
  const total = usersQuery.data?.total ?? 0;
  const startItem = total === 0 ? 0 : offset + 1;
  const endItem = Math.min(offset + items.length, total);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Users Management</h1>
        <p className="text-sm text-slate-600">
          Manage user roles and deactivate accounts when needed.
        </p>
      </div>

      <section
        aria-label="Filter users"
        className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3"
      >
        <div>
          <label htmlFor="users-search" className="block text-xs font-medium text-slate-600">
            Search
          </label>
          <input
            id="users-search"
            type="search"
            value={search}
            onChange={(e) => handleFilterChange(() => setSearch(e.target.value))}
            placeholder="Name or email..."
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="users-role" className="block text-xs font-medium text-slate-600">
            Role
          </label>
          <select
            id="users-role"
            value={roleFilter}
            onChange={(e) =>
              handleFilterChange(() => setRoleFilter(e.target.value as UserRole | ""))
            }
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-slate-900 focus:outline-none"
          >
            <option value="">All roles</option>
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </select>
        </div>

        <div>
          <label htmlFor="users-active" className="block text-xs font-medium text-slate-600">
            Account Status
          </label>
          <select
            id="users-active"
            value={activeFilter}
            onChange={(e) =>
              handleFilterChange(() => setActiveFilter(e.target.value as "" | "true" | "false"))
            }
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-slate-900 focus:outline-none"
          >
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </div>
      </section>

      {usersQuery.isLoading && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          Loading users...
        </div>
      )}

      {usersQuery.isError && (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-800"
        >
          <p>
            {usersQuery.error instanceof ApiError
              ? usersQuery.error.message
              : "Failed to load users."}
          </p>
          <button
            type="button"
            onClick={() => void usersQuery.refetch()}
            className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 font-medium text-rose-800"
          >
            Try again
          </button>
        </div>
      )}

      {!usersQuery.isLoading && !usersQuery.isError && items.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          No users match the current filters.
        </div>
      )}

      {!usersQuery.isLoading && !usersQuery.isError && items.length > 0 && (
        <div className="space-y-3">
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Created</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((account) => {
                  const isSelf = account.id === currentUser?.id;
                  return (
                    <tr key={account.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {account.full_name}{" "}
                          {isSelf && (
                            <span className="ml-1 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-700">
                              You
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">{account.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <label htmlFor={`role-${account.id}`} className="sr-only">
                          Role for {account.full_name}
                        </label>
                        <select
                          id={`role-${account.id}`}
                          value={account.role}
                          disabled={isSelf || updateUserMutation.isPending}
                          onChange={(e) =>
                            void handleRoleChange(account, e.target.value as UserRole)
                          }
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-60"
                        >
                          <option value="user">user</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            account.is_active
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {account.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatDateTime(account.created_at)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={isSelf || updateUserMutation.isPending}
                          onClick={() => void handleToggleActive(account)}
                          className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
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

          <div className="flex items-center justify-between text-sm text-slate-600">
            <span>
              Showing {startItem}–{endItem} of {total}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={offset === 0}
                onClick={() => setOffset((prev) => Math.max(0, prev - PAGE_SIZE))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={offset + PAGE_SIZE >= total}
                onClick={() => setOffset((prev) => prev + PAGE_SIZE)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
