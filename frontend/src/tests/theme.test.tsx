import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { AppRoutes } from "../App";
import { ToastProvider } from "../components/ToastProvider";
import { AuthProvider } from "../hooks/useAuth";
import { THEME_STORAGE_KEY } from "../hooks/useTheme";

function renderRoute(initialPath: string) {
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

function mockMatchMedia(prefersDark: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-color-scheme: dark)" ? prefersDark : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

describe("Night mode theme toggle", () => {
  it("follows system preference by default and toggles + persists on auth page", async () => {
    mockMatchMedia(false);
    const user = userEvent.setup();
    renderRoute("/login");

    expect(document.documentElement.classList.contains("dark")).toBe(false);
    const toggle = screen.getByRole("button", { name: /switch to night mode/i });
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    await user.click(toggle);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(screen.getByRole("button", { name: /switch to light mode/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await user.click(screen.getByRole("button", { name: /switch to light mode/i }));
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("starts in dark mode when system prefers dark and no saved override exists", () => {
    mockMatchMedia(true);
    renderRoute("/login");

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(screen.getByRole("button", { name: /switch to light mode/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("toggles night mode from the authenticated workspace header", async () => {
    mockMatchMedia(false);
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/login")) {
        return Promise.resolve(
          new Response(JSON.stringify({ access_token: "jwt", token_type: "bearer" }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      if (url.endsWith("/api/v1/auth/me")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              id: "u-1",
              email: "priya@example.com",
              full_name: "Priya Sharma",
              role: "user",
              is_active: true,
              created_at: "2026-12-11T00:00:00Z",
              updated_at: "2026-12-11T00:00:00Z",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );
      }
      if (url.includes("/api/v1/requests")) {
        return Promise.resolve(
          new Response(JSON.stringify({ items: [], total: 0, limit: 10, offset: 0 }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      return Promise.resolve(new Response("{}", { status: 404 }));
    });

    const user = userEvent.setup();
    renderRoute("/login");

    await user.type(screen.getByLabelText(/email/i), "priya@example.com");
    await user.type(screen.getByLabelText(/password/i), "UserDemoPassword123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("heading", { name: "My Requests" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /switch to night mode/i }));

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });

  it("renders night stars only in dark mode and daylight sky wisps in light mode, both aria-hidden", () => {
    mockMatchMedia(false);
    const { container } = renderRoute("/login");

    const starLayers = Array.from(container.querySelectorAll('[aria-hidden="true"]')).filter(
      (node) => node.querySelector(".ambient-star-twinkle, .ambient-star-drift") !== null,
    );
    expect(starLayers.length).toBeGreaterThan(0);
    for (const layer of starLayers) {
      expect(layer).toHaveClass("pointer-events-none", "hidden", "dark:block");
    }

    const skyLayers = Array.from(container.querySelectorAll('[aria-hidden="true"]')).filter(
      (node) => node.querySelector(".ambient-sky-float") !== null,
    );
    expect(skyLayers.length).toBeGreaterThan(0);
    for (const layer of skyLayers) {
      expect(layer).toHaveClass("pointer-events-none", "block", "dark:hidden");
    }
  });
});
