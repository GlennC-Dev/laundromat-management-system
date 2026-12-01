import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider, createMemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from "@/lib/auth";
import { routes } from "@/router";
import { authMock } from "./supabase-mock";

vi.mock("@/lib/supabase", async () => {
  const { supabaseMock } = await import("./supabase-mock");
  return { supabase: supabaseMock };
});

function open(path: string) {
  authMock.session = null;
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove("dark");
});

describe("Theme", () => {
  it("switches to dark, remembers it, and switches back", async () => {
    const user = userEvent.setup();
    open("/login");
    await user.click(await screen.findByRole("button", { name: "Switch to dark mode" }));
    expect(document.documentElement).toHaveClass("dark");
    expect(localStorage.getItem("theme")).toBe("dark");
    await user.click(screen.getByRole("button", { name: "Switch to light mode" }));
    expect(document.documentElement).not.toHaveClass("dark");
    expect(localStorage.getItem("theme")).toBe("light");
  });
});

describe("Public pages", () => {
  it("shows the privacy notice without signing in, with its own title", async () => {
    open("/privacy");
    expect(await screen.findByRole("heading", { name: "Privacy notice" })).toBeInTheDocument();
    expect(document.title).toBe("Privacy notice · Laundromat Management System");
  });

  it("shows the terms, and the login page links to both", async () => {
    open("/terms");
    expect(await screen.findByRole("heading", { name: "Terms of use" })).toBeInTheDocument();
  });

  it("links privacy and terms from sign-in and titles the page", async () => {
    open("/login");
    expect(await screen.findByRole("link", { name: "Privacy" })).toHaveAttribute(
      "href",
      "/privacy",
    );
    expect(screen.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
    expect(document.title).toBe("Sign in · Laundromat Management System");
  });

  it("titles the 404 page", async () => {
    open("/nope");
    expect(await screen.findByText("Page not found")).toBeInTheDocument();
    expect(document.title).toBe("Page not found · Laundromat Management System");
  });
});
