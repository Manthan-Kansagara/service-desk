import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { AppRoutes } from "../App";
import { SlaBadge } from "../components/StatusBadges";
import { ToastProvider } from "../components/ToastProvider";
import { AuthProvider } from "../hooks/useAuth";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const USER = {
  id: "user-1",
  email: "priya@example.com",
  full_name: "Priya Sharma",
  role: "admin" as const,
  is_active: true,
  created_at: "2026-12-11T00:00:00Z",
  updated_at: "2026-12-11T00:00:00Z",
};

describe("Phase 2 UI features", () => {
  it("renders SlaBadge for overdue, upcoming, and resolved requests", () => {
    const fixedNow = new Date("2026-12-12T12:00:00Z").getTime();
    const { rerender } = render(
      <SlaBadge status="open" dueAt="2026-12-12T10:00:00Z" isOverdue={true} now={fixedNow} />,
    );
    expect(screen.getByText("Overdue")).toBeInTheDocument();

    rerender(
      <SlaBadge
        status="in_progress"
        dueAt="2026-12-12T15:00:00Z"
        isOverdue={false}
        now={fixedNow}
      />,
    );
    expect(screen.getByText("Due in 3h")).toBeInTheDocument();

    rerender(
      <SlaBadge status="resolved" dueAt="2026-12-12T10:00:00Z" isOverdue={false} now={fixedNow} />,
    );
    expect(screen.queryByText("Overdue")).not.toBeInTheDocument();
  });

  it("shows KB deflection citations on New Request and filters overdue on admin queue", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith("/api/v1/auth/refresh")) {
        return jsonResponse({ error: { code: "NO_COOKIE", message: "No cookie" } }, 401);
      }
      if (url.endsWith("/api/v1/auth/login")) {
        return jsonResponse({ access_token: "test-jwt", token_type: "bearer" });
      }
      if (url.endsWith("/api/v1/auth/me")) {
        return jsonResponse(USER);
      }
      if (url.includes("/api/v1/ai/deflect")) {
        return jsonResponse({
          deflected: true,
          answer: "Rotate VPN keys inside Settings [1].",
          citations: [
            {
              document_title: "vpn_guide.md",
              page_number: 1,
              snippet: "Open Settings and reset your VPN client.",
              score: 0.9,
            },
          ],
          rag_available: true,
        });
      }
      if (url.includes("/api/v1/dashboard/stats")) {
        return jsonResponse({
          total_requests: 2,
          by_status: { open: 1, in_progress: 0, resolved: 1, closed: 0 },
          by_priority: { low: 0, medium: 1, high: 0, urgent: 1 },
          by_category: { hardware: 0, software: 1, access: 0, network: 1, other: 0 },
          avg_resolution_hours: 1.5,
          overdue_requests: 1,
          sla_compliance_rate: 50.0,
          created_last_14_days: [],
        });
      }
      if (url.includes("/api/v1/requests")) {
        return jsonResponse({ items: [], total: 0, limit: 10, offset: 0 });
      }
      if (url.includes("/api/v1/users")) {
        return jsonResponse({ items: [USER], total: 1, limit: 100, offset: 0 });
      }
      return jsonResponse({});
    });

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={["/login"]}>
              <AppRoutes />
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </QueryClientProvider>,
    );

    await user.type(screen.getByLabelText(/email/i), "priya@example.com");
    await user.type(screen.getByLabelText(/password/i), "Password123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "My Requests" })).toBeInTheDocument(),
    );

    await user.click(screen.getByRole("link", { name: /^Dashboard$/i }));
    await waitFor(() => expect(screen.getByText("SLA compliance")).toBeInTheDocument());
    expect(screen.getByText("50.0%")).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: /^All Requests$/i }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Overdue" })).toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: "Export CSV" })).toBeInTheDocument();

    await user.click(screen.getAllByRole("link", { name: /^New Request$/i })[0]);
    await user.type(screen.getByLabelText(/description/i), "VPN token expired");
    await user.click(screen.getByRole("button", { name: /Search KB for fix/i }));

    await waitFor(() => expect(screen.getByText("Suggested Solution")).toBeInTheDocument());
    expect(screen.getByText(/vpn_guide\.md/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "File ticket anyway" }));
    expect(screen.queryByText("Suggested Solution")).not.toBeInTheDocument();
  });
});
