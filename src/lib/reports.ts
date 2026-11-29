import { useQuery } from "@tanstack/react-query";

import type { Database, Enums } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";

type View<K extends keyof Database["public"]["Views"]> = Database["public"]["Views"][K]["Row"];
export type EodRow = View<"mart_eod">;
export type MachineDay = View<"mart_machine_daily">;
export type VoidRow = View<"eod_voids">;
export type OutageDay = View<"mart_outage_days">;
export type Issue = View<"dq_issues">;

export const HALT_LABEL: Record<Enums<"halt_reason">, string> = {
  machine_error: "Machine error",
  door_problem: "Door or lid problem",
  wrong_cycle: "Wrong cycle",
  customer_changed_mind: "Customer changed mind",
  other: "Other",
};

/** YYYY-MM-DD shifted by whole days (calendar arithmetic, no time zones involved). */
export function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

/** Business dates that have any activity, newest first. */
export function useEodDates() {
  return useQuery({
    queryKey: ["eod_dates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mart_eod")
        .select("business_date")
        .order("business_date", { ascending: false })
        .limit(400);
      if (error) throw error;
      return data.flatMap((r) => (r.business_date ? [r.business_date] : []));
    },
  });
}

/** Everything the end-of-day report shows for one business date. */
export function useEod(date: string | undefined) {
  return useQuery({
    queryKey: ["eod", date],
    enabled: Boolean(date),
    queryFn: async () => {
      const d = date!;
      const [eod, recent, machines, voids, issues, outages] = await Promise.all([
        supabase.from("mart_eod").select("*").eq("business_date", d).maybeSingle(),
        supabase
          .from("mart_eod")
          .select("business_date, gross_revenue, machine_jobs")
          .gte("business_date", shiftDate(d, -28))
          .lt("business_date", d),
        supabase.from("mart_machine_daily").select("*").eq("business_date", d),
        supabase.from("eod_voids").select("*").eq("business_date", d).order("voided_at"),
        supabase
          .from("dq_issues")
          .select("*")
          .eq("business_date", d)
          .in("issue", ["payment_mismatch", "repeated_reference", "stale_pending", "missing_rate"]),
        supabase.from("mart_outage_days").select("*").eq("business_date", d),
      ]);
      for (const r of [eod, recent, machines, voids, issues, outages]) if (r.error) throw r.error;

      // Same weekday over the previous four weeks, for a fair "is today normal" comparison.
      const sameDay = (recent.data ?? []).filter(
        (r) => r.business_date && r.business_date !== d && weekday(r.business_date) === weekday(d),
      );
      const weekdayAvg =
        sameDay.length > 0
          ? sameDay.reduce((a, r) => a + (r.gross_revenue ?? 0), 0) / sameDay.length
          : null;

      return {
        eod: eod.data,
        weekdayAvg,
        weekdaySamples: sameDay.length,
        machines: machines.data ?? [],
        voids: voids.data ?? [],
        issues: issues.data ?? [],
        outages: outages.data ?? [],
      };
    },
  });
}
