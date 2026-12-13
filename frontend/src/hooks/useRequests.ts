import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { deflectRequestIssue, suggestRequestFields } from "../api/ai";
import {
  addComment,
  createRequest,
  getRequest,
  listActivity,
  listComments,
  listRequests,
  updateRequest,
} from "../api/requests";
import type {
  AISuggestInput,
  CommentCreateInput,
  DeflectInput,
  ListRequestsParams,
  RequestCreateInput,
  RequestUpdateInput,
} from "../api/types";
import { useAuth } from "./useAuth";

export function useRequestsQuery(params: ListRequestsParams) {
  const { token, logout } = useAuth();
  return useQuery({
    queryKey: ["requests", params],
    queryFn: () => listRequests(token!, params, logout),
    enabled: Boolean(token),
  });
}

export function useRequestQuery(requestId: string) {
  const { token, logout } = useAuth();
  return useQuery({
    queryKey: ["request", requestId],
    queryFn: () => getRequest(token!, requestId, logout),
    enabled: Boolean(token && requestId),
  });
}

export function useCommentsQuery(requestId: string) {
  const { token, logout } = useAuth();
  return useQuery({
    queryKey: ["request-comments", requestId],
    queryFn: () => listComments(token!, requestId, logout),
    enabled: Boolean(token && requestId),
  });
}

export function useActivityQuery(requestId: string) {
  const { token, logout } = useAuth();
  return useQuery({
    queryKey: ["request-activity", requestId],
    queryFn: () => listActivity(token!, requestId, logout),
    enabled: Boolean(token && requestId),
  });
}

export function useCreateRequestMutation() {
  const { token, logout } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: RequestCreateInput) => createRequest(token!, payload, logout),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["requests"] });
    },
  });
}

export function useUpdateRequestMutation(requestId: string) {
  const { token, logout } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: RequestUpdateInput) => updateRequest(token!, requestId, payload, logout),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["request", requestId] });
      void queryClient.invalidateQueries({ queryKey: ["request-activity", requestId] });
      void queryClient.invalidateQueries({ queryKey: ["requests"] });
    },
  });
}

export function useQuickUpdateRequestMutation() {
  const { token, logout } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ requestId, payload }: { requestId: string; payload: RequestUpdateInput }) =>
      updateRequest(token!, requestId, payload, logout),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ["requests"] });
      void queryClient.invalidateQueries({ queryKey: ["request", variables.requestId] });
      void queryClient.invalidateQueries({
        queryKey: ["request-activity", variables.requestId],
      });
    },
  });
}

export function useAddCommentMutation(requestId: string) {
  const { token, logout } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CommentCreateInput) => addComment(token!, requestId, payload, logout),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["request-comments", requestId] });
      void queryClient.invalidateQueries({ queryKey: ["request-activity", requestId] });
    },
  });
}

export function useAISuggestMutation() {
  const { token, logout } = useAuth();

  return useMutation({
    mutationFn: (payload: AISuggestInput) => suggestRequestFields(token!, payload, logout),
  });
}

export function useDeflectMutation() {
  const { token, logout } = useAuth();

  return useMutation({
    mutationFn: (payload: DeflectInput) => deflectRequestIssue(token!, payload, logout),
  });
}
