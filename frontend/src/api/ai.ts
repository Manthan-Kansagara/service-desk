import { apiRequest } from "./client";
import type { AISuggestInput, AISuggestResponse, DeflectInput, DeflectResponse } from "./types";

export function suggestRequestFields(
  token: string,
  payload: AISuggestInput,
  onUnauthorized?: () => void,
): Promise<AISuggestResponse> {
  return apiRequest<AISuggestResponse>("/api/v1/ai/suggest", {
    method: "POST",
    body: payload,
    token,
    onUnauthorized,
  });
}

export function deflectRequestIssue(
  token: string,
  payload: DeflectInput,
  onUnauthorized?: () => void,
): Promise<DeflectResponse> {
  return apiRequest<DeflectResponse>("/api/v1/ai/deflect", {
    method: "POST",
    body: payload,
    token,
    onUnauthorized,
  });
}
