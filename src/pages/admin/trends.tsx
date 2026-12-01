import { useSearchParams } from "react-router";

import {
  CostStack,
  HeatGrid,
  RevenueTrend,
  TypeLine,
  UtilisationMeters,
  WeekdayChart,
} from "@/components/trends/charts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatNumber, formatPeso } from "@/lib/format";
import { useEodDates } from "@/lib/reports";
import { useMachines } from "@/lib/tickets";
import {
  RANGES,
  change,
  summarise,
  utilisationByMachine,
  utilisationByType,
  weekdayAverages,
  weeklyBuckets,
  useTrends,
} from "@/lib/trends";
import { usePageTitle } from "@/lib/page-title";

const pct = (n: number) => `${Math.round(n * 100)}%`;

function Stat({
  label,
  value,
  delta,
}: {
  label: string;
  value: string;
  delta?: number | null | undefined;
}) {
  return (
    <Card>
      <CardHeader className="pb-1">
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold tabular-nums">{value}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {delta == null
            ? "No earlier period to compare"
            : `${delta >= 0 ? "▲" : "▼"} ${Math.abs(Math.round(delta * 100))}% vs previous period`}
        </p>
      </CardContent>
    </Card>
  );
}

export function TrendsPage() {
  usePageTitle("Trends");
  const [params, setParams] = useSearchParams();
  const dates = useEodDates();
  const machines = useMachines();
  const days = RANGES.find((r) => String(r.days) === params.get("days"))?.days ?? 28;
  const end = params.get("end") ?? dates.data?.[0];
  const trends = useTrends(end, days);

  const set = (next: Record<string, string>) =>
    setParams((p) => {
      const n = new URLSearchParams(p);
      for (const [k, v] of Object.entries(next)) n.set(k, v);
      return n;
    });

  const t = trends.data;
  const now = t ? summarise(t.current) : null;
  const before = t ? summarise(t.prior) : null;
  const priorOk = before?.hasData === true;
  const ms = machines.data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Trends</h1>
          {t && (
            <p className="text-sm text-muted-foreground">
              {t.from} to {t.to}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex gap-1" role="group" aria-label="Range">
            {RANGES.map((r) => (
              <Button
                key={r.days}
                size="sm"
                variant={r.days === days ? "default" : "outline"}
                aria-pressed={r.days === days}
                onClick={() => set({ days: String(r.days) })}
              >
                {r.label}
              </Button>
            ))}
          </div>
          <label className="text-sm">
            <span className="mr-2 text-muted-foreground">Ending</span>
            <Input
              type="date"
              className="inline-block w-auto"
              value={end ?? ""}
              onChange={(e) => e.target.value && set({ end: e.target.value })}
            />
          </label>
        </div>
      </div>

      {trends.isError && <p className="text-destructive">Could not load the trends.</p>}
      {!t && !trends.isError && <p className="text-muted-foreground">Loading…</p>}
      {t && now && before && !now.hasData && (
        <p className="rounded-xl border bg-card p-4 text-muted-foreground">
          Nothing was recorded in this range. Pick a different ending date.
        </p>
      )}
      {t && now && before && now.hasData && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              label="Revenue"
              value={formatPeso(now.revenue)}
              delta={priorOk ? change(now.revenue, before.revenue) : null}
            />
            <Stat
              label="Jobs per day"
              value={formatNumber(Math.round(now.jobsPerDay * 10) / 10)}
              delta={priorOk ? change(now.jobsPerDay, before.jobsPerDay) : null}
            />
            <Stat
              label="Fleet utilisation"
              value={pct(now.utilisation)}
              delta={priorOk ? change(now.utilisation, before.utilisation) : null}
            />
            <Stat
              label="Margin"
              value={now.marginPct == null ? "—" : pct(now.marginPct)}
              delta={
                priorOk && now.marginPct != null && before.marginPct != null
                  ? change(now.marginPct, before.marginPct)
                  : null
              }
            />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <RevenueTrend days={t.current} className="lg:col-span-2" />
            <WeekdayChart rows={weekdayAverages(t.current)} />
            <HeatGrid rows={t.hours} dates={t.current.map((d) => d.date)} />
            <TypeLine
              rows={utilisationByType(
                t.machineDays,
                ms,
                t.current.map((d) => d.date),
              )}
            />
            <UtilisationMeters machines={utilisationByMachine(t.machineDays, ms, days)} />
            {weeklyBuckets(t.current).length > 0 && (
              <CostStack weeks={weeklyBuckets(t.current)} className="lg:col-span-2" />
            )}
          </div>
        </>
      )}
    </div>
  );
}
