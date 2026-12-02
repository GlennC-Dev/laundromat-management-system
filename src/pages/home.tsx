import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useOutletContext } from "react-router";
import { ShoppingBag } from "lucide-react";
import { toast } from "sonner";

import { HALT_COOLDOWN_MS } from "@/components/ticket/halt-dialog";
import { OrdersStrip } from "@/components/orders-strip";
import { StockAlert } from "@/components/stock-alert";
import { CounterSaleDialog } from "@/components/ticket/counter-sale-dialog";
import { DryerPicker } from "@/components/ticket/dryer-picker";
import { OutageDialog, reasonLabel } from "@/components/ticket/outage-dialog";
import { OrderDialog } from "@/components/ticket/order-dialog";
import { NewTicketDialog } from "@/components/ticket/new-ticket-dialog";
import { TicketSheet } from "@/components/ticket/ticket-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPeso, formatTime } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import type { Profile } from "@/lib/profile";
import {
  formatDuration,
  runState,
  useOpenTicketRealtime,
  useMachines,
  useNow,
  useOpenOrders,
  useOpenOutages,
  useOpenTickets,
  useTestMode,
  TEST_MACHINES,
  type Machine,
  type Outage,
  type Order,
  type Ticket,
} from "@/lib/tickets";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/lib/page-title";

function Tile({
  machine,
  tickets,
  now,
  onStart,
  onOpen,
  onOutage,
  onTestSkip,
  onClear,
  outage,
  coolingUntil,
  customer,
}: {
  machine: Machine;
  customer?: string | undefined;
  outage?: Outage | undefined; // why it is out of service
  onOutage: () => void;
  onClear: (t: Ticket) => void; // finished job: take it off the machine, ticket stays open
  onTestSkip?: (() => void) | undefined; // test mode only: finish the running job in 3 s
  tickets: Ticket[]; // open tickets on this machine, newest first
  now: number;
  coolingUntil?: number | undefined;
  onStart: () => void;
  onOpen: (t: Ticket) => void;
}) {
  const current = tickets[0];
  const earlier = tickets.slice(1);
  const out = machine.status === "out_of_service";
  const cooling = coolingUntil !== undefined && coolingUntil > now;
  const state = current ? runState(current, now) : null;
  const progress =
    current && state?.kind === "running"
      ? Math.min(
          100,
          Math.max(
            0,
            ((now - new Date(current.started_at).getTime()) /
              (new Date(current.ends_at).getTime() - new Date(current.started_at).getTime())) *
              100,
          ),
        )
      : 100;

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-background p-4",
        out && "opacity-60",
        state?.kind === "done" && "border-signal/60 bg-highlight text-highlight-foreground",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-lg font-semibold leading-tight">{machine.label}</p>
          <p className="text-sm text-muted-foreground">{machine.capacity_kg} kg</p>
        </div>
        {out ? (
          <Badge variant="destructive">Out of service</Badge>
        ) : cooling ? (
          <Badge variant="outline">Cooling {Math.ceil((coolingUntil - now) / 1000)}s</Badge>
        ) : !current ? (
          <Badge variant="secondary">Free</Badge>
        ) : state?.kind === "running" ? (
          <Badge>Running</Badge>
        ) : (
          <Badge className="bg-signal text-signal-foreground hover:bg-signal">Done</Badge>
        )}
      </div>

      {out && (
        <p className="text-sm">
          {outage ? reasonLabel(outage.reason) : "Out of service"}
          {outage?.note && <span className="block text-muted-foreground">{outage.note}</span>}
        </p>
      )}

      {current && state && (
        <button
          type="button"
          onClick={() => onOpen(current)}
          className="space-y-2 text-left"
          aria-label={`Open ticket on ${machine.label}`}
        >
          {customer && <p className="truncate text-sm font-medium">{customer}</p>}
          <p className="text-sm">
            <span className="capitalize">{current.level}</span> ·{" "}
            {state.kind === "running"
              ? `${formatDuration(state.msLeft)} left`
              : `done ${formatDuration(state.msOver)} ago`}
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full",
                state.kind === "running" ? "bg-primary" : "bg-signal",
              )}
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-sm text-muted-foreground">
            Ends {formatTime(current.ends_at)} · {formatPeso(current.total ?? 0)}
          </p>
        </button>
      )}

      {onTestSkip && current && state?.kind === "running" && (
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
          aria-label={`Test: finish ${machine.label} in 3 seconds`}
          onClick={onTestSkip}
        >
          Test: finish in 3s
        </Button>
      )}

      {earlier.length > 0 && (
        <button
          type="button"
          onClick={() => onOpen(earlier[earlier.length - 1]!)}
          className="text-left text-sm text-signal underline dark:text-signal"
        >
          {earlier.length} earlier ticket{earlier.length > 1 ? "s" : ""} awaiting payment
        </button>
      )}

      {!out && current && state?.kind === "done" && (
        <Button
          className="mt-auto h-11"
          aria-label={`Clear ${machine.label}`}
          onClick={() => onClear(current)}
        >
          Clear machine
        </Button>
      )}
      {!out && (!current || state?.kind === "done") && (
        <Button
          className={cn("h-11", !current && "mt-auto")}
          variant={current ? "outline" : "default"}
          disabled={cooling}
          onClick={onStart}
        >
          {current ? "Start another" : "Start"}
        </Button>
      )}
      {!out && !current && (
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
          aria-label={`Take ${machine.label} out of service`}
          onClick={onOutage}
        >
          Take out of service
        </Button>
      )}
      {out && (
        <Button
          className="mt-auto h-11"
          variant="outline"
          aria-label={`Bring ${machine.label} back`}
          onClick={onOutage}
        >
          Bring back
        </Button>
      )}
    </div>
  );
}

function customerOf(t: Ticket | undefined, customers: Map<number, string>) {
  return t?.order_id != null ? customers.get(t.order_id) : undefined;
}

function Group({
  title,
  machines,
  ticketsBy,
  now,
  onStart,
  onOpen,
  cooling,
  customers,
  outages,
  onOutage,
  onTestSkip,
  onClear,
}: {
  onClear: (t: Ticket) => void;
  onTestSkip?: ((m: Machine) => void) | undefined;
  outages: Map<string, Outage>;
  onOutage: (m: Machine) => void;
  customers: Map<number, string>;
  title: string;
  machines: Machine[];
  ticketsBy: Map<string, Ticket[]>;
  now: number;
  cooling: Record<string, number>;
  onStart: (m: Machine) => void;
  onOpen: (t: Ticket) => void;
}) {
  if (machines.length === 0) return null;
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {machines.map((m) => (
          <Tile
            key={m.id}
            machine={m}
            tickets={ticketsBy.get(m.id) ?? []}
            now={now}
            coolingUntil={cooling[m.id]}
            customer={customerOf(ticketsBy.get(m.id)?.[0], customers)}
            outage={outages.get(m.id)}
            onOutage={() => onOutage(m)}
            onClear={onClear}
            onTestSkip={
              onTestSkip && TEST_MACHINES.includes(m.label) ? () => onTestSkip(m) : undefined
            }
            onStart={() => onStart(m)}
            onOpen={onOpen}
          />
        ))}
      </div>
    </section>
  );
}

export function HomePage() {
  usePageTitle("Floor");
  const me = useOutletContext<Profile>();
  useOpenTicketRealtime();
  const machines = useMachines();
  const open = useOpenTickets();
  const orders = useOpenOrders();
  const outageRows = useOpenOutages();
  const now = useNow();
  const qc = useQueryClient();
  const testMode = useTestMode(me.role === "admin");
  const testSkip = useMutation({
    mutationFn: async (m: Machine) => {
      const { error } = await supabase.rpc("test_skip_machine", { p_machine_id: m.id });
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["open_tickets"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const clearMachine = useMutation({
    mutationFn: async (t: Ticket) => {
      const { error } = await supabase.rpc("clear_machine", { p_ticket_id: t.id });
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["open_tickets"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  // The job a dryer is being started from; it is cleared once the dryer is running.
  const [dryFrom, setDryFrom] = useState<Ticket | null>(null);
  const onTestSkip = testMode.data === true ? (m: Machine) => testSkip.mutate(m) : undefined;
  const [outageFor, setOutageFor] = useState<Machine | null>(null);
  const [starting, setStarting] = useState<Machine | null>(null);
  const [viewing, setViewing] = useState<Ticket | null>(null);
  const [counter, setCounter] = useState(false);
  const [paying, setPaying] = useState<Order | null>(null);
  // A finished wash can hand its customer straight to a free dryer.
  const [dryFor, setDryFor] = useState<Order | null>(null);
  const [startingFor, setStartingFor] = useState<Order | null>(null);
  // Machines that were just halted can't start a job for a minute (the database enforces it too).
  const [cooling, setCooling] = useState<Record<string, number>>({});

  const active = (machines.data ?? []).filter((m) => m.active);
  const ticketsBy = new Map<string, Ticket[]>();
  for (const t of [...(open.data ?? [])].sort((a, b) => b.started_at.localeCompare(a.started_at))) {
    if (!t.machine_id || t.cleared_at) continue; // cleared jobs are off the machine
    ticketsBy.set(t.machine_id, [...(ticketsBy.get(t.machine_id) ?? []), t]);
  }
  const freeDryers = active.filter(
    (m) =>
      m.type === "dry" &&
      m.status === "available" &&
      !ticketsBy.has(m.id) &&
      !((cooling[m.id] ?? 0) > now),
  );
  const outages = new Map((outageRows.data ?? []).map((o) => [o.machine_id, o]));
  const customers = new Map((orders.data ?? []).map((o) => [o.id, o.customer_name]));
  const viewingMachine = viewing
    ? ((machines.data ?? []).find((m) => m.id === viewing.machine_id) ?? null)
    : null;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Floor board</h1>
          <p className="text-sm text-muted-foreground">Hello, {me.display_name}.</p>
        </div>
        <Button variant="outline" className="h-11" onClick={() => setCounter(true)}>
          <ShoppingBag aria-hidden /> Counter sale
        </Button>
      </div>

      <StockAlert />

      <OrdersStrip orders={orders.data ?? []} tickets={open.data ?? []} onOpen={setPaying} />

      {(machines.isLoading || open.isLoading) && (
        <p className="text-sm text-muted-foreground">Loading…</p>
      )}
      {(machines.isError || open.isError) && (
        <p className="text-sm text-destructive">Could not load the floor board.</p>
      )}
      {machines.data && active.length === 0 && (
        <div className="rounded-xl border border-dashed bg-background p-8 text-center text-sm text-muted-foreground">
          {me.role === "admin" ? (
            <>
              No machines yet. Add them on the{" "}
              <Link to="/machines" className="underline">
                Machines
              </Link>{" "}
              page, then set prices.
            </>
          ) : (
            "No machines have been set up yet. Ask an admin."
          )}
        </div>
      )}

      <Group
        title="Washers"
        machines={active.filter((m) => m.type === "wash")}
        ticketsBy={ticketsBy}
        now={now}
        cooling={cooling}
        customers={customers}
        outages={outages}
        onOutage={setOutageFor}
        onTestSkip={onTestSkip}
        onClear={(t) => clearMachine.mutate(t)}
        onStart={setStarting}
        onOpen={setViewing}
      />
      <Group
        title="Dryers"
        machines={active.filter((m) => m.type === "dry")}
        ticketsBy={ticketsBy}
        now={now}
        cooling={cooling}
        customers={customers}
        outages={outages}
        onOutage={setOutageFor}
        onTestSkip={onTestSkip}
        onClear={(t) => clearMachine.mutate(t)}
        onStart={setStarting}
        onOpen={setViewing}
      />

      <NewTicketDialog
        machine={starting}
        order={startingFor}
        onCreated={() => {
          if (dryFrom && runState(dryFrom, Date.now()).kind === "done")
            clearMachine.mutate(dryFrom);
        }}
        onClose={() => {
          setStarting(null);
          setStartingFor(null);
          setDryFrom(null);
        }}
      />
      <DryerPicker
        order={dryFor}
        dryers={freeDryers}
        onClose={() => {
          setDryFor(null);
          setDryFrom(null);
        }}
        onPick={(m) => {
          setStartingFor(dryFor);
          setDryFor(null);
          setStarting(m);
        }}
      />
      <TicketSheet
        ticket={viewing}
        machine={viewingMachine}
        isAdmin={me.role === "admin"}
        onClose={() => setViewing(null)}
        onOpenOrder={(o) => {
          setViewing(null);
          setPaying(o);
        }}
        onStartDryer={(o, from) => {
          setViewing(null);
          setDryFrom(from);
          setDryFor(o);
        }}
        onHalted={(id) => setCooling((c) => ({ ...c, [id]: Date.now() + HALT_COOLDOWN_MS }))}
      />
      <OrderDialog
        order={paying}
        jobs={(open.data ?? []).filter((t) => paying !== null && t.order_id === paying.id)}
        machines={machines.data ?? []}
        onClose={() => setPaying(null)}
      />
      <OutageDialog
        machine={outageFor}
        isAdmin={me.role === "admin"}
        onClose={() => setOutageFor(null)}
      />
      <CounterSaleDialog open={counter} onClose={() => setCounter(false)} />
    </div>
  );
}
