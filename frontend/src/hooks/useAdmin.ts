import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getDashboardStats, listUsers, updateUser } from "../api/admin";
import type { ListUsersParams, UserUpdateInput } from "../api/types";
import { useAuth } from "./useAuth";

export function useUsersQuery(params: ListUsersParams, enabled = true) {
  const { token, logout } = useAuth();
  return useQuery({
    queryKey: ["users", params],
    queryFn: () => listUsers(token!, params, logout),
    enabled: Boolean(token) && enabled,
  });
}

export function useUpdateUserMutation() {
  const { token, logout } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, payload }: { userId: string; payload: UserUpdateInput }) =>
      updateUser(token!, userId, payload, logout),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["users"] });
    },
  });
}

export function useDashboardStatsQuery() {
  const { token, logout } = useAuth();
  return useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: () => getDashboardStats(token!, logout),
    enabled: Boolean(token),
  });
}
