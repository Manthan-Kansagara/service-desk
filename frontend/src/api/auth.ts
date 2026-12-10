import { apiRequest } from "./client";
import type { LoginInput, RegisterInput, TokenResponse, UserResponse } from "./types";

export function loginRequest(payload: LoginInput): Promise<TokenResponse> {
  return apiRequest<TokenResponse>("/api/v1/auth/login", {
    method: "POST",
    body: payload,
  });
}

export function registerRequest(payload: RegisterInput): Promise<UserResponse> {
  return apiRequest<UserResponse>("/api/v1/auth/register", {
    method: "POST",
    body: payload,
  });
}

export function fetchCurrentUser(token: string): Promise<UserResponse> {
  return apiRequest<UserResponse>("/api/v1/auth/me", {
    method: "GET",
    token,
  });
}
