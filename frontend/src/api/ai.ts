import { apiRequest } from "./client";
import type { AISuggestInput, AISuggestResponse } from "./types";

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
