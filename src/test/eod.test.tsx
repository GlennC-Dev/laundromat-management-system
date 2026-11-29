import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider, createMemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from "@/lib/auth";
import { routes } from "@/router";
import { authMock, dbMock, fakeSession, setProfile, supabaseMock } from "./supabase-mock";

vi.mock("@/lib/supabase", async () => {
  const { supabaseMock } = await import("./supabase-mock");
  return { supabase: supabaseMock };
});

const day = {
  business_date: "2026-11-19", // a Thursday
  wash_jobs: 40,
  dry_jobs: 30,
  machine_jobs: 70,
  counter_sales: 5,
  machine_hours: 58.8,
  fleet_utilization: 0.42,
  kwh_est: 100,
  litres_est: 2000,
  utility_cost_est: 500,
  runs_missing_rates: 0,
  pending_at_close_count: 2,
  pending_at_close_value: 160,
  gross_revenue: 5000,
  service_revenue: 4600,
  item_revenue: 400,
  cash: 3000,
  gcash: 1500,
  maya: 500,
  bank_transfer: 0,
  card: 0,
  collected: 5000,
  payment_variance: 0,
  supplies_cost: 300,
  operating_expenses: 800,
  operating_margin: 4200,
  operating_margin_pct: 0.84,
};

function setup() {
  authMock.session = fakeSession("boss@example.com");
  setProfile("admin");
  dbMock.tables["mart_eod"] = [day, { ...day, business_date: "2026-11-12", gross_revenue: 4000 }];
  dbMock.tables["machines"] = [
    { id: "m1", label: "W1", type: "wash", capacity_kg: 8, active: true, status: "available" },
    { id: "m2", label: "D1", type: "dry", capacity_kg: 12, active: true, status: "out_of_service" },
  ];
  dbMock.tables["mart_machine_daily"] = [
    {
      machine_id: "m1",
      machine_label: "W1",
      machine_type: "wash",
      business_date: "2026-11-19",
      jobs: 12,
      machine_hours: 7.5,
      utilization: 0.6,
    },
  ];
  dbMock.tables["mart_outage_days"] = [
    {
      outage_id: "o1",
      machine_id: "m2",
      machine_label: "D1",
      reason: "broken",
      note: null,
      business_date: "2026-11-19",
    },
  ];
  dbMock.tables["dq_issues"] = [];
  dbMock.tables["eod_voids"] = [
    {
      ticket_id: "t1",
      business_date: "2026-11-19",
      kind: "machine",
      machine_label: "W1",
      total: 80,
      void_reason: "Halted: Door or lid problem",
      halt_reason: "door_problem",
      voided_at: "2026-11-19T02:10:00Z",
      voided_by_name: "Ana",
      created_by_name: "Ana",
    },
    {
      ticket_id: "t2",
      business_date: "2026-11-19",
      kind: "machine",
      machine_label: "W1",
      total: 60,
      void_reason: "Rang up twice",
      halt_reason: null,
      voided_at: "2026-11-19T04:00:00Z",
      voided_by_name: "Boss",
      created_by_name: "Ben",
    },
  ];
  const router = createMemoryRouter(routes, { initialEntries: ["/eod"] });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe("End-of-day report", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows the day's headline numbers and compares with the usual weekday", async () => {
    setup();
    expect(await screen.findByText("Thursday, November 19, 2026")).toBeInTheDocument();
    expect((await screen.findAllByText("₱5,000.00")).length).toBeGreaterThan(0);
    expect(screen.getByText("+25% vs usual Thursday")).toBeInTheDocument();
    expect(screen.getByText("40 wash · 30 dry · 5 counter")).toBeInTheDocument();
    expect(screen.getByText("42%")).toBeInTheDocument();
    expect(screen.getByText("₱3,000.00")).toBeInTheDocument(); // cash
  });

  it("checks the till against the cash collected", async () => {
    const user = userEvent.setup();
    setup();
    await user.type(await screen.findByLabelText("Cash counted"), "2950");
    expect(screen.getByRole("status")).toHaveTextContent("Short by ₱50.00");
    await user.clear(screen.getByLabelText("Cash counted"));
    await user.type(screen.getByLabelText("Cash counted"), "3000");
    expect(screen.getByRole("status")).toHaveTextContent("Balanced");
  });

  it("lists halts apart from voids, and flags what needs a look", async () => {
    setup();
    expect(await screen.findByText("Rang up twice")).toBeInTheDocument();
    const halts = screen.getByRole("heading", { name: /Halts/ }).closest("section")!;
    expect(within(halts).getByText("Door or lid problem")).toBeInTheDocument();
    const voids = screen.getByRole("heading", { name: /Voids/ }).closest("section")!;
    expect(within(voids).getByText("Rang up twice")).toBeInTheDocument();
    expect(within(voids).queryByText("Door or lid problem")).not.toBeInTheDocument();
    expect(
      screen.getByText(
        (_, el) =>
          el?.tagName === "P" &&
          /2 jobs were unpaid or paid after closing/.test(el.textContent ?? ""),
      ),
    ).toBeInTheDocument();
  });

  it("shows every machine, including idle and out-of-service ones", async () => {
    setup();
    const machines = (await screen.findByRole("heading", { name: "Machines" })).closest("section")!;
    expect(within(machines).getByText("12")).toBeInTheDocument();
    expect(within(machines).getByText(/Out of service · Broken/)).toBeInTheDocument();
  });

  it("cannot page past the latest day", async () => {
    setup();
    expect(await screen.findByRole("button", { name: "Next day" })).toBeDisabled();
    await waitFor(() => expect(screen.getByRole("button", { name: "Previous day" })).toBeEnabled());
  });
});

describe("End-of-day report, empty shop", () => {
  it("says so when there are no sales", async () => {
    authMock.session = fakeSession("boss@example.com");
    setProfile("admin");
    dbMock.tables["mart_eod"] = [];
    dbMock.tables["machines"] = [];
    supabaseMock.rpc.mockClear();
    const router = createMemoryRouter(routes, { initialEntries: ["/eod"] });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </QueryClientProvider>,
    );
    expect(await screen.findByText("No sales recorded yet.")).toBeInTheDocument();
  });
});
