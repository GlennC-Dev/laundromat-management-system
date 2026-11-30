import { useQuery } from "@tanstack/react-query";

import { type EodRow, type MachineDay, shiftDate } from "@/lib/reports";
import { supabase } from "@/lib/supabase";
import type { Machine } from "@/lib/tickets";

export const RANGES = [
  { days: 14, label: "2 weeks" },
  { days: 28, label: "4 weeks" },
  { days: 56, label: "8 weeks" },
] as const;

export type Day = {
  date: string;
  revenue: number;
  jobs: number;
  utilities: number;
  supplies: number;
  margin: number;
  fleetUtil: number;
};

/** ISO weekday of a YYYY-MM-DD date: 1 = Monday … 7 = Sunday. */
export const isoDow = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
export const DOW_LABEL = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** Every calendar date from `from` to `to`, inclusive. */
export function calendar(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = shiftDate(d, 1)) out.push(d);
  return out;
}

/** One row per calendar day; days with no sales are zeros so gaps show as gaps. */
export function buildDays(rows: EodRow[], from: string, to: string): Day[] {
  const by = new Map(rows.map((r) => [r.business_date, r]));
  return calendar(from, to).map((date) => {
    const r = by.get(date);
    return {
      date,
      revenue: r?.gross_revenue ?? 0,
      jobs: r?.machine_jobs ?? 0,
      utilities: r?.utility_cost_est ?? 0,
      supplies: r?.supplies_cost ?? 0,
      margin: r?.operating_margin ?? 0,
      fleetUtil: r?.fleet_utilization ?? 0,
    };
  });
}

/** Trailing average over up to `window` days (fewer at the start of the range). */
export function movingAverage(values: number[], window = 7): number[] {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1);
    return slice.reduce((a, v) => a + v, 0) / slice.length;
  });
}

export function weekdayAverages(days: Day[]) {
  return DOW_LABEL.map((label, i) => {
    const same = days.filter((d) => isoDow(d.date) === i + 1);
    const avg = same.length ? same.reduce((a, d) => a + d.revenue, 0) / same.length : 0;
    return { dow: i + 1, label, avg, n: same.length };
  });
}

/** Seven-day buckets ending on the last day, so every bucket is a full week. */
export function weeklyBuckets(days: Day[]) {
  const out: {
    label: string;
    start: string;
    end: string;
    revenue: number;
    utilities: number;
    supplies: number;
    margin: number;
  }[] = [];
  for (let end = days.length; end - 7 >= 0; end -= 7) {
    const week = days.slice(end - 7, end);
    out.unshift({
      label: week[0]!.date,
      start: week[0]!.date,
      end: week[6]!.date,
      revenue: week.reduce((a, d) => a + d.revenue, 0),
      utilities: week.reduce((a, d) => a + d.utilities, 0),
      supplies: week.reduce((a, d) => a + d.supplies, 0),
      margin: week.reduce((a, d) => a + d.margin, 0),
    });
  }
  return out;
}

export function summarise(days: Day[]) {
  const revenue = days.reduce((a, d) => a + d.revenue, 0);
  const jobs = days.reduce((a, d) => a + d.jobs, 0);
  const margin = days.reduce((a, d) => a + d.margin, 0);
  const n = days.length || 1;
  return {
    hasData: revenue > 0 || jobs > 0,
    revenue,
    jobs,
    jobsPerDay: jobs / n,
    revenuePerDay: revenue / n,
    utilisation: days.reduce((a, d) => a + d.fleetUtil, 0) / n,
    marginPct: revenue > 0 ? margin / revenue : null,
  };
}

/** Change from the previous period as a fraction, or null when there is nothing to compare with. */
export const change = (now: number, before: number) =>
  before > 0 ? (now - before) / before : null;

/** Average utilisation per active machine over the range (a day with no runs counts as zero). */
export function utilisationByMachine(rows: MachineDay[], machines: Machine[], nDays: number) {
  const sum = new Map<string, number>();
  for (const r of rows)
    if (r.machine_id) sum.set(r.machine_id, (sum.get(r.machine_id) ?? 0) + (r.utilization ?? 0));
  return machines
    .filter((m) => m.active)
    .map((m) => ({
      id: m.id,
      label: m.label,
      type: m.type,
      capacity: m.capacity_kg,
      value: (sum.get(m.id) ?? 0) / Math.max(1, nDays),
    }));
}

/** Washer and dryer utilisation per day: the mean over active machines of that type. */
export function utilisationByType(rows: MachineDay[], machines: Machine[], dates: string[]) {
  const count = { wash: 0, dry: 0 };
  for (const m of machines) if (m.active) count[m.type] += 1;
  const sum = new Map<string, number>();
  for (const r of rows) {
    if (!r.business_date || !r.machine_type) continue;
    const key = `${r.business_date}|${r.machine_type}`;
    sum.set(key, (sum.get(key) ?? 0) + (r.utilization ?? 0));
  }
  return dates.map((date) => ({
    date,
    wash: count.wash ? (sum.get(`${date}|wash`) ?? 0) / count.wash : 0,
    dry: count.dry ? (sum.get(`${date}|dry`) ?? 0) / count.dry : 0,
  }));
}

/** Average jobs started per weekday and hour: total jobs divided by how many of that weekday fall in the range. */
export function heatCells(rows: { dow: number; hour: number; jobs: number }[], dates: string[]) {
  const weekdays = new Array<number>(8).fill(0);
  for (const d of dates) weekdays[isoDow(d)]! += 1;
  const hours = rows.map((r) => r.hour);
  const from = hours.length ? Math.min(...hours) : 8;
  const to = hours.length ? Math.max(...hours) : 20;
  const by = new Map(rows.map((r) => [`${r.dow}|${r.hour}`, r.jobs]));
  const cells = DOW_LABEL.flatMap((label, i) =>
    Array.from({ length: to - from + 1 }, (_, k) => {
      const hour = from + k;
      const total = Number(by.get(`${i + 1}|${hour}`) ?? 0);
      return { dow: i + 1, label, hour, avg: weekdays[i + 1] ? total / weekdays[i + 1]! : 0 };
    }),
  );
  return { cells, from, to, max: Math.max(0, ...cells.map((c) => c.avg)) };
}

/** Pages through a query so a range wider than the API's 1,000-row cap is not cut off. */
async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: Error | null }>,
) {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

/** Everything the Trends page needs for `days` ending on `end`, plus the same length before it. */
export function useTrends(end: string | undefined, days: number) {
  return useQuery({
    queryKey: ["trends", end, days],
    enabled: Boolean(end),
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const to = end!;
      const from = shiftDate(to, -(days - 1));
      const priorFrom = shiftDate(from, -days);
      const priorTo = shiftDate(from, -1);
      const [daily, machineDays, hours] = await Promise.all([
        supabase
          .from("mart_eod")
          .select("*")
          .gte("business_date", priorFrom)
          .lte("business_date", to),
        fetchAll((a, b) =>
          supabase
            .from("mart_machine_daily")
            .select("*")
            .gte("business_date", from)
            .lte("business_date", to)
            .order("business_date")
            .order("machine_id")
            .range(a, b),
        ),
        supabase.rpc("trend_hours", { p_from: from, p_to: to }),
      ]);
      if (daily.error) throw daily.error;
      if (hours.error) throw hours.error;
      const rows = daily.data ?? [];
      return {
        from,
        to,
        current: buildDays(rows, from, to),
        prior: buildDays(rows, priorFrom, priorTo),
        machineDays,
        hours: (hours.data ?? []) as { dow: number; hour: number; jobs: number }[],
      };
    },
  });
}
