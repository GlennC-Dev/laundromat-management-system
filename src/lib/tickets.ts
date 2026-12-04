import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import type { Enums, Tables } from "@/lib/database.types";
import { priceFor, type PriceRow } from "@/lib/price-slots";
import { supabase } from "@/lib/supabase";

export type Machine = Tables<"machines">;
export type Ticket = Tables<"tickets">;
export type Order = Tables<"orders">;

export function useMachines() {
  return useQuery({
    queryKey: ["machines"],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("machines").select("*");
      if (error) throw error;
      // W2 before W10: sort the numbers as numbers, which the database's text ordering cannot.
      return [...data].sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
    },
  });
}

export type Outage = Tables<"machine_outages">;

/** Machines currently out of service, with the reason (staff can read these). */
export function useOpenOutages() {
  return useQuery({
    queryKey: ["open_outages"],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("machine_outages")
        .select("*")
        .is("ended_at", null);
      if (error) throw error;
      return data;
    },
  });
}

/** Whether test mode is on. Only an admin can read settings, so staff never see it. */
export function useTestMode(isAdmin: boolean) {
  return useQuery({
    queryKey: ["test_mode"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("settings")
        .select("test_mode")
        .eq("id", true)
        .single();
      if (error) throw error;
      return data.test_mode;
    },
  });
}

/** The machines test mode can fast-forward (the database enforces the same two). */
export const TEST_MACHINES = ["W1", "D1"];

export function usePriceList() {
  return useQuery({
    queryKey: ["price_list"],
    queryFn: async () => {
      const { data, error } = await supabase.from("price_list").select("*").order("effective_from");
      if (error) throw error;
      return data;
    },
  });
}

export function useStockLevels() {
  return useQuery({
    queryKey: ["stock_levels"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("stock_levels");
      if (error) throw error;
      return data;
    },
  });
}

/** Below this many doses the floor board warns that an item needs restocking. */
export const LOW_STOCK = 20;

let openTicketsChannelSequence = 0;

/** Today's tickets (shop timezone), voided included. Staff cannot read completed tickets directly. */
export function useTodaysTickets() {
  return useQuery({
    queryKey: ["todays_tickets"],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("todays_tickets");
      if (error) throw error;
      return data;
    },
  });
}

/**
 * Open (pending, unvoided) tickets, kept fresh by realtime plus a slow poll. Realtime alone is not
 * enough: staff lose read access to a ticket the moment it completes, so that update never reaches them.
 */
export function useOpenTickets() {
  return useQuery({
    queryKey: ["open_tickets"],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tickets")
        .select("*")
        .eq("status", "pending")
        .is("voided_at", null)
        .order("started_at");
      if (error) throw error;
      return data;
    },
  });
}

/** One floor-board subscription refreshes shared queries; a fresh topic avoids reusing a channel while it closes. */
export function useOpenTicketRealtime() {
  const qc = useQueryClient();
  useEffect(() => {
    const channel = supabase
      .channel(`open-tickets-${++openTicketsChannelSequence}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tickets" }, () => {
        void qc.invalidateQueries({ queryKey: ["open_tickets"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => {
        void qc.invalidateQueries({ queryKey: ["open_orders"] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [qc]);
}

/** Orders still open (staff can read only these). */
export function useOpenOrders() {
  return useQuery({
    queryKey: ["open_orders"],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .eq("status", "open")
        .order("opened_at");
      if (error) throw error;
      return data;
    },
  });
}

/** Today's orders (opened or closed today, plus any still open), for the Today list. */
export function useTodaysOrders() {
  return useQuery({
    queryKey: ["todays_orders"],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("todays_orders");
      if (error) throw error;
      return data;
    },
  });
}

/** Same rules as the database: Philippine mobile numbers as 09XXXXXXXXX, or null when invalid. */
export function normalizePhone(p: string): string | null {
  const c = p.replace(/[^0-9+]/g, "");
  const d = c.startsWith("+63") ? `0${c.slice(3)}` : /^63\d{10}$/.test(c) ? `0${c.slice(2)}` : c;
  return /^09\d{9}$/.test(d) ? d : null;
}

/** Customer label for lists: "Maria Santos · 0917 123 4567". */
export function formatPhone(p: string): string {
  return p.length === 11 ? `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}` : p;
}

/** Re-renders every `ms` so countdowns stay current. */
export function useNow(ms = 15_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}

export type RunState = { kind: "running"; msLeft: number } | { kind: "done"; msOver: number };

/** "Done" is derived from the scheduled end, never stored. */
export function runState(ticket: Pick<Ticket, "ends_at">, now: number): RunState {
  const diff = new Date(ticket.ends_at).getTime() - now;
  return diff > 0 ? { kind: "running", msLeft: diff } : { kind: "done", msOver: -diff };
}

export function formatDuration(ms: number): string {
  const mins = Math.floor(ms / 60_000);
  if (mins < 1) return "under 1 min";
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  return `${h} h ${mins % 60} min`;
}

export function levelsFor(type: Machine["type"]): Enums<"service_level">[] {
  return type === "wash" ? ["clean", "cleaner", "cleanest"] : ["dry", "drier", "driest"];
}

type PriceKey = Parameters<typeof priceFor>[1];

/** Price in effect today for one thing, or null if none is set. */
export function unitPrice(rows: PriceRow[], key: PriceKey, today: string): PriceRow | null {
  return priceFor(rows, key, today).current;
}

export const PAYMENT_LABEL = {
  cash: "Cash",
  gcash: "GCash",
  maya: "Maya",
  bank_transfer: "Bank transfer",
  card: "Card",
} as const;
