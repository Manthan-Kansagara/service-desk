import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { AppRoutes } from "../App";
import type { ServiceRequest } from "../api/types";
import { ToastProvider } from "../components/ToastProvider";
import { AuthProvider } from "../hooks/useAuth";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const SAMPLE_USER = {
  id: "user-1",
  email: "priya@example.com",
  full_name: "Priya Sharma",
  role: "user" as const,
  is_active: true,
  created_at: "2026-12-11T00:00:00Z",
  updated_at: "2026-12-11T00:00:00Z",
};

const SAMPLE_REQUEST = {
  id: "req-1",
  title: "Laptop battery drains fast",
  description: "Drops from 100% to 15% in 30 minutes.",
  category: "hardware" as const,
  priority: "high" as const,
  status: "resolved" as const,
  created_by: "user-1",
  assigned_to: "admin-1",
  resolved_at: "2026-12-11T02:00:00Z",
  created_at: "2026-12-11T00:00:00Z",
  updated_at: "2026-12-11T02:00:00Z",
};

async function loginAndNavigate(initialPath = "/login") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialPath]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );

  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/email/i), "priya@example.com");
  await user.type(screen.getByLabelText(/password/i), "UserDemoPassword123!");
  await user.click(screen.getByRole("button", { name: /sign in/i }));
  return user;
}

describe("Frontend request workflows", () => {
  it("renders request list and supports empty and error states", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith("/auth/login")) {
        return Promise.resolve(jsonResponse({ access_token: "jwt", token_type: "bearer" }));
      }
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(jsonResponse(SAMPLE_USER));
      }
      if (url.includes("/api/v1/requests")) {
        return Promise.resolve(
          jsonResponse({ items: [SAMPLE_REQUEST], total: 1, limit: 10, offset: 0 }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    await loginAndNavigate("/requests");

    expect(await screen.findByText("Laptop battery drains fast")).toBeInTheDocument();
    expect(screen.getByText("#REQ1")).toBeInTheDocument();
    expect(
      screen.getByText(
        (_, node) => node?.tagName === "P" && node.textContent === "Showing 1–1 of 1",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Queue filters" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Assign to me" })).not.toBeInTheDocument();
  });

  it("shows empty, filtered empty, and error states", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith("/auth/login")) {
        return Promise.resolve(jsonResponse({ access_token: "jwt", token_type: "bearer" }));
      }
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(jsonResponse(SAMPLE_USER));
      }
      if (url.includes("status=closed")) {
        return Promise.resolve(
          jsonResponse(
            { error: { code: "SERVER_ERROR", message: "Backend unavailable", details: null } },
            503,
          ),
        );
      }
      if (url.includes("/api/v1/requests")) {
        return Promise.resolve(jsonResponse({ items: [], total: 0, limit: 10, offset: 0 }));
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const user = await loginAndNavigate("/requests");
    expect(await screen.findByText("You haven't raised any requests")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/category/i), "network");
    expect(await screen.findByText("No requests match your filters")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(await screen.findByText("You haven't raised any requests")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/status/i), "closed");
    expect(await screen.findByRole("alert")).toHaveTextContent("Backend unavailable");
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("supports pagination next and previous controls", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith("/auth/login")) {
        return Promise.resolve(jsonResponse({ access_token: "jwt", token_type: "bearer" }));
      }
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(jsonResponse(SAMPLE_USER));
      }
      if (url.includes("/api/v1/requests") && url.includes("offset=10")) {
        return Promise.resolve(
          jsonResponse({
            items: [{ ...SAMPLE_REQUEST, id: "req-11", title: "Page 2 VPN ticket" }],
            total: 11,
            limit: 10,
            offset: 10,
          }),
        );
      }
      if (url.includes("/api/v1/requests")) {
        return Promise.resolve(
          jsonResponse({
            items: [SAMPLE_REQUEST],
            total: 11,
            limit: 10,
            offset: 0,
          }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const user = await loginAndNavigate("/requests");
    expect(await screen.findByText("Laptop battery drains fast")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /next/i }));
    expect(await screen.findByText("Page 2 VPN ticket")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /previous/i }));
    expect(await screen.findByText("Laptop battery drains fast")).toBeInTheDocument();
  });

  it("validates New Request form and creates a request", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/auth/login")) {
        return Promise.resolve(jsonResponse({ access_token: "jwt", token_type: "bearer" }));
      }
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(jsonResponse(SAMPLE_USER));
      }
      if (url.endsWith("/api/v1/requests") && method === "POST") {
        return Promise.resolve(jsonResponse(SAMPLE_REQUEST, 201));
      }
      if (url.endsWith(`/api/v1/requests/${SAMPLE_REQUEST.id}`)) {
        return Promise.resolve(jsonResponse(SAMPLE_REQUEST));
      }
      if (url.includes("/comments") || url.includes("/activity")) {
        return Promise.resolve(jsonResponse({ items: [], total: 0, limit: 100, offset: 0 }));
      }
      return Promise.resolve(jsonResponse({ items: [], total: 0, limit: 10, offset: 0 }));
    });

    const user = await loginAndNavigate("/requests/new");
    await screen.findByRole("heading", { name: "New Request" });

    await user.type(screen.getByLabelText(/title/i), "Hi");
    await user.click(screen.getByRole("button", { name: /submit request/i }));
    const alerts = screen.getAllByRole("alert");
    expect(alerts).toHaveLength(2);
    expect(alerts[0]).toHaveTextContent(/between 3 and 120 characters/i);
    expect(alerts[1]).toHaveTextContent(/between 1 and 5000 characters/i);

    await user.clear(screen.getByLabelText(/title/i));
    await user.type(screen.getByLabelText(/title/i), "Laptop battery drains fast");
    await user.type(screen.getByLabelText(/description/i), "Drains quickly.");
    await user.click(screen.getByRole("button", { name: /submit request/i }));

    expect(
      await screen.findByRole("heading", { name: "Laptop battery drains fast" }),
    ).toBeVisible();
  });

  it("displays comments, activity, posts a comment, and closes a resolved request", async () => {
    let currentRequest: ServiceRequest = { ...SAMPLE_REQUEST };
    const comments = [
      {
        id: "c-1",
        request_id: SAMPLE_REQUEST.id,
        author_id: "admin-1",
        author_name: "Alex Admin",
        author_role: "admin",
        body: "Battery replacement approved.",
        is_internal: false,
        created_at: "2026-12-11T01:00:00Z",
        updated_at: "2026-12-11T01:00:00Z",
      },
    ];
    const activities = [
      {
        id: "a-1",
        request_id: SAMPLE_REQUEST.id,
        actor_id: "user-1",
        actor_name: "Priya Sharma",
        action: "created",
        details: {},
        created_at: "2026-12-11T00:00:00Z",
      },
    ];

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/auth/login")) {
        return Promise.resolve(jsonResponse({ access_token: "jwt", token_type: "bearer" }));
      }
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(jsonResponse(SAMPLE_USER));
      }
      if (url.endsWith(`/api/v1/requests/${SAMPLE_REQUEST.id}/comments`) && method === "POST") {
        const added = {
          id: "c-2",
          request_id: SAMPLE_REQUEST.id,
          author_id: "user-1",
          author_name: "Priya Sharma",
          author_role: "user",
          body: "Thanks, picked it up!",
          is_internal: false,
          created_at: "2026-12-11T02:30:00Z",
          updated_at: "2026-12-11T02:30:00Z",
        };
        comments.push(added);
        return Promise.resolve(jsonResponse(added, 201));
      }
      if (url.includes(`/api/v1/requests/${SAMPLE_REQUEST.id}/comments`)) {
        return Promise.resolve(
          jsonResponse({ items: comments, total: comments.length, limit: 100, offset: 0 }),
        );
      }
      if (url.includes(`/api/v1/requests/${SAMPLE_REQUEST.id}/activity`)) {
        return Promise.resolve(
          jsonResponse({ items: activities, total: activities.length, limit: 100, offset: 0 }),
        );
      }
      if (url.endsWith(`/api/v1/requests/${SAMPLE_REQUEST.id}`) && method === "PATCH") {
        currentRequest = { ...currentRequest, status: "closed" };
        return Promise.resolve(jsonResponse(currentRequest));
      }
      if (url.endsWith(`/api/v1/requests/${SAMPLE_REQUEST.id}`)) {
        return Promise.resolve(jsonResponse(currentRequest));
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const user = await loginAndNavigate(`/requests/${SAMPLE_REQUEST.id}`);

    expect(await screen.findByText("Battery replacement approved.")).toBeInTheDocument();
    expect(screen.getByText(/created this request/i)).toBeInTheDocument();
    expect(screen.queryByLabelText("Status")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Assignee")).not.toBeInTheDocument();
    expect(fetchSpy.mock.calls.some(([input]) => String(input).includes("/api/v1/users"))).toBe(
      false,
    );
    expect(screen.queryByLabelText(/internal note/i)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(/add a comment/i), "Thanks, picked it up!");
    await user.click(screen.getByRole("button", { name: /post comment/i }));
    expect(await screen.findByText("Thanks, picked it up!")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /close request/i }));
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /close request/i })).not.toBeInTheDocument();
    });
    expect(screen.getByText(/this request is closed/i)).toBeInTheDocument();
  });

  it("handles detail loading, error retry, and preserves reply draft when posting fails", async () => {
    let shouldFailDetail = true;
    let resolveDetail!: (value: Response) => void;
    const initialDetailPromise = new Promise<Response>((resolve) => {
      resolveDetail = resolve;
    });

    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/auth/login")) {
        return Promise.resolve(jsonResponse({ access_token: "jwt", token_type: "bearer" }));
      }
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(jsonResponse(SAMPLE_USER));
      }
      if (url.endsWith(`/api/v1/requests/${SAMPLE_REQUEST.id}/comments`) && method === "POST") {
        return Promise.resolve(
          jsonResponse(
            { error: { code: "SERVER_ERROR", message: "Could not save reply.", details: null } },
            503,
          ),
        );
      }
      if (url.includes("/comments") || url.includes("/activity")) {
        return Promise.resolve(jsonResponse({ items: [], total: 0, limit: 100, offset: 0 }));
      }
      if (url.endsWith(`/api/v1/requests/${SAMPLE_REQUEST.id}`)) {
        if (shouldFailDetail) {
          shouldFailDetail = false;
          return initialDetailPromise;
        }
        return Promise.resolve(jsonResponse({ ...SAMPLE_REQUEST, status: "open" }));
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const user = await loginAndNavigate(`/requests/${SAMPLE_REQUEST.id}`);
    expect(await screen.findByLabelText("Loading request")).toHaveAttribute("aria-busy", "true");

    resolveDetail(
      jsonResponse(
        { error: { code: "DB_DOWN", message: "Request lookup failed.", details: null } },
        503,
      ),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Request lookup failed.");

    await user.click(screen.getByRole("button", { name: /retry/i }));
    expect(
      await screen.findByRole("heading", { name: "Laptop battery drains fast" }),
    ).toBeInTheDocument();

    const textarea = screen.getByLabelText(/add a comment/i);
    await user.type(textarea, "Draft reply kept on error");
    await user.click(screen.getByRole("button", { name: /post comment/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save reply.");
    expect(textarea).toHaveValue("Draft reply kept on error");
  });

  it("fills editable AI suggestions without submitting until user clicks Submit Request", async () => {
    let createCalls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/auth/login")) {
        return Promise.resolve(jsonResponse({ access_token: "jwt", token_type: "bearer" }));
      }
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(jsonResponse(SAMPLE_USER));
      }
      if (url.endsWith("/api/v1/ai/suggest") && method === "POST") {
        return Promise.resolve(
          jsonResponse({
            category: "network",
            priority: "urgent",
            summary: "VPN tunnel drops every 10 minutes on home Wi-Fi.",
          }),
        );
      }
      if (url.endsWith("/api/v1/requests") && method === "POST") {
        createCalls += 1;
        return Promise.resolve(jsonResponse(SAMPLE_REQUEST, 201));
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const user = await loginAndNavigate("/requests/new");
    await screen.findByRole("heading", { name: "New Request" });

    await user.type(screen.getByLabelText(/title/i), "VPN disconnects repeatedly");
    await user.type(screen.getByLabelText(/description/i), "Drops every 10 minutes.");
    await user.click(screen.getByRole("button", { name: /suggest category & summary/i }));

    expect(await screen.findByText("Suggestions ready")).toBeInTheDocument();
    expect(
      screen.getByText("VPN tunnel drops every 10 minutes on home Wi-Fi."),
    ).toBeInTheDocument();

    // Form fields remain unchanged until the user explicitly clicks Apply or Apply all.
    expect(screen.getByLabelText(/category/i)).toHaveValue("software");
    expect(screen.getByRole("radio", { name: "Medium" })).toBeChecked();
    expect(screen.getByLabelText(/description/i)).toHaveValue("Drops every 10 minutes.");
    expect(createCalls).toBe(0);

    await user.click(screen.getByRole("button", { name: /apply all suggestions/i }));
    expect(screen.getByLabelText(/category/i)).toHaveValue("network");
    expect(screen.getByRole("radio", { name: "Urgent" })).toBeChecked();
    expect(screen.getByLabelText(/description/i)).toHaveValue(
      "VPN tunnel drops every 10 minutes on home Wi-Fi.",
    );
    expect(createCalls).toBe(0);
  });

  it("shows fallback message on AI 503 and still allows manual request submission", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/auth/login")) {
        return Promise.resolve(jsonResponse({ access_token: "jwt", token_type: "bearer" }));
      }
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(jsonResponse(SAMPLE_USER));
      }
      if (url.endsWith("/api/v1/ai/suggest") && method === "POST") {
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: "AI_UNAVAILABLE",
                message: "Suggestion unavailable, please fill in manually.",
                details: null,
              },
            },
            503,
          ),
        );
      }
      if (url.endsWith("/api/v1/requests") && method === "POST") {
        return Promise.resolve(jsonResponse(SAMPLE_REQUEST, 201));
      }
      if (url.endsWith(`/api/v1/requests/${SAMPLE_REQUEST.id}`)) {
        return Promise.resolve(jsonResponse(SAMPLE_REQUEST));
      }
      if (url.includes("/comments") || url.includes("/activity")) {
        return Promise.resolve(jsonResponse({ items: [], total: 0, limit: 100, offset: 0 }));
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const user = await loginAndNavigate("/requests/new");
    await screen.findByRole("heading", { name: "New Request" });

    await user.type(screen.getByLabelText(/title/i), "Laptop battery drains fast");
    await user.type(screen.getByLabelText(/description/i), "Drains in 30 minutes.");
    await user.click(screen.getByRole("button", { name: /suggest category & summary/i }));

    expect(
      await screen.findByText("Suggestion unavailable, please fill in manually"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /submit request/i }));
    expect(
      await screen.findByRole("heading", { name: "Laptop battery drains fast" }),
    ).toBeVisible();
  });
});
