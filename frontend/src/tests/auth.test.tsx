import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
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
});
