import { apiRequest } from "./client";
import type {
  ActivityItem,
  CommentCreateInput,
  CommentItem,
  ListRequestsParams,
  PaginatedResponse,
  RequestCreateInput,
  RequestUpdateInput,
  ServiceRequest,
} from "./types";

function buildRequestsQuery(params: ListRequestsParams): string {
  const search = new URLSearchParams();
  if (params.status) search.set("status", params.status);
  if (params.priority) search.set("priority", params.priority);
  if (params.category) search.set("category", params.category);
  if (params.unassigned) {
    search.set("unassigned", "true");
  } else if (params.assigned_to) {
    search.set("assigned_to", params.assigned_to);
  }
  if (params.overdue) search.set("overdue", "true");
  if (params.q && params.q.trim()) search.set("q", params.q.trim());
  if (params.sort) search.set("sort", params.sort);
  if (params.limit !== undefined) search.set("limit", String(params.limit));
  if (params.offset !== undefined) search.set("offset", String(params.offset));
  const query = search.toString();
  return query ? `?${query}` : "";
}

export function listRequests(
  token: string,
  params: ListRequestsParams,
  onUnauthorized?: () => void,
): Promise<PaginatedResponse<ServiceRequest>> {
  return apiRequest<PaginatedResponse<ServiceRequest>>(
    `/api/v1/requests${buildRequestsQuery(params)}`,
    { token, onUnauthorized },
  );
}

export function getRequest(
  token: string,
  requestId: string,
  onUnauthorized?: () => void,
): Promise<ServiceRequest> {
  return apiRequest<ServiceRequest>(`/api/v1/requests/${requestId}`, {
    token,
    onUnauthorized,
  });
}

export function createRequest(
  token: string,
  payload: RequestCreateInput,
  onUnauthorized?: () => void,
): Promise<ServiceRequest> {
  return apiRequest<ServiceRequest>("/api/v1/requests", {
    method: "POST",
    body: payload,
    token,
    onUnauthorized,
  });
}

export function updateRequest(
  token: string,
  requestId: string,
  payload: RequestUpdateInput,
  onUnauthorized?: () => void,
): Promise<ServiceRequest> {
  return apiRequest<ServiceRequest>(`/api/v1/requests/${requestId}`, {
    method: "PATCH",
    body: payload,
    token,
    onUnauthorized,
  });
}

export function listComments(
  token: string,
  requestId: string,
  onUnauthorized?: () => void,
): Promise<PaginatedResponse<CommentItem>> {
  return apiRequest<PaginatedResponse<CommentItem>>(
    `/api/v1/requests/${requestId}/comments?limit=100`,
    { token, onUnauthorized },
  );
}

export function addComment(
  token: string,
  requestId: string,
  payload: CommentCreateInput,
  onUnauthorized?: () => void,
): Promise<CommentItem> {
  return apiRequest<CommentItem>(`/api/v1/requests/${requestId}/comments`, {
    method: "POST",
    body: payload,
    token,
    onUnauthorized,
  });
}

export function listActivity(
  token: string,
  requestId: string,
  onUnauthorized?: () => void,
): Promise<PaginatedResponse<ActivityItem>> {
  return apiRequest<PaginatedResponse<ActivityItem>>(
    `/api/v1/requests/${requestId}/activity?limit=100`,
    { token, onUnauthorized },
  );
}

export async function exportRequestsCsv(
  token: string,
  params: ListRequestsParams,
): Promise<string> {
  const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";
  const baseUrl = rawBaseUrl.replace(/\/$/, "");
  const response = await fetch(`${baseUrl}/api/v1/requests/export${buildRequestsQuery(params)}`, {
    method: "GET",
    credentials: "include",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!response.ok) {
    throw new Error(`Export failed (${response.status})`);
  }
  return response.text();
}
