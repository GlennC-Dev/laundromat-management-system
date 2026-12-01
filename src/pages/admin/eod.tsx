import { ChevronLeft, ChevronRight, Printer } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";

import { reasonLabel } from "@/components/ticket/outage-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatNumber, formatPeso, formatTime } from "@/lib/format";
import { HALT_LABEL, shiftDate, useEod, useEodDates } from "@/lib/reports";
import { useMachines } from "@/lib/tickets";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/lib/page-title";

const pct = (n: number) => `${Math.round(n * 100)}%`;
const dateLabel = (d: string, long = true) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-PH", {
    weekday: long ? "long" : undefined,
    day: "numeric",
    month: long ? "long" : "short",
    year: "numeric",
    timeZone: "UTC",
  });
const weekdayName = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-PH", { weekday: "long", timeZone: "UTC" });

function Stat({ label, value, sub }: { label: string; value: string; sub?: string | undefined }) {
  return (
    <Card>
      <CardHeader className="pb-1">
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold tabular-nums">{value}</p>
        {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}

function Section({
  title,
  children,
  count,
}: {
  title: string;
  children: React.ReactNode;
  count?: number;
}) {
  return (
    <section className="space-y-2 break-inside-avoid">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        {title}
        {count !== undefined && count > 0 && <Badge variant="secondary">{count}</Badge>}
      </h2>
      {children}
    </section>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="text-sm text-muted-foreground">{children}</p>
);

/** Count the till and see the difference. Typed figures are not saved. */
function CashCheck({ expected }: { expected: number }) {
  const [counted, setCounted] = useState("");
  const value = counted.trim() === "" ? null : Number(counted);
  const diff =
    value === null || Number.isNaN(value) ? null : Math.round((value - expected) * 100) / 100;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border p-3 print:hidden">
      <label htmlFor="cash-counted" className="text-sm font-medium">
        Cash counted
      </label>
      <Input
        id="cash-counted"
        inputMode="decimal"
        className="h-9 w-32"
        value={counted}
        onChange={(e) => setCounted(e.target.value)}
      />
      {diff !== null && (
        <p role="status" className={cn("text-sm font-medium", diff !== 0 && "text-destructive")}>
          {diff === 0
            ? "Balanced"
            : diff > 0
              ? `Over by ${formatPeso(diff)}`
              : `Short by ${formatPeso(-diff)}`}
        </p>
      )}
    </div>
  );
}

export function EodPage() {
  usePageTitle("End of day");
  const dates = useEodDates();
  const [params, setParams] = useSearchParams();
  const latest = dates.data?.[0];
  const date = params.get("date") ?? latest;
  const report = useEod(date);
  const machines = useMachines();
  const go = (d: string) => setParams({ date: d }, { replace: true });

  const data = report.data;
  const eod = data?.eod ?? null;
  const halts = (data?.voids ?? []).filter((v) => v.halt_reason);
  const voids = (data?.voids ?? []).filter((v) => !v.halt_reason);
  const mismatches = (data?.issues ?? []).filter((i) => i.issue === "payment_mismatch");
  const repeats = (data?.issues ?? []).filter((i) => i.issue === "repeated_reference");
  const stale = (data?.issues ?? []).filter((i) => i.issue === "stale_pending");
  const unpaidAtClose = eod?.pending_at_close_count ?? 0;
  const attention =
    voids.length + mismatches.length + repeats.length + stale.length + (unpaidAtClose > 0 ? 1 : 0);

  const byMachine = new Map((data?.machines ?? []).map((m) => [m.machine_id, m]));
  const outageBy = new Map((data?.outages ?? []).map((o) => [o.machine_id, o]));
  const fleet = [...(machines.data ?? [])]
    .filter((m) => m.active)
    .sort(
      (a, b) =>
        a.type.localeCompare(b.type) * -1 ||
        a.label.localeCompare(b.label, undefined, { numeric: true }),
    );

  const vsUsual =
    data && data.weekdayAvg && data.weekdayAvg > 0 && eod
      ? ((eod.gross_revenue ?? 0) - data.weekdayAvg) / data.weekdayAvg
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">End of day</h1>
          {date && <p className="text-muted-foreground">{dateLabel(date)}</p>}
        </div>
        <div className="flex items-center gap-2 print:hidden">
          <Button
            variant="outline"
            size="icon"
            aria-label="Previous day"
            disabled={!date}
            onClick={() => date && go(shiftDate(date, -1))}
          >
            <ChevronLeft />
          </Button>
          <Input
            type="date"
            aria-label="Business date"
            className="w-40"
            value={date ?? ""}
            onChange={(e) => e.target.value && go(e.target.value)}
          />
          <Button
            variant="outline"
            size="icon"
            aria-label="Next day"
            disabled={!date || date >= (latest ?? "")}
            onClick={() => date && go(shiftDate(date, 1))}
          >
            <ChevronRight />
          </Button>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer /> Print
          </Button>
        </div>
      </div>

      {(dates.isLoading || report.isLoading) && <Empty>Loading…</Empty>}
      {(dates.error || report.error) && (
        <p className="text-destructive">Could not load the report.</p>
      )}
      {!dates.isLoading && !date && <Empty>No sales recorded yet.</Empty>}
      {date && !report.isLoading && !report.error && !eod && (
        <Empty>No activity on {dateLabel(date, false)}.</Empty>
      )}

      {eod && data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              label="Revenue"
              value={formatPeso(eod.gross_revenue ?? 0)}
              sub={
                vsUsual === null
                  ? undefined
                  : `${vsUsual >= 0 ? "+" : "−"}${pct(Math.abs(vsUsual))} vs usual ${weekdayName(date!)}`
              }
            />
            <Stat
              label="Jobs"
              value={String(eod.machine_jobs ?? 0)}
              sub={`${eod.wash_jobs ?? 0} wash · ${eod.dry_jobs ?? 0} dry · ${eod.counter_sales ?? 0} counter`}
            />
            <Stat
              label="Fleet utilisation"
              value={pct(eod.fleet_utilization ?? 0)}
              sub={`${formatNumber(eod.machine_hours ?? 0)} machine hours`}
            />
            <Stat
              label="Operating margin"
              value={formatPeso(eod.operating_margin ?? 0)}
              sub={
                eod.operating_margin_pct == null
                  ? undefined
                  : `${pct(eod.operating_margin_pct)} of revenue`
              }
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Section title="Money collected">
              <Table>
                <TableBody>
                  {(
                    [
                      ["Cash", eod.cash],
                      ["GCash", eod.gcash],
                      ["Maya", eod.maya],
                      ["Bank transfer", eod.bank_transfer],
                      ["Card", eod.card],
                    ] as const
                  ).map(([label, v]) => (
                    <TableRow key={label}>
                      <TableCell>{label}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatPeso(v ?? 0)}
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="font-semibold">
                    <TableCell>Total</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatPeso(eod.gross_revenue ?? 0)}
                    </TableCell>
                  </TableRow>
                  {(eod.payment_variance ?? 0) !== 0 && (
                    <TableRow className="text-destructive">
                      <TableCell>Paid vs total (difference)</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatPeso(eod.payment_variance ?? 0)}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
              <CashCheck key={date} expected={eod.cash ?? 0} />
            </Section>

            <Section title="Where it went">
              <Table>
                <TableBody>
                  {(
                    [
                      ["Services", eod.service_revenue, false],
                      ["Detergent and fabcon", eod.item_revenue, false],
                      ["Utilities (estimate)", -(eod.utility_cost_est ?? 0), true],
                      ["Supplies used", -(eod.supplies_cost ?? 0), true],
                    ] as const
                  ).map(([label, v, cost]) => (
                    <TableRow key={label}>
                      <TableCell>{label}</TableCell>
                      <TableCell
                        className={cn("text-right tabular-nums", cost && "text-muted-foreground")}
                      >
                        {formatPeso(v ?? 0)}
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="font-semibold">
                    <TableCell>Operating margin</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatPeso(eod.operating_margin ?? 0)}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
              {(eod.runs_missing_rates ?? 0) > 0 && (
                <Empty>
                  {eod.runs_missing_rates} run(s) had no utility rate, so their cost is not
                  estimated.
                </Empty>
              )}
            </Section>
          </div>

          <Section title="Machines">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Machine</TableHead>
                  <TableHead className="text-right">Jobs</TableHead>
                  <TableHead className="text-right">Hours</TableHead>
                  <TableHead className="text-right">Utilisation</TableHead>
                  <TableHead>Note</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fleet.map((m) => {
                  const day = byMachine.get(m.id);
                  const out = outageBy.get(m.id);
                  return (
                    <TableRow key={m.id}>
                      <TableCell>
                        {m.label}{" "}
                        <span className="text-muted-foreground">· {m.capacity_kg} kg</span>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{day?.jobs ?? 0}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNumber(day?.machine_hours ?? 0)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {pct(day?.utilization ?? 0)}
                      </TableCell>
                      <TableCell>
                        {out ? (
                          <Badge variant="destructive">
                            Out of service{out.reason ? ` · ${reasonLabel(out.reason)}` : ""}
                          </Badge>
                        ) : !day ? (
                          <Badge variant="outline">Idle</Badge>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Section>

          <Section title="Needs a look" count={attention}>
            {attention === 0 && (
              <Empty>Nothing unusual: no voids, mismatches or unpaid jobs.</Empty>
            )}
            {unpaidAtClose > 0 && (
              <p className="text-sm">
                <strong>{unpaidAtClose}</strong> job{unpaidAtClose > 1 ? "s were" : " was"} unpaid
                or paid after closing ({formatPeso(eod.pending_at_close_value ?? 0)}).
              </p>
            )}
            {stale.length > 0 && (
              <p className="text-sm">
                <strong>{stale.length}</strong> job{stale.length > 1 ? "s" : ""} still unpaid from
                this day.
              </p>
            )}
            {mismatches.length > 0 && (
              <ul className="space-y-1 text-sm">
                {mismatches.map((i) => (
                  <li key={i.ticket_id}>Payment mismatch: {i.detail}</li>
                ))}
              </ul>
            )}
            {repeats.length > 0 && (
              <ul className="space-y-1 text-sm">
                {repeats.map((i) => (
                  <li key={i.ticket_id}>Repeated reference: {i.detail}</li>
                ))}
              </ul>
            )}
          </Section>

          <div className="grid gap-6 lg:grid-cols-2">
            <Section title="Voids" count={voids.length}>
              {voids.length === 0 ? (
                <Empty>No voids.</Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Time</TableHead>
                      <TableHead>Machine</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead>By</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {voids.map((v) => (
                      <TableRow key={v.ticket_id}>
                        <TableCell>{v.voided_at ? formatTime(v.voided_at) : ""}</TableCell>
                        <TableCell>{v.machine_label ?? "Counter"}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatPeso(v.total ?? 0)}
                        </TableCell>
                        <TableCell>{v.void_reason}</TableCell>
                        <TableCell>{v.voided_by_name}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Section>

            <Section title="Halts" count={halts.length}>
              {halts.length === 0 ? (
                <Empty>No halts.</Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Time</TableHead>
                      <TableHead>Machine</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead>By</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {halts.map((h) => (
                      <TableRow key={h.ticket_id}>
                        <TableCell>{h.voided_at ? formatTime(h.voided_at) : ""}</TableCell>
                        <TableCell>{h.machine_label}</TableCell>
                        <TableCell>
                          {h.halt_reason ? HALT_LABEL[h.halt_reason] : ""}
                          {h.void_reason?.includes(" - ") && (
                            <span className="block text-muted-foreground">
                              {h.void_reason.split(" - ").slice(1).join(" - ")}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>{h.voided_by_name}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Section>
          </div>
        </>
      )}
    </div>
  );
}
