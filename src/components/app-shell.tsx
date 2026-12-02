import { ChevronDown, CircleUser, WashingMachine } from "lucide-react";
import { Link, NavLink, Outlet, useLocation } from "react-router";

import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth";
import { useProfile, type Profile } from "@/lib/profile";
import { cn } from "@/lib/utils";

const groups = [
  {
    label: "Reports",
    links: [
      { to: "/eod", label: "End of day" },
      { to: "/trends", label: "Trends" },
      { to: "/history", label: "Tickets" },
    ],
  },
  {
    label: "Manage",
    links: [
      { to: "/machines", label: "Machines" },
      { to: "/prices", label: "Prices" },
      { to: "/inventory", label: "Inventory" },
      { to: "/users", label: "Users" },
      { to: "/settings", label: "Settings" },
    ],
  },
];

const navClass = (active: boolean) =>
  cn(
    "inline-flex items-center gap-1 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors",
    active
      ? "bg-primary text-primary-foreground"
      : "text-muted-foreground hover:bg-muted hover:text-foreground",
  );

/** A menu of related pages. Lit up while one of its pages is open. */
function NavMenu({ label, links }: { label: string; links: { to: string; label: string }[] }) {
  const { pathname } = useLocation();
  const active = links.some((l) => pathname === l.to || pathname.startsWith(`${l.to}/`));
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={navClass(active)} aria-current={active ? "page" : undefined}>
        {label}
        <ChevronDown className="size-3.5" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-44">
        {links.map((l) => (
          <DropdownMenuItem key={l.to} asChild>
            <Link to={l.to} className={cn(pathname === l.to && "font-semibold")}>
              {l.label}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center text-sm">
      {children}
    </div>
  );
}

export function AppShell() {
  const { signOut } = useAuth();
  const profile = useProfile();

  if (profile.isLoading) {
    return <Centered>Loading…</Centered>;
  }
  if (profile.isError) {
    return (
      <Centered>
        <p>Could not load your account. Check your connection and try again.</p>
        <Button variant="outline" onClick={() => void signOut()}>
          Sign out
        </Button>
      </Centered>
    );
  }
  const me: Profile | null = profile.data ?? null;
  if (!me || !me.active) {
    return (
      <Centered>
        <p className="font-medium">This account has no access.</p>
        <p className="text-muted-foreground">Ask an admin to set up or reactivate your account.</p>
        <Button variant="outline" onClick={() => void signOut()}>
          Sign out
        </Button>
      </Centered>
    );
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="sticky top-0 z-10 border-b bg-background">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2">
          <div className="flex items-center gap-2 font-semibold">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <WashingMachine className="size-4" aria-hidden />
            </span>
            <span className="hidden sm:inline">Laundromat</span>
          </div>
          <nav aria-label="Main" className="flex flex-1 items-center gap-1">
            <NavLink to="/" end className={({ isActive }) => navClass(isActive)}>
              Floor
            </NavLink>
            <NavLink to="/tickets" className={({ isActive }) => navClass(isActive)}>
              Today
            </NavLink>
            {me.role === "admin" && groups.map((g) => <NavMenu key={g.label} {...g} />)}
          </nav>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" aria-label="Account" className="gap-2">
                  <CircleUser className="size-4" aria-hidden />
                  <span className="hidden max-w-32 truncate md:inline">{me.display_name}</span>
                  <ChevronDown className="size-3.5" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-48">
                <DropdownMenuLabel className="font-normal">
                  <span className="block font-medium">{me.display_name}</span>
                  <span className="block text-xs capitalize text-muted-foreground">{me.role}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void signOut()}>Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet context={me} />
      </main>
    </div>
  );
}
