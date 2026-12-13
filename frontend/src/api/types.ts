export type UserRole = "user" | "admin";

export interface UserResponse {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  email: string;
  full_name: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface ApiErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export type RequestCategory = "hardware" | "software" | "access" | "network" | "other";
export type RequestPriority = "low" | "medium" | "high" | "urgent";
export type RequestStatus = "open" | "in_progress" | "resolved" | "closed";
export type RequestSort =
  "created_at_desc" | "created_at_asc" | "updated_at_desc" | "priority_desc";

export interface ServiceRequest {
  id: string;
  title: string;
  description: string;
  category: RequestCategory;
  priority: RequestPriority;
  status: RequestStatus;
  created_by: string;
  assigned_to: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
  due_at?: string;
  is_overdue?: boolean;
}

export interface RequestCreateInput {
  title: string;
  description: string;
  category: RequestCategory;
  priority: RequestPriority;
}

export interface RequestUpdateInput {
  status?: RequestStatus;
  priority?: RequestPriority;
  category?: RequestCategory;
  assigned_to?: string | null;
}

export interface ListRequestsParams {
  status?: RequestStatus | "";
  priority?: RequestPriority | "";
  category?: RequestCategory | "";
  assigned_to?: string;
  unassigned?: boolean;
  overdue?: boolean;
  q?: string;
  sort?: RequestSort;
  limit?: number;
  offset?: number;
}

export interface CommentItem {
  id: string;
  request_id: string;
  author_id: string;
  author_name: string;
  author_role: UserRole;
  body: string;
  is_internal: boolean;
  created_at: string;
  updated_at: string;
}

export interface CommentCreateInput {
  body: string;
  is_internal?: boolean;
}

export type ActivityAction =
  "created" | "status_changed" | "assigned" | "commented" | "priority_changed" | "category_changed";

export interface ActivityItem {
  id: string;
  request_id: string;
  actor_id: string;
  actor_name: string;
  action: ActivityAction;
  details: Record<string, unknown>;
  created_at: string;
}

export interface ListUsersParams {
  role?: UserRole | "";
  is_active?: boolean | "";
  q?: string;
  limit?: number;
  offset?: number;
}

export interface UserUpdateInput {
  role?: UserRole;
  is_active?: boolean;
}

export interface DailyRequestCount {
  date: string;
  count: number;
}

export interface DashboardStatsResponse {
  total_requests: number;
  by_status: Record<RequestStatus, number>;
  by_priority: Record<RequestPriority, number>;
  by_category: Record<RequestCategory, number>;
  avg_resolution_hours: number | null;
  overdue_requests?: number;
  sla_compliance_rate?: number;
  created_last_14_days: DailyRequestCount[];
}

export interface AISuggestInput {
  title: string;
  description: string;
}

export interface AISuggestResponse {
  category: RequestCategory;
  priority: RequestPriority;
  summary: string;
}

export interface DeflectInput {
  title: string;
  description: string;
}

export interface DeflectionCitation {
  document_title: string;
  page_number: number | null;
  snippet: string;
  score: number;
}

export interface DeflectResponse {
  deflected: boolean;
  answer: string | null;
  citations: DeflectionCitation[];
  rag_available: boolean;
}
