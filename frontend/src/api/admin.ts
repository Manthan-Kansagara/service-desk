import { apiRequest } from "./client";
import type {
  DashboardStatsResponse,
  ListUsersParams,
  PaginatedResponse,
  UserResponse,
  UserUpdateInput,
} from "./types";

function buildUsersQuery(params: ListUsersParams): string {
  const search = new URLSearchParams();
  if (params.role) search.set("role", params.role);
  if (params.is_active !== "" && params.is_active !== undefined) {
    search.set("is_active", String(params.is_active));
  }
  if (params.q && params.q.trim()) search.set("q", params.q.trim());
  if (params.limit !== undefined) search.set("limit", String(params.limit));
  if (params.offset !== undefined) search.set("offset", String(params.offset));
  const query = search.toString();
  return query ? `?${query}` : "";
}

export function listUsers(
  token: string,
  params: ListUsersParams,
  onUnauthorized?: () => void,
): Promise<PaginatedResponse<UserResponse>> {
  return apiRequest<PaginatedResponse<UserResponse>>(`/api/v1/users${buildUsersQuery(params)}`, {
    token,
    onUnauthorized,
  });
}

export function updateUser(
  token: string,
  userId: string,
  payload: UserUpdateInput,
  onUnauthorized?: () => void,
): Promise<UserResponse> {
  return apiRequest<UserResponse>(`/api/v1/users/${userId}`, {
    method: "PATCH",
    body: payload,
    token,
    onUnauthorized,
  });
}

export function getDashboardStats(
  token: string,
  onUnauthorized?: () => void,
): Promise<DashboardStatsResponse> {
  return apiRequest<DashboardStatsResponse>("/api/v1/dashboard/stats", {
    token,
    onUnauthorized,
  });
}
