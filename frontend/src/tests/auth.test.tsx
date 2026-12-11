import { StrictMode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { AppRoutes } from "../App";
import { ToastProvider } from "../components/ToastProvider";
import { AuthProvider } from "../hooks/useAuth";

function renderApp(initialPath = "/login") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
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
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Frontend authentication and routing", () => {
  it("redirects unauthenticated users from protected routes to /login", () => {
    renderApp("/requests");

    expect(screen.getByRole("heading", { name: /sign in to service desk/i })).toBeInTheDocument();
  });

  it("shows validation errors when login form has invalid email or missing password", async () => {
    const user = userEvent.setup();
    renderApp("/login");

    await user.type(screen.getByLabelText(/email/i), "not-an-email");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/valid email/i);

    await user.clear(screen.getByLabelText(/email/i));
    await user.type(screen.getByLabelText(/email/i), "priya@example.com");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/enter your password/i);
  });

  it("toggles password visibility on login and register pages", async () => {
    const user = userEvent.setup();
    renderApp("/login");

    const loginPassword = screen.getByLabelText(/^password$/i);
    expect(loginPassword).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: /show password/i }));
    expect(loginPassword).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: /hide password/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await user.click(screen.getByRole("link", { name: /create an account/i }));
    const registerPassword = screen.getByLabelText(/^password$/i);
    expect(registerPassword).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: /show password/i }));
    expect(registerPassword).toHaveAttribute("type", "text");
  });

  it("displays server error message when login fails with 401 or 403", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonResponse(
          {
            error: {
              code: "INVALID_CREDENTIALS",
              message: "Invalid email or password.",
              details: null,
            },
          },
          401,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            error: {
              code: "USER_INACTIVE",
              message: "User account is deactivated.",
              details: null,
            },
          },
          403,
        ),
      );

    const user = userEvent.setup();
    renderApp("/login");

    await user.type(screen.getByLabelText(/email/i), "priya@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "WrongPassword123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");

    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("User account is deactivated.");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("logs in a regular user, hides admin links, and logs out", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ access_token: "fake-jwt", token_type: "bearer" }))
      .mockResolvedValueOnce(
        jsonResponse({
          id: "u-1",
          email: "priya@example.com",
          full_name: "Priya Sharma",
          role: "user",
          is_active: true,
          created_at: "2026-12-11T00:00:00Z",
          updated_at: "2026-12-11T00:00:00Z",
        }),
      );

    const user = userEvent.setup();
    renderApp("/login");

    await user.type(screen.getByLabelText(/email/i), "priya@example.com");
    await user.type(screen.getByLabelText(/password/i), "UserDemoPassword123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("heading", { name: "My Requests" })).toBeInTheDocument();
    expect(screen.getByText("Priya Sharma")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /priya sharma/i }));
    expect(screen.getByText("priya@example.com")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /sign out/i }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /sign in to service desk/i })).toBeInTheDocument();
    });
  });

  it("shows admin navigation links after admin login", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ access_token: "admin-jwt", token_type: "bearer" }))
      .mockResolvedValueOnce(
        jsonResponse({
          id: "a-1",
          email: "admin@example.com",
          full_name: "Alex Admin",
          role: "admin",
          is_active: true,
          created_at: "2026-12-11T00:00:00Z",
          updated_at: "2026-12-11T00:00:00Z",
        }),
      );

    const user = userEvent.setup();
    renderApp("/login");

    await user.type(screen.getByLabelText(/email/i), "admin@example.com");
    await user.type(screen.getByLabelText(/password/i), "AdminDemoPassword123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("link", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Users" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All Requests" })).toBeInTheDocument();
  });

  it("validates minimum password length on register and shows duplicate email error", async () => {
    const user = userEvent.setup();
    renderApp("/register");

    await user.type(screen.getByLabelText(/full name/i), "Priya Sharma");
    await user.type(screen.getByLabelText(/email/i), "priya@example.com");
    await user.type(screen.getByLabelText(/password/i), "short");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(screen.getByRole("alert")).toHaveTextContent(/at least 8 characters/i);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(
        {
          error: {
            code: "EMAIL_ALREADY_EXISTS",
            message: "An account with this email already exists.",
            details: null,
          },
        },
        409,
      ),
    );

    await user.clear(screen.getByLabelText(/password/i));
    await user.type(screen.getByLabelText(/password/i), "ValidPassword123");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "An account with this email already exists.",
    );
  });

  it("renders 404 page for unknown routes", () => {
    renderApp("/does-not-exist");

    expect(screen.getByRole("heading", { name: /page not found/i })).toBeInTheDocument();
  });

  it("restores an existing session via /auth/refresh on page reload and redirects if refresh fails", async () => {
    window.localStorage.setItem("service_desk_has_session", "1");
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/refresh")) {
        return Promise.resolve(
          jsonResponse({ access_token: "restored-jwt", token_type: "bearer" }),
        );
      }
      if (url.endsWith("/api/v1/auth/me")) {
        return Promise.resolve(
          jsonResponse({
            id: "u-1",
            email: "priya@example.com",
            full_name: "Priya Sharma",
            role: "user",
            is_active: true,
            created_at: "2026-12-11T00:00:00Z",
            updated_at: "2026-12-11T00:00:00Z",
          }),
        );
      }
      if (url.includes("/api/v1/requests")) {
        return Promise.resolve(jsonResponse({ items: [], total: 0, limit: 10, offset: 0 }));
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    renderApp("/requests");
    expect(await screen.findByRole("heading", { name: "My Requests" })).toBeInTheDocument();
    expect(screen.getByText("Priya Sharma")).toBeInTheDocument();
  });

  it("clears the session hint and redirects to /login when startup /auth/refresh returns 401", async () => {
    window.localStorage.setItem("service_desk_has_session", "1");
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/refresh")) {
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: "INVALID_REFRESH_TOKEN",
                message: "Refresh token is invalid or expired.",
                details: null,
              },
            },
            401,
          ),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    renderApp("/requests");
    expect(
      await screen.findByRole("heading", { name: /sign in to service desk/i }),
    ).toBeInTheDocument();
    expect(window.localStorage.getItem("service_desk_has_session")).toBeNull();
  });

  it("silently refreshes an expired access token on 401 and retries the request", async () => {
    let meCalls = 0;
    let requestCalls = 0;
    let refreshCalls = 0;
    let logoutCalled = false;

    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const authHeader = (init?.headers as Record<string, string> | undefined)?.Authorization;

      if (url.endsWith("/api/v1/auth/login")) {
        return Promise.resolve(jsonResponse({ access_token: "expired-jwt", token_type: "bearer" }));
      }
      if (url.endsWith("/api/v1/auth/me")) {
        meCalls += 1;
        return Promise.resolve(
          jsonResponse({
            id: "u-1",
            email: "priya@example.com",
            full_name: "Priya Sharma",
            role: "user",
            is_active: true,
            created_at: "2026-12-11T00:00:00Z",
            updated_at: "2026-12-11T00:00:00Z",
          }),
        );
      }
      if (url.endsWith("/api/v1/auth/refresh")) {
        refreshCalls += 1;
        return Promise.resolve(jsonResponse({ access_token: "fresh-jwt", token_type: "bearer" }));
      }
      if (url.endsWith("/api/v1/auth/logout")) {
        logoutCalled = true;
        return new Promise<Response>((resolve) => resolve(new Response(null, { status: 204 })));
      }
      if (url.includes("/api/v1/requests")) {
        requestCalls += 1;
        if (authHeader === "Bearer expired-jwt") {
          return Promise.resolve(
            jsonResponse(
              { error: { code: "INVALID_TOKEN", message: "Expired", details: null } },
              401,
            ),
          );
        }
        if (authHeader === "Bearer fresh-jwt") {
          return Promise.resolve(jsonResponse({ items: [], total: 0, limit: 10, offset: 0 }));
        }
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const user = userEvent.setup();
    renderApp("/login");

    await user.type(screen.getByLabelText(/email/i), "priya@example.com");
    await user.type(screen.getByLabelText(/password/i), "UserDemoPassword123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByText(/you haven't raised any requests/i)).toBeInTheDocument();
    expect(meCalls).toBe(1);
    expect(refreshCalls).toBe(1);
    expect(requestCalls).toBe(2);

    await user.click(screen.getByRole("button", { name: /priya sharma/i }));
    await user.click(screen.getByRole("button", { name: /sign out/i }));
    await waitFor(() => {
      expect(logoutCalled).toBe(true);
    });
    expect(window.localStorage.getItem("service_desk_has_session")).toBeNull();
  });

  it("deduplicates startup /auth/refresh across React StrictMode double mounts", async () => {
    window.localStorage.setItem("service_desk_has_session", "1");
    let refreshCalls = 0;

    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/refresh")) {
        refreshCalls += 1;
        return Promise.resolve(
          jsonResponse({ access_token: "restored-jwt", token_type: "bearer" }),
        );
      }
      if (url.endsWith("/api/v1/auth/me")) {
        return Promise.resolve(
          jsonResponse({
            id: "u-1",
            email: "priya@example.com",
            full_name: "Priya Sharma",
            role: "user",
            is_active: true,
            created_at: "2026-12-11T00:00:00Z",
            updated_at: "2026-12-11T00:00:00Z",
          }),
        );
      }
      if (url.includes("/api/v1/requests")) {
        return Promise.resolve(jsonResponse({ items: [], total: 0, limit: 10, offset: 0 }));
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <AuthProvider>
              <MemoryRouter initialEntries={["/requests"]}>
                <AppRoutes />
              </MemoryRouter>
            </AuthProvider>
          </ToastProvider>
        </QueryClientProvider>
      </StrictMode>,
    );

    expect(await screen.findByRole("heading", { name: "My Requests" })).toBeInTheDocument();
    expect(refreshCalls).toBe(1);
  });

  it("hides quick demo access when disabled and signs in when VITE_SHOW_DEMO_HELP is enabled", async () => {
    vi.stubEnv("VITE_SHOW_DEMO_HELP", "false");
    renderApp("/login");
    expect(screen.queryByRole("region", { name: /quick demo access/i })).not.toBeInTheDocument();
    cleanup();

    vi.stubEnv("VITE_SHOW_DEMO_HELP", "true");
    vi.stubEnv("VITE_DEMO_USER_EMAIL", "demo-user@example.com");
    vi.stubEnv("VITE_DEMO_USER_PASSWORD", "UserDemoPass123!");
    vi.stubEnv("VITE_DEMO_ADMIN_EMAIL", "demo-admin@example.com");
    vi.stubEnv("VITE_DEMO_ADMIN_PASSWORD", "AdminDemoPass123!");

    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/login")) {
        const body = JSON.parse(String(init?.body ?? "{}")) as { email?: string };
        return Promise.resolve(
          jsonResponse({
            access_token: body.email === "demo-admin@example.com" ? "admin-jwt" : "user-jwt",
            token_type: "bearer",
          }),
        );
      }
      if (url.endsWith("/api/v1/auth/me")) {
        const auth = (init?.headers as Record<string, string> | undefined)?.Authorization;
        const isAdminToken = auth === "Bearer admin-jwt";
        return Promise.resolve(
          jsonResponse({
            id: isAdminToken ? "a-1" : "u-1",
            email: isAdminToken ? "demo-admin@example.com" : "demo-user@example.com",
            full_name: isAdminToken ? "Alex Admin" : "Priya Sharma",
            role: isAdminToken ? "admin" : "user",
            is_active: true,
            created_at: "2026-12-11T00:00:00Z",
            updated_at: "2026-12-11T00:00:00Z",
          }),
        );
      }
      if (url.endsWith("/api/v1/auth/logout")) {
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      if (url.includes("/api/v1/requests")) {
        return Promise.resolve(jsonResponse({ items: [], total: 0, limit: 10, offset: 0 }));
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const user = userEvent.setup();
    renderApp("/login");

    expect(screen.getByRole("region", { name: /quick demo access/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /demo user/i }));
    expect(await screen.findByRole("heading", { name: "My Requests" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /priya sharma/i }));
    await user.click(screen.getByRole("button", { name: /sign out/i }));
    expect(await screen.findByRole("button", { name: /demo admin/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /demo admin/i }));
    expect(await screen.findByRole("link", { name: "Dashboard" })).toBeInTheDocument();
  });
});
