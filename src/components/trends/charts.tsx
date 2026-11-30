import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatNumber, formatPeso } from "@/lib/format";
import { DOW_LABEL, type Day, heatCells, movingAverage } from "@/lib/trends";
import { cn } from "@/lib/utils";

// Series colours come from the validated --viz-* tokens (fixed order, never cycled).
const S1 = "var(--viz-1)";
const S2 = "var(--viz-2)";
const S3 = "var(--viz-3)";
const GRID = "var(--border)";
const TEXT = "var(--muted-foreground)";
const SURFACE = "var(--card)";
const tint = (pct: number) => `color-mix(in oklab, ${S1} ${pct}%, ${SURFACE})`;

const shortDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-PH", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
const longDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-PH", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
const compactPeso = (n: number) =>
  n >= 1000 ? `₱${formatNumber(n / 1000)}K` : `₱${formatNumber(n)}`;
const pct = (n: number) => `${Math.round(n * 100)}%`;
const hourLabel = (h: number) => `${h % 12 || 12}${h < 12 ? "a" : "p"}`;

const axis = {
  tick: { fill: TEXT, fontSize: 12 },
  tickLine: false as const,
  axisLine: { stroke: GRID },
};

type TipItem = {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string | number;
};

/** One readout for every series at the hovered position: value first, name second, a short line key. */
function Tip({
  active,
  payload,
  label,
  title,
  format,
}: {
  active?: boolean;
  payload?: TipItem[];
  label?: string | number;
  title: (label: string) => string;
  format: (value: number, name: string) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-sm shadow-md">
      <p className="mb-1 text-muted-foreground">{title(String(label))}</p>
      {payload.map((p) => (
        <p key={String(p.dataKey)} className="flex items-center gap-2">
          <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: p.color }} />
          <span className="font-semibold tabular-nums">
            {format(Number(p.value), String(p.name))}
          </span>
          <span className="text-muted-foreground">{p.name}</span>
        </p>
      ))}
    </div>
  );
}

export type TableData = { head: string[]; rows: (string | number)[][] };

/** A chart's card: title, what it shows, the chart, and the same numbers as a table. */
export function ChartCard({
  title,
  note,
  table,
  children,
  className,
}: {
  title: string;
  note?: string;
  table: TableData;
  children: React.ReactNode;
  className?: string | undefined;
}) {
  return (
    <section className={cn("rounded-xl border bg-card p-4", className)}>
      <h2 className="font-semibold">{title}</h2>
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
      <div className="mt-3">{children}</div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted-foreground print:hidden">
          Show as table
        </summary>
        <div className="mt-2 max-h-64 overflow-auto">
          <table className="w-full text-left">
            <thead>
              <tr>
                {table.head.map((h) => (
                  <th key={h} className="px-2 py-1 font-medium text-muted-foreground">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i} className="border-t">
                  {r.map((c, j) => (
                    <td key={j} className="px-2 py-1 tabular-nums">
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function Legend({ items }: { items: { name: string; color: string; kind: "bar" | "line" }[] }) {
  return (
    <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {items.map((i) => (
        <li key={i.name} className="flex items-center gap-2">
          <span
            aria-hidden
            className={i.kind === "bar" ? "h-3 w-3 rounded-[3px]" : "h-0.5 w-4 rounded-full"}
            style={{ background: i.color }}
          />
          {i.name}
        </li>
      ))}
    </ul>
  );
}

const frame = (h: number) => ({ height: h, minWidth: 0 });

/** Daily revenue as columns, with the trailing 7-day average over the top. One axis. */
export function RevenueTrend({ days, className }: { days: Day[]; className?: string }) {
  const avg = movingAverage(days.map((d) => d.revenue));
  const data = days.map((d, i) => ({ date: d.date, revenue: d.revenue, avg: Math.round(avg[i]!) }));
  return (
    <ChartCard
      className={className}
      title="Revenue per day"
      note="Columns are each day; the line is the 7-day average."
      table={{
        head: ["Date", "Revenue", "7-day average"],
        rows: data.map((d) => [d.date, formatPeso(d.revenue), formatPeso(d.avg)]),
      }}
    >
      <Legend
        items={[
          { name: "Revenue", color: S1, kind: "bar" },
          { name: "7-day average", color: S2, kind: "line" },
        ]}
      />
      <div style={frame(240)}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
            barCategoryGap="18%"
          >
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="date" {...axis} tickFormatter={shortDate} minTickGap={28} />
            <YAxis {...axis} axisLine={false} width={48} tickFormatter={compactPeso} />
            <Tooltip
              cursor={{ stroke: GRID }}
              content={<Tip title={longDate} format={(v) => formatPeso(v)} />}
            />
            <Bar
              dataKey="revenue"
              name="Revenue"
              fill={S1}
              maxBarSize={24}
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            />
            <Line
              dataKey="avg"
              name="7-day average"
              stroke={S2}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 5, stroke: SURFACE, strokeWidth: 2, fill: S2 }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

/** Average revenue by weekday. The busiest one is the point, so it alone wears the accent. */
export function WeekdayChart({ rows }: { rows: { label: string; avg: number; n: number }[] }) {
  const peak = Math.max(0, ...rows.map((r) => r.avg));
  return (
    <ChartCard
      title="Revenue by weekday"
      note="Average for each weekday over the range. The busiest is highlighted."
      table={{
        head: ["Weekday", "Average revenue", "Days"],
        rows: rows.map((r) => [r.label, formatPeso(r.avg), r.n]),
      }}
    >
      <div style={frame(220)}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={rows}
            margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
            barCategoryGap="30%"
          >
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="label" {...axis} />
            <YAxis {...axis} axisLine={false} width={48} tickFormatter={compactPeso} />
            <Tooltip
              cursor={{ fill: tint(12) }}
              content={<Tip title={(l) => l} format={(v) => formatPeso(v)} />}
            />
            <Bar
              dataKey="avg"
              name="Average revenue"
              maxBarSize={24}
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            >
              {rows.map((r) => (
                <Cell key={r.label} fill={r.avg === peak && peak > 0 ? S1 : tint(35)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

/** Each week's revenue split into what the shop kept and what it spent. */
export function CostStack({
  weeks,
  className,
}: {
  className?: string | undefined;
  weeks: { start: string; end: string; margin: number; utilities: number; supplies: number }[];
}) {
  const data = weeks.map((w) => ({ ...w, margin: Math.max(0, w.margin) }));
  return (
    <ChartCard
      className={className}
      title="Where each week's revenue went"
      note="Kept as margin, or spent on utilities (estimated) and supplies."
      table={{
        head: ["Week", "Margin", "Utilities", "Supplies"],
        rows: weeks.map((w) => [
          `${shortDate(w.start)} – ${shortDate(w.end)}`,
          formatPeso(w.margin),
          formatPeso(w.utilities),
          formatPeso(w.supplies),
        ]),
      }}
    >
      <Legend
        items={[
          { name: "Margin", color: S1, kind: "bar" },
          { name: "Utilities", color: S2, kind: "bar" },
          { name: "Supplies", color: S3, kind: "bar" },
        ]}
      />
      <div style={frame(220)}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
            barCategoryGap="30%"
          >
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="start" {...axis} tickFormatter={shortDate} />
            <YAxis {...axis} axisLine={false} width={48} tickFormatter={compactPeso} />
            <Tooltip
              cursor={{ fill: tint(12) }}
              content={
                <Tip title={(l) => `Week of ${shortDate(l)}`} format={(v) => formatPeso(v)} />
              }
            />
            <Bar
              dataKey="margin"
              name="Margin"
              stackId="w"
              fill={S1}
              stroke={SURFACE}
              strokeWidth={2}
              maxBarSize={24}
              isAnimationActive={false}
            />
            <Bar
              dataKey="utilities"
              name="Utilities"
              stackId="w"
              fill={S2}
              stroke={SURFACE}
              strokeWidth={2}
              maxBarSize={24}
              isAnimationActive={false}
            />
            <Bar
              dataKey="supplies"
              name="Supplies"
              stackId="w"
              fill={S3}
              stroke={SURFACE}
              strokeWidth={2}
              maxBarSize={24}
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

/** Washers against dryers, day by day, on one percentage axis. The dryers hitting the ceiling is the signal. */
export function TypeLine({ rows }: { rows: { date: string; wash: number; dry: number }[] }) {
  const last = rows.length - 1;
  const endLabel =
    (name: string, color: string) =>
    ({ x, y, index }: { x?: number; y?: number; index?: number }) =>
      index === last && x !== undefined && y !== undefined ? (
        <text x={x + 8} y={y} dy={4} fontSize={12} fill={TEXT}>
          <tspan fill={color}>●</tspan> {name}
        </text>
      ) : (
        <g />
      );
  return (
    <ChartCard
      title="Washer and dryer utilisation"
      note="Share of opening hours the machines were running."
      table={{
        head: ["Date", "Washers", "Dryers"],
        rows: rows.map((r) => [r.date, pct(r.wash), pct(r.dry)]),
      }}
    >
      <Legend
        items={[
          { name: "Washers", color: S1, kind: "line" },
          { name: "Dryers", color: S2, kind: "line" },
        ]}
      />
      <div style={frame(220)}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 8, right: 64, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="date" {...axis} tickFormatter={shortDate} minTickGap={28} />
            <YAxis {...axis} axisLine={false} width={40} domain={[0, 1]} tickFormatter={pct} />
            <Tooltip
              cursor={{ stroke: GRID }}
              content={<Tip title={longDate} format={(v) => pct(v)} />}
            />
            <Line
              dataKey="wash"
              name="Washers"
              stroke={S1}
              strokeWidth={2}
              dot={false}
              label={endLabel("Washers", S1)}
              activeDot={{ r: 5, stroke: SURFACE, strokeWidth: 2, fill: S1 }}
              isAnimationActive={false}
            />
            <Line
              dataKey="dry"
              name="Dryers"
              stroke={S2}
              strokeWidth={2}
              dot={false}
              label={endLabel("Dryers", S2)}
              activeDot={{ r: 5, stroke: SURFACE, strokeWidth: 2, fill: S2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

/** Jobs started per hour, weekday by hour. Darker is busier; read the cell under the pointer below. */
export function HeatGrid({
  rows,
  dates,
}: {
  rows: { dow: number; hour: number; jobs: number }[];
  dates: string[];
}) {
  const { cells, from, to, max } = heatCells(rows, dates);
  const [active, setActive] = useState<(typeof cells)[number] | null>(null);
  const hours = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const say = (c: (typeof cells)[number]) =>
    `${c.label} ${hourLabel(c.hour)}: ${formatNumber(Math.round(c.avg * 10) / 10)} jobs started per ${c.label}`;
  return (
    <ChartCard
      title="Busiest hours"
      note="Average jobs started per hour. Darker means busier."
      table={{
        head: ["Weekday", ...hours.map(hourLabel)],
        rows: DOW_LABEL.map((label, i) => [
          label,
          ...hours.map((h) =>
            formatNumber(
              Math.round((cells.find((c) => c.dow === i + 1 && c.hour === h)?.avg ?? 0) * 10) / 10,
            ),
          ),
        ]),
      }}
    >
      <div className="overflow-x-auto">
        <div
          className="grid min-w-[480px] gap-[2px]"
          style={{ gridTemplateColumns: `2.5rem repeat(${hours.length}, minmax(0, 1fr))` }}
          onPointerLeave={() => setActive(null)}
        >
          <span />
          {hours.map((h, i) => (
            <span key={h} className="text-center text-xs text-muted-foreground">
              {i % 2 === 0 ? hourLabel(h) : ""}
            </span>
          ))}
          {DOW_LABEL.map((label, i) => (
            <div key={label} className="contents">
              <span className="pr-2 text-right text-xs leading-7 text-muted-foreground">
                {label}
              </span>
              {hours.map((h) => {
                const c = cells.find((x) => x.dow === i + 1 && x.hour === h)!;
                return (
                  <button
                    key={h}
                    type="button"
                    aria-label={say(c)}
                    className={cn(
                      "h-7 rounded-[4px] outline-offset-1 hover:outline hover:outline-2 hover:outline-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground",
                    )}
                    style={{ background: tint(max > 0 ? 6 + (94 * c.avg) / max : 6) }}
                    onPointerEnter={() => setActive(c)}
                    onFocus={() => setActive(c)}
                    onBlur={() => setActive(null)}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <p role="status" className="min-h-5 text-muted-foreground">
          {active ? (
            <>
              <strong className="font-semibold tabular-nums text-foreground">
                {formatNumber(Math.round(active.avg * 10) / 10)}
              </strong>{" "}
              jobs · {active.label} {hourLabel(active.hour)}
            </>
          ) : (
            "Hover or focus a cell for its figure."
          )}
        </p>
        <div className="flex items-center gap-2 text-xs text-muted-foreground" aria-hidden>
          Fewer
          <span
            className="h-2 w-24 rounded-full"
            style={{ background: `linear-gradient(to right, ${tint(6)}, ${tint(100)})` }}
          />
          More
        </div>
      </div>
    </ChartCard>
  );
}

/** One meter per machine: its average share of opening hours spent running, grouped by type. */
export function UtilisationMeters({
  machines,
}: {
  machines: { id: string; label: string; type: "wash" | "dry"; capacity: number; value: number }[];
}) {
  const groups = [
    { title: "Washers", rows: machines.filter((m) => m.type === "wash") },
    { title: "Dryers", rows: machines.filter((m) => m.type === "dry") },
  ];
  return (
    <ChartCard
      title="Utilisation by machine"
      note="Average share of opening hours running, over the range."
      table={{
        head: ["Machine", "Type", "Utilisation"],
        rows: machines.map((m) => [
          `${m.label} (${m.capacity} kg)`,
          m.type === "wash" ? "Washer" : "Dryer",
          pct(m.value),
        ]),
      }}
    >
      <div className="space-y-4">
        {groups.map(
          (g) =>
            g.rows.length > 0 && (
              <div key={g.title}>
                <h3 className="mb-1 text-sm font-medium text-muted-foreground">{g.title}</h3>
                <ul className="space-y-1.5">
                  {[...g.rows]
                    .sort(
                      (a, b) =>
                        b.value - a.value ||
                        a.label.localeCompare(b.label, undefined, { numeric: true }),
                    )
                    .map((m) => (
                      <li
                        key={m.id}
                        className="grid grid-cols-[5.5rem_1fr_2.75rem] items-center gap-3 text-sm"
                        title={`${m.label}: ${pct(m.value)}`}
                      >
                        <span>
                          {m.label} <span className="text-muted-foreground">{m.capacity}kg</span>
                        </span>
                        <span
                          className="h-2.5 overflow-hidden rounded-[4px]"
                          style={{ background: tint(14) }}
                        >
                          <span
                            className="block h-full rounded-[4px]"
                            style={{ width: `${Math.min(100, m.value * 100)}%`, background: S1 }}
                          />
                        </span>
                        <span className="text-right tabular-nums">{pct(m.value)}</span>
                      </li>
                    ))}
                </ul>
              </div>
            ),
        )}
      </div>
    </ChartCard>
  );
}
