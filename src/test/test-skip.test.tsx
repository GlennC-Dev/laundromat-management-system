import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider, createMemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

import { AuthProvider } from "@/lib/auth";
import { routes } from "@/router";
import { authMock, dbMock, fakeSession, setProfile, supabaseMock } from "./supabase-mock";

vi.mock("@/lib/supabase", async () => {
  const { supabaseMock } = await import("./supabase-mock");
  return { supabase: supabaseMock };
});

const minutes = (n: number) => new Date(Date.now() + n * 60_000).toISOString();
const machine = (id: string, label: string) => ({
  id,
  label,
  type: "wash",
  capacity_kg: 8,
  motor_kw: 0.5,
  element_kw: null,
  water_l_per_cycle: 44,
  status: "available",
  active: true,
});
const job = (id: string, machine_id: string) => ({
  id,
  machine_id,
  order_id: null,
  kind: "machine",
  level: "clean",
  status: "pending",
  started_at: minutes(-5),
  ends_at: minutes(25),
  total: 80,
  service_price: 80,
  detergent_qty: 0,
  fabcon_qty: 0,
  extra_dry_minutes: 0,
  extra_spin_count: 0,
  voided_at: null,
});

function setup(role: "staff" | "admin", testMode: boolean) {
  authMock.session = fakeSession(role === "admin" ? "boss@example.com" : "attendant@example.com");
  setProfile(role);
  supabaseMock.rpc.mockClear();
  supabaseMock.rpc.mockImplementation((async () => ({ data: [], error: null })) as never);
  dbMock.tables["machines"] = [machine("m1", "W1"), machine("m2", "W2")];
  dbMock.tables["tickets"] = [job("t1", "m1"), job("t2", "m2")];
  dbMock.tables["orders"] = [];
  dbMock.tables["machine_outages"] = [];
  dbMock.tables["settings"] = [{ test_mode: testMode }];
  const router = createMemoryRouter(routes, { initialEntries: ["/"] });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe("Test mode skip", () => {
  it("shows the button only on W1 for an admin with test mode on, and calls the function", async () => {
    const user = userEvent.setup();
    setup("admin", true);
    await user.click(await screen.findByRole("button", { name: "Test: finish W1 in 3 seconds" }));
    expect(supabaseMock.rpc).toHaveBeenCalledWith("test_skip_machine", { p_machine_id: "m1" });
    expect(screen.queryByRole("button", { name: /Test: finish W2/ })).not.toBeInTheDocument();
  });

  it("is hidden when test mode is off", async () => {
    setup("admin", false);
    await screen.findByRole("button", { name: "Open ticket on W1" });
    expect(screen.queryByRole("button", { name: /Test: finish/ })).not.toBeInTheDocument();
  });

  it("is never shown to staff", async () => {
    setup("staff", true);
    await screen.findByRole("button", { name: "Open ticket on W1" });
    expect(screen.queryByRole("button", { name: /Test: finish/ })).not.toBeInTheDocument();
  });
});
