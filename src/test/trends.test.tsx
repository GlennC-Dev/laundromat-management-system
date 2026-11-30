import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { RouterProvider, createMemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

import type { EodRow } from "@/lib/reports";
import {
  buildDays,
  calendar,
  change,
  heatCells,
  movingAverage,
  summarise,
  weekdayAverages,
  weeklyBuckets,
} from "@/lib/trends";
import { AuthProvider } from "@/lib/auth";
import { routes } from "@/router";
import { authMock, dbMock, fakeSession, setProfile, supabaseMock } from "./supabase-mock";

vi.mock("@/lib/supabase", async () => {
  const { supabaseMock } = await import("./supabase-mock");
  return { supabase: supabaseMock };
});

const row = (business_date: string, gross_revenue: number): EodRow =>
  ({
    business_date,
    gross_revenue,
    machine_jobs: 10,
    utility_cost_est: 100,
    supplies_cost: 50,
    operating_margin: gross_revenue - 150,
    fleet_utilization: 0.4,
  }) as EodRow;

describe("trend maths", () => {
  it("fills missing days with zeros", () => {
    const days = buildDays([row("2026-11-02", 500)], "2026-11-01", "2026-11-03");
    expect(days.map((d) => d.revenue)).toEqual([0, 500, 0]);
    expect(calendar("2026-11-01", "2026-11-03")).toHaveLength(3);
  });

  it("averages over a trailing window", () => {
    expect(movingAverage([10, 20, 30], 2)).toEqual([10, 15, 25]);
  });

  it("averages revenue by weekday", () => {
    const days = buildDays(
      [row("2026-11-02", 100), row("2026-11-09", 300)],
      "2026-11-02",
      "2026-11-09",
    );
    const mon = weekdayAverages(days)[0]!;
    expect(mon.avg).toBe(200);
    expect(mon.n).toBe(2);
  });

  it("builds whole weeks ending on the last day", () => {
    const days = buildDays([], "2026-11-01", "2026-11-15"); // 15 days -> 2 weeks, first day dropped
    const weeks = weeklyBuckets(days);
    expect(weeks).toHaveLength(2);
    expect(weeks[1]!.end).toBe("2026-11-15");
    expect(weeks[0]!.start).toBe("2026-11-02");
  });

  it("summarises and compares periods", () => {
    const s = summarise(
      buildDays([row("2026-11-01", 1000), row("2026-11-02", 1000)], "2026-11-01", "2026-11-02"),
    );
    expect(s.revenue).toBe(2000);
    expect(s.jobsPerDay).toBe(10);
    expect(s.marginPct).toBeCloseTo(0.85);
    expect(change(150, 100)).toBe(0.5);
    expect(change(150, 0)).toBeNull();
  });

  it("averages jobs per hour by how many of that weekday are in range", () => {
    // two Mondays in range, 6 jobs at 10:00 -> 3 per Monday
    const { cells, max } = heatCells([{ dow: 1, hour: 10, jobs: 6 }], ["2026-11-02", "2026-11-09"]);
    expect(cells.find((c) => c.dow === 1 && c.hour === 10)!.avg).toBe(3);
    expect(max).toBe(3);
  });
});

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", ResizeObserverStub);

describe("Trends page", () => {
  it("shows the headline figures and a table view for each chart", async () => {
    authMock.session = fakeSession("boss@example.com");
    setProfile("admin");
    dbMock.tables["mart_eod"] = [row("2026-11-19", 5000), row("2026-11-18", 3000)];
    dbMock.tables["machines"] = [
      { id: "m1", label: "W1", type: "wash", capacity_kg: 8, active: true, status: "available" },
    ];
    dbMock.tables["mart_machine_daily"] = [];
    supabaseMock.rpc.mockResolvedValueOnce({ data: [] as never[], error: null });
    const router = createMemoryRouter(routes, {
      initialEntries: ["/trends?end=2026-11-19&days=14"],
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Revenue per day")).toBeInTheDocument();
    expect(screen.getByText("Busiest hours")).toBeInTheDocument();
    expect(screen.getByText("Utilisation by machine")).toBeInTheDocument();
    expect(screen.getAllByText("Show as table").length).toBe(6);
    expect(screen.getByRole("button", { name: "2 weeks" })).toHaveAttribute("aria-pressed", "true");
  });
});
