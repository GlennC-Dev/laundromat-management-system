-- Clearing a machine: a finished job can be taken off its machine (the laundry is out) while the
-- ticket stays open and payable. Money, stock and the order are untouched; only the machine is
-- freed on the floor board.

alter table public.tickets add column cleared_at timestamptz;
alter table public.tickets add column cleared_by uuid references auth.users (id);
alter table public.tickets add constraint tickets_cleared_pair
  check ((cleared_at is null) = (cleared_by is null));

create or replace function public.clear_machine(p_ticket_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  t public.tickets;
begin
  if (select public.app_role()) is null then
    raise exception 'not signed in';
  end if;
  select * into t from public.tickets where id = p_ticket_id for update;
  if not found then raise exception 'unknown ticket'; end if;
  if t.kind <> 'machine' then raise exception 'only machine jobs can be cleared'; end if;
  if t.status <> 'pending' or t.voided_at is not null then
    raise exception 'this ticket is already closed';
  end if;
  if t.cleared_at is not null then return; end if; -- already clear
  if t.ends_at > clock_timestamp() then
    raise exception 'the job is still running; halt it or wait until it is done';
  end if;

  update public.tickets set cleared_at = now(), cleared_by = (select auth.uid()) where id = t.id;
  perform public.log_audit('tickets', t.id::text, 'clear_machine', to_jsonb(t), null);
end;
$$;
revoke all on function public.clear_machine(uuid) from public, anon;
grant execute on function public.clear_machine(uuid) to authenticated;

-- A cleared job no longer keeps its machine from being taken out of service.
do $$
declare
  src text;
begin
  select pg_get_functiondef('public.take_machine_down(uuid, public.outage_reason, text)'::regprocedure) into src;
  src := replace(src,
    E'select 1 from public.tickets where machine_id = m.id and status = ''pending'' and voided_at is null\n',
    E'select 1 from public.tickets where machine_id = m.id and status = ''pending'' and voided_at is null\n      and cleared_at is null\n');
  if position('cleared_at is null' in src) = 0 then
    raise exception 'take_machine_down patch did not apply';
  end if;
  execute src;
end $$;
