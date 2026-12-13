import { expect, test } from "@playwright/test";

const ADMIN_USER = {
  id: "admin-1",
  email: "admin@example.com",
  full_name: "Alex Admin",
  role: "admin",
  is_active: true,
  created_at: "2026-12-11T00:00:00Z",
  updated_at: "2026-12-11T00:00:00Z",
};

const OVERDUE_REQUEST = {
  id: "req-overdue-1",
  title: "Production database backup stalled",
  description: "Nightly backup job timed out at 02:00 UTC.",
  category: "network",
  priority: "urgent",
  status: "open",
  created_by: "user-1",
  assigned_to: null,
  resolved_at: null,
  created_at: "2026-12-10T00:00:00Z",
  updated_at: "2026-12-10T00:00:00Z",
  due_at: "2026-12-10T04:00:00Z",
  is_overdue: true,
};

test("admin reviews overdue badge, exports CSV, and checks KB deflection", async ({ page }) => {
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;

    if (path.endsWith("/auth/refresh")) {
      return route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ error: { code: "NO_COOKIE", message: "No cookie" } }),
      });
    }
    if (path.endsWith("/auth/login")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ access_token: "e2e-jwt-token", token_type: "bearer" }),
      });
    }
    if (path.endsWith("/auth/me")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(ADMIN_USER),
      });
    }
    if (path.endsWith("/dashboard/stats")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          total_requests: 4,
          by_status: { open: 2, in_progress: 1, resolved: 1, closed: 0 },
          by_priority: { low: 1, medium: 1, high: 1, urgent: 1 },
          by_category: { hardware: 1, software: 1, access: 1, network: 1, other: 0 },
          avg_resolution_hours: 3.5,
          overdue_requests: 1,
          sla_compliance_rate: 75.0,
          created_last_14_days: [],
        }),
      });
    }
    if (path.endsWith("/users")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ items: [ADMIN_USER], total: 1, limit: 100, offset: 0 }),
      });
    }
    if (path.endsWith("/requests/export")) {
      return route.fulfill({
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="requests-export.csv"',
        },
        body: "id,title,category,priority,status,is_overdue,due_at,created_at,resolved_at\nreq-overdue-1,Production database backup stalled,network,urgent,open,true,2026-12-10T04:00:00Z,2026-12-10T00:00:00Z,\n",
      });
    }
    if (path.endsWith("/requests")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ items: [OVERDUE_REQUEST], total: 1, limit: 10, offset: 0 }),
      });
    }
    if (path.endsWith("/ai/deflect")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          deflected: true,
          answer: "Check primary replica lag and restart pgbackrest [1].",
          citations: [
            {
              document_title: "incident_runbook.md",
              page_number: 2,
              snippet: "Run pgbackrest check on backup failures.",
              score: 0.94,
            },
          ],
          rag_available: true,
        }),
      });
    }

    return route.fulfill({ status: 404, body: "{}" });
  });

  await page.goto("/login");
  await page.getByLabel(/email/i).fill("admin@example.com");
  await page.getByLabel(/password/i).fill("AdminPassword123!");
  await page.getByRole("button", { name: /sign in/i }).click();

  await expect(page.getByRole("heading", { name: "My Requests" })).toBeVisible();
  await page.getByRole("link", { name: /^Dashboard$/i }).click();
  await expect(page.getByText("SLA compliance")).toBeVisible();
  await expect(page.getByText("75.0%")).toBeVisible();

  await page.getByRole("link", { name: /^All Requests$/i }).click();
  await expect(page.getByText("Production database backup stalled")).toBeVisible();
  await expect(page.getByText("Overdue", { exact: true }).first()).toBeVisible();

  const overdueReqPromise = page.waitForRequest(
    (req) => req.url().includes("/api/v1/requests") && req.url().includes("overdue=true"),
  );
  await page.getByRole("button", { name: "Overdue" }).click();
  await overdueReqPromise;

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("requests-export.csv");

  await page.getByRole("link", { name: /^New Request$/i }).first().click();
  await page.getByLabel(/description/i).fill("Getting ERR-5042 when opening VPN");
  await page.getByRole("button", { name: "Search KB for fix" }).click();
  await expect(page.getByText("Suggested Solution")).toBeVisible();
  await expect(page.getByText(/incident_runbook\.md/)).toBeVisible();
  await page.getByRole("button", { name: "This solved my issue" }).click();
  await expect(page).toHaveURL(/\/requests$/);
});
