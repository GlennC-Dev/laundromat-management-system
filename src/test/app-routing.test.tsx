import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { render, screen } from "@testing-library/react";
import { RouterProvider, createMemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from "@/lib/auth";
import { routes } from "@/router";
import { authMock, dbMock, fakeSession, setProfile, supabaseMock } from "./supabase-mock";

vi.mock("@/lib/supabase", async () => {
  const { supabaseMock } = await import("./supabase-mock");
  return { supabase: supabaseMock };
});

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe("App routing", () => {
  beforeEach(() => {
    authMock.session = null;
    dbMock.tables = {};
  });

  it("sends a signed-out visitor from / to the login page", async () => {
    renderAt("/");

    expect(await screen.findByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });

  it("shows staff the floor board without the admin menu", async () => {
    authMock.session = fakeSession("attendant@example.com");
    setProfile("staff");
    renderAt("/");

    expect(await screen.findByRole("heading", { name: "Floor board" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Manage" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reports" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Today" })).toBeInTheDocument();
  });

  it("shows admins the setup menu", async () => {
    authMock.session = fakeSession("boss@example.com");
    setProfile("admin");
    renderAt("/");

    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Manage" }));
    expect(await screen.findByRole("menuitem", { name: "Users" })).toHaveAttribute(
      "href",
      "/users",
    );
    expect(screen.getByRole("menuitem", { name: "Machines" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Reports" }));
    expect(await screen.findByRole("menuitem", { name: "Trends" })).toBeInTheDocument();
  });

  it("shows who is signed in and signs out from the account menu", async () => {
    authMock.session = fakeSession("boss@example.com");
    setProfile("admin");
    renderAt("/");

    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Account" }));
    await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));
    expect(supabaseMock.auth.signOut).toHaveBeenCalled();
  });

  it("tells a deactivated user they have no access", async () => {
    authMock.session = fakeSession("gone@example.com");
    setProfile("staff", false);
    renderAt("/");

    expect(await screen.findByText("This account has no access.")).toBeInTheDocument();
  });

  it("sends a signed-in user away from the login page", async () => {
    authMock.session = fakeSession("attendant@example.com");
    setProfile("staff");
    renderAt("/login");

    expect(await screen.findByRole("heading", { name: "Floor board" })).toBeInTheDocument();
  });

  it("renders the not-found page for an unknown path", () => {
    renderAt("/does-not-exist");

    expect(screen.getByText("Page not found")).toBeInTheDocument();
  });
});
