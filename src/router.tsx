import type { RouteObject } from "react-router";

import { AppShell } from "@/components/app-shell";
import { RequireRole } from "@/components/require-role";
import { RequireAuth } from "@/components/require-auth";
import { ErrorPage } from "@/pages/error-page";
import { HomePage } from "@/pages/home";
import { PrivacyPage, TermsPage } from "@/pages/legal";
import { LoginPage } from "@/pages/login";
import { NotFoundPage } from "@/pages/not-found";
import { TicketsPage } from "@/pages/tickets";

// Route table, kept separate from main.tsx so tests can build a memory router from it.
// Role-based routing for staff and admin arrives with the app shell stage.
export const routes: RouteObject[] = [
  {
    path: "/",
    errorElement: <ErrorPage />,
    children: [
      { path: "login", element: <LoginPage /> },
      { path: "privacy", element: <PrivacyPage /> },
      { path: "terms", element: <TermsPage /> },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppShell />,
            children: [
              { index: true, element: <HomePage /> },
              { path: "tickets", element: <TicketsPage /> },
              {
                element: <RequireRole role="admin" />,
                children: [
                  {
                    path: "eod",
                    lazy: async () => ({ Component: (await import("@/pages/admin/eod")).EodPage }),
                  },
                  {
                    path: "trends",
                    lazy: async () => ({
                      Component: (await import("@/pages/admin/trends")).TrendsPage,
                    }),
                  },
                  {
                    path: "history",
                    lazy: async () => ({
                      Component: (await import("@/pages/admin/tickets")).TicketHistoryPage,
                    }),
                  },
                  {
                    path: "machines",
                    lazy: async () => ({
                      Component: (await import("@/pages/admin/machines")).MachinesPage,
                    }),
                  },
                  {
                    path: "prices",
                    lazy: async () => ({
                      Component: (await import("@/pages/admin/prices")).PricesPage,
                    }),
                  },
                  {
                    path: "inventory",
                    lazy: async () => ({
                      Component: (await import("@/pages/admin/inventory")).InventoryPage,
                    }),
                  },
                  {
                    path: "settings",
                    lazy: async () => ({
                      Component: (await import("@/pages/admin/settings")).SettingsPage,
                    }),
                  },
                  {
                    path: "users",
                    lazy: async () => ({
                      Component: (await import("@/pages/admin/users")).UsersPage,
                    }),
                  },
                ],
              },
            ],
          },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
