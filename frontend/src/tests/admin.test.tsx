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

const ADMIN_USER = {
  id: "admin-1",
  email: "admin@example.com",
  full_name: "Alex Admin",
  role: "admin" as const,
  is_active: true,
  created_at: "2026-12-11T00:00:00Z",
  updated_at: "2026-12-11T00:00:00Z",
};

const REGULAR_USER = {
  id: "user-1",
  email: "priya@example.com",
  full_name: "Priya Sharma",
  role: "user" as const,
  is_active: true,
  created_at: "2026-12-11T00:00:00Z",
  updated_at: "2026-12-11T00:00:00Z",
};

async function loginAs(email: string, initialPath: string) {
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
  await user.type(screen.getByLabelText(/email/i), email);
  await user.type(screen.getByLabelText(/password/i), "DemoPassword123!");
  await user.click(screen.getByRole("button", { name: /sign in/i }));
  return user;
}

describe("Frontend admin screens", () => {
  it("blocks regular users from /admin/dashboard with access denied", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith("/auth/login")) {
        return Promise.resolve(jsonResponse({ access_token: "jwt", token_type: "bearer" }));
      }
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(jsonResponse(REGULAR_USER));
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    await loginAs(REGULAR_USER.email, "/admin/dashboard");
    expect(await screen.findByRole("heading", { name: "Access denied" })).toBeInTheDocument();
  });

  it("renders admin dashboard stats and error retry state", async () => {
    let shouldFail = true;
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith("/auth/login")) {
        return Promise.resolve(jsonResponse({ access_token: "jwt", token_type: "bearer" }));
      }
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(jsonResponse(ADMIN_USER));
      }
      if (url.endsWith("/api/v1/dashboard/stats")) {
        if (shouldFail) {
          shouldFail = false;
          return Promise.resolve(
            jsonResponse(
              { error: { code: "DB_DOWN", message: "Stats unavailable", details: null } },
              503,
            ),
          );
        }
        return Promise.resolve(
          jsonResponse({
            total_requests: 5,
            by_status: { open: 2, in_progress: 1, resolved: 1, closed: 1 },
            by_priority: { low: 1, medium: 2, high: 1, urgent: 1 },
            by_category: { hardware: 2, software: 1, access: 1, network: 1, other: 0 },
            avg_resolution_hours: 3.5,
            created_last_14_days: Array.from({ length: 14 }, (_, idx) => ({
              date: `2026-12-${String(idx + 1).padStart(2, "0")}`,
              count: idx === 13 ? 2 : 0,
            })),
          }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const user = await loginAs(ADMIN_USER.email, "/admin/dashboard");
    expect(await screen.findByRole("alert")).toHaveTextContent("Stats unavailable");

    await user.click(screen.getByRole("button", { name: /retry/i }));
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByText("3.5h")).toBeInTheDocument();
    expect(screen.getByText("Total requests").closest("div")).toHaveTextContent("5");
    expect(screen.getByLabelText(/Dec 14: 2 requests \(today\)/i)).toBeInTheDocument();
  });

  it("shows empty resolution fallback and thin zero-count bars when no requests are resolved", async () => {
    let resolveStats!: (value: Response) => void;
    const statsPromise = new Promise<Response>((resolve) => {
      resolveStats = resolve;
    });

    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith("/auth/login")) {
        return Promise.resolve(jsonResponse({ access_token: "jwt", token_type: "bearer" }));
      }
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(jsonResponse(ADMIN_USER));
      }
      if (url.endsWith("/api/v1/dashboard/stats")) {
        return statsPromise;
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    await loginAs(ADMIN_USER.email, "/admin/dashboard");
    expect(await screen.findByLabelText("Loading dashboard")).toHaveAttribute("aria-busy", "true");

    resolveStats(
      jsonResponse({
        total_requests: 1,
        by_status: { open: 1, in_progress: 0, resolved: 0, closed: 0 },
        by_priority: { low: 0, medium: 1, high: 0, urgent: 0 },
        by_category: { hardware: 0, software: 1, access: 0, network: 0, other: 0 },
        avg_resolution_hours: null,
        created_last_14_days: Array.from({ length: 14 }, (_, idx) => ({
          date: `2026-12-${String(idx + 1).padStart(2, "0")}`,
          count: idx === 13 ? 1 : 0,
        })),
      }),
    );

    expect(await screen.findByText("No resolved requests yet")).toBeInTheDocument();
    const zeroDayTrigger = screen.getByLabelText(/Dec 1: 0 requests/i);
    const zeroBar = zeroDayTrigger.querySelector("span");
    expect(zeroBar).toHaveStyle({ height: "2px" });
  });

  it("blocks regular users from /admin/users without calling the users API", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith("/auth/login")) {
        return Promise.resolve(jsonResponse({ access_token: "jwt", token_type: "bearer" }));
      }
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(jsonResponse(REGULAR_USER));
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    await loginAs(REGULAR_USER.email, "/admin/users");
    expect(await screen.findByRole("heading", { name: "Access denied" })).toBeInTheDocument();
    expect(fetchSpy.mock.calls.some(([input]) => String(input).includes("/api/v1/users"))).toBe(
      false,
    );
  });

  it("lists users, disables self controls, confirms deactivation, and updates roles", async () => {
    const users = [{ ...ADMIN_USER }, { ...REGULAR_USER }];
    let patchCalls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/auth/login")) {
        return Promise.resolve(jsonResponse({ access_token: "jwt", token_type: "bearer" }));
      }
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(jsonResponse(ADMIN_USER));
      }
      if (url.includes(`/api/v1/users/${REGULAR_USER.id}`) && method === "PATCH") {
        patchCalls += 1;
        const body = JSON.parse(String(init?.body ?? "{}")) as {
          role?: "user" | "admin";
          is_active?: boolean;
        };
        users[1] = {
          ...users[1],
          role: body.role ?? users[1].role,
          is_active: body.is_active ?? users[1].is_active,
        };
        return Promise.resolve(jsonResponse(users[1]));
      }
      if (url.includes("/api/v1/users")) {
        return Promise.resolve(
          jsonResponse({ items: users, total: users.length, limit: 20, offset: 0 }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const user = await loginAs(ADMIN_USER.email, "/admin/users");
    expect(await screen.findByText("Priya Sharma")).toBeInTheDocument();

    expect(screen.getByLabelText("Role for Alex Admin")).toBeDisabled();
    expect(screen.getByLabelText("Role for Priya Sharma")).toBeEnabled();

    const deactivateButtons = screen.getAllByRole("button", { name: "Deactivate" });
    expect(deactivateButtons[0]).toBeDisabled();
    expect(deactivateButtons[1]).toBeEnabled();

    await user.selectOptions(screen.getByLabelText("Role for Priya Sharma"), "admin");
    await waitFor(() => {
      expect(screen.getByLabelText("Role for Priya Sharma")).toHaveValue("admin");
    });
    expect(patchCalls).toBe(1);

    await user.click(deactivateButtons[1]);
    expect(await screen.findByRole("dialog", { name: "Deactivate account?" })).toBeInTheDocument();
    expect(patchCalls).toBe(1);

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(patchCalls).toBe(1);

    await user.click(screen.getAllByRole("button", { name: "Deactivate" })[1]);
    await user.click(screen.getByRole("button", { name: "Deactivate account" }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Activate" })).toBeInTheDocument();
    });
    expect(patchCalls).toBe(2);
  });

  it("allows admins to triage status and assignee on RequestDetailPage", async () => {
    let requestItem: ServiceRequest = {
      id: "req-1",
      title: "VPN drops frequently",
      description: "Disconnects on Wi-Fi",
      category: "network",
      priority: "medium",
      status: "open",
      created_by: "user-1",
      assigned_to: null,
      resolved_at: null,
      created_at: "2026-12-11T00:00:00Z",
      updated_at: "2026-12-11T00:00:00Z",
    };

    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/auth/login")) {
        return Promise.resolve(jsonResponse({ access_token: "jwt", token_type: "bearer" }));
      }
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(jsonResponse(ADMIN_USER));
      }
      if (url.includes("/api/v1/users")) {
        return Promise.resolve(
          jsonResponse({ items: [ADMIN_USER], total: 1, limit: 100, offset: 0 }),
        );
      }
      if (url.includes("/comments") || url.includes("/activity")) {
        return Promise.resolve(jsonResponse({ items: [], total: 0, limit: 100, offset: 0 }));
      }
      if (url.endsWith("/api/v1/requests/req-1") && method === "PATCH") {
        const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        if (body.status === "closed" && requestItem.status === "open") {
          return Promise.resolve(
            jsonResponse(
              {
                error: {
                  code: "INVALID_STATUS_TRANSITION",
                  message: "Cannot move directly from open to closed.",
                  details: null,
                },
              },
              409,
            ),
          );
        }
        requestItem = {
          ...requestItem,
          status: (body.status as ServiceRequest["status"] | undefined) ?? requestItem.status,
          assigned_to:
            "assigned_to" in body ? (body.assigned_to as string | null) : requestItem.assigned_to,
        };
        return Promise.resolve(jsonResponse(requestItem));
      }
      if (url.endsWith("/api/v1/requests/req-1")) {
        return Promise.resolve(jsonResponse(requestItem));
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const user = await loginAs(ADMIN_USER.email, "/requests/req-1");
    expect(await screen.findByRole("heading", { name: "Details" })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Status"), "closed");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Cannot move directly from open to closed.",
    );

    await user.selectOptions(screen.getByLabelText("Status"), "in_progress");
    await waitFor(() => {
      expect(screen.getByText("In Progress", { selector: "span" })).toBeInTheDocument();
    });

    await user.selectOptions(screen.getByLabelText("Assignee"), ADMIN_USER.id);
    await waitFor(() => {
      expect(screen.getByLabelText("Assignee")).toHaveValue(ADMIN_USER.id);
    });
  });

  it("allows admins to post internal notes marked with an Internal note badge", async () => {
    const requestItem: ServiceRequest = {
      id: "req-2",
      title: "Firewall rule review",
      description: "Need port 8443 reviewed.",
      category: "network",
      priority: "high",
      status: "in_progress",
      created_by: "user-1",
      assigned_to: ADMIN_USER.id,
      resolved_at: null,
      created_at: "2026-12-11T00:00:00Z",
      updated_at: "2026-12-11T00:00:00Z",
    };
    const comments: Array<{
      id: string;
      request_id: string;
      author_id: string;
      author_name: string;
      author_role: "admin";
      body: string;
      is_internal: boolean;
      created_at: string;
      updated_at: string;
    }> = [];
    const activities: Array<{
      id: string;
      request_id: string;
      actor_id: string;
      actor_name: string;
      action: "commented";
      details: Record<string, unknown>;
      created_at: string;
    }> = [];

    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/auth/login")) {
        return Promise.resolve(jsonResponse({ access_token: "jwt", token_type: "bearer" }));
      }
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(jsonResponse(ADMIN_USER));
      }
      if (url.includes("/api/v1/users")) {
        return Promise.resolve(
          jsonResponse({ items: [ADMIN_USER], total: 1, limit: 100, offset: 0 }),
        );
      }
      if (url.endsWith("/api/v1/requests/req-2/comments") && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}")) as {
          body: string;
          is_internal?: boolean;
        };
        const created = {
          id: "c-int-1",
          request_id: "req-2",
          author_id: ADMIN_USER.id,
          author_name: ADMIN_USER.full_name,
          author_role: "admin" as const,
          body: body.body,
          is_internal: Boolean(body.is_internal),
          created_at: "2026-12-11T02:00:00Z",
          updated_at: "2026-12-11T02:00:00Z",
        };
        comments.push(created);
        activities.push({
          id: "a-int-1",
          request_id: "req-2",
          actor_id: ADMIN_USER.id,
          actor_name: ADMIN_USER.full_name,
          action: "commented",
          details: { comment_id: created.id, is_internal: created.is_internal },
          created_at: "2026-12-11T02:00:00Z",
        });
        return Promise.resolve(jsonResponse(created, 201));
      }
      if (url.includes("/comments")) {
        return Promise.resolve(
          jsonResponse({ items: comments, total: comments.length, limit: 100, offset: 0 }),
        );
      }
      if (url.includes("/activity")) {
        return Promise.resolve(
          jsonResponse({ items: activities, total: activities.length, limit: 100, offset: 0 }),
        );
      }
      if (url.endsWith("/api/v1/requests/req-2")) {
        return Promise.resolve(jsonResponse(requestItem));
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const user = await loginAs(ADMIN_USER.email, "/requests/req-2");
    expect(await screen.findByLabelText(/internal note/i)).toBeInTheDocument();

    await user.click(screen.getByLabelText(/internal note/i));
    await user.type(screen.getByLabelText(/add a comment/i), "Checking VPN whitelist silently");
    await user.click(screen.getByRole("button", { name: /add internal note/i }));

    expect(await screen.findByText("Checking VPN whitelist silently")).toBeInTheDocument();
    expect(screen.getByText("Internal note")).toBeInTheDocument();
    expect(screen.getByText(/added an internal note/i)).toBeInTheDocument();
  });

  it("supports queue filter tabs and one-click assign to me on /admin/requests", async () => {
    const requestedUrls: string[] = [];
    let requests: ServiceRequest[] = [
      {
        id: "req-unassigned",
        title: "Need Adobe license",
        description: "Install Illustrator on new Mac.",
        category: "software",
        priority: "urgent",
        status: "open",
        created_by: "user-1",
        assigned_to: null,
        resolved_at: null,
        created_at: "2026-12-11T00:00:00Z",
        updated_at: "2026-12-11T00:00:00Z",
      },
      {
        id: "req-mine",
        title: "Keyboard replacement",
        description: "Spacebar is sticking.",
        category: "hardware",
        priority: "medium",
        status: "in_progress",
        created_by: "user-1",
        assigned_to: ADMIN_USER.id,
        resolved_at: null,
        created_at: "2026-12-10T00:00:00Z",
        updated_at: "2026-12-10T00:00:00Z",
      },
    ];

    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/auth/login")) {
        return Promise.resolve(jsonResponse({ access_token: "jwt", token_type: "bearer" }));
      }
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(jsonResponse(ADMIN_USER));
      }
      if (url.includes("/api/v1/users")) {
        return Promise.resolve(
          jsonResponse({ items: [ADMIN_USER], total: 1, limit: 100, offset: 0 }),
        );
      }
      if (url.endsWith("/api/v1/requests/req-unassigned") && method === "PATCH") {
        const body = JSON.parse(String(init?.body ?? "{}")) as { assigned_to?: string | null };
        requests = requests.map((item) =>
          item.id === "req-unassigned" ? { ...item, assigned_to: body.assigned_to ?? null } : item,
        );
        return Promise.resolve(jsonResponse(requests[0]));
      }
      if (url.includes("/api/v1/requests")) {
        requestedUrls.push(url);
        const parsed = new URL(url, "http://localhost");
        let filtered = [...requests];
        if (parsed.searchParams.get("unassigned") === "true") {
          filtered = filtered.filter((item) => item.assigned_to === null);
        } else if (parsed.searchParams.get("assigned_to")) {
          const target = parsed.searchParams.get("assigned_to");
          filtered = filtered.filter((item) => item.assigned_to === target);
        }
        if (parsed.searchParams.get("priority")) {
          const target = parsed.searchParams.get("priority");
          filtered = filtered.filter((item) => item.priority === target);
        }
        return Promise.resolve(
          jsonResponse({ items: filtered, total: filtered.length, limit: 10, offset: 0 }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const user = await loginAs(ADMIN_USER.email, "/admin/requests");
    expect(await screen.findByText("Need Adobe license")).toBeInTheDocument();
    expect(screen.getByText("Keyboard replacement")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Unassigned" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Assigned to me" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Urgent" })).toBeInTheDocument();

    const assignButtons = screen.getAllByRole("button", { name: "Assign to me" });
    expect(assignButtons).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Unassigned" }));
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes("unassigned=true"))).toBe(true);
    });
    expect(screen.getByText("Need Adobe license")).toBeInTheDocument();
    expect(screen.queryByText("Keyboard replacement")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Assigned to me" }));
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes(`assigned_to=${ADMIN_USER.id}`))).toBe(true);
    });
    expect(screen.getByText("Keyboard replacement")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Urgent" }));
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes("priority=urgent"))).toBe(true);
    });
    expect(screen.getByText("Need Adobe license")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Assign to me" }));
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Assign to me" })).not.toBeInTheDocument();
    });
  });

  it("shows one-click assign to me on RequestDetailPage until assigned to current admin", async () => {
    let requestItem: ServiceRequest = {
      id: "req-detail-1",
      title: "Printer jam on floor 3",
      description: "Paper tray sensor stuck.",
      category: "hardware",
      priority: "medium",
      status: "open",
      created_by: "user-1",
      assigned_to: null,
      resolved_at: null,
      created_at: "2026-12-11T00:00:00Z",
      updated_at: "2026-12-11T00:00:00Z",
    };

    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/auth/login")) {
        return Promise.resolve(jsonResponse({ access_token: "jwt", token_type: "bearer" }));
      }
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(jsonResponse(ADMIN_USER));
      }
      if (url.includes("/api/v1/users")) {
        return Promise.resolve(
          jsonResponse({ items: [ADMIN_USER], total: 1, limit: 100, offset: 0 }),
        );
      }
      if (url.includes("/comments") || url.includes("/activity")) {
        return Promise.resolve(jsonResponse({ items: [], total: 0, limit: 100, offset: 0 }));
      }
      if (url.endsWith("/api/v1/requests/req-detail-1") && method === "PATCH") {
        const body = JSON.parse(String(init?.body ?? "{}")) as { assigned_to?: string | null };
        requestItem = { ...requestItem, assigned_to: body.assigned_to ?? null };
        return Promise.resolve(jsonResponse(requestItem));
      }
      if (url.endsWith("/api/v1/requests/req-detail-1")) {
        return Promise.resolve(jsonResponse(requestItem));
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const user = await loginAs(ADMIN_USER.email, "/requests/req-detail-1");
    const assignButton = await screen.findByRole("button", { name: "Assign to me" });
    await user.click(assignButton);

    await waitFor(() => {
      expect(screen.getByLabelText("Assignee")).toHaveValue(ADMIN_USER.id);
    });
    expect(screen.queryByRole("button", { name: "Assign to me" })).not.toBeInTheDocument();
  });
});
