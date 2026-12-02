begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'boss@shop.test'),
  ('00000000-0000-0000-0000-0000000000f2', 'attendant@shop.test');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000f1';
insert into public.machines (id, label, type, capacity_kg, motor_kw, element_kw, water_l_per_cycle) values
  ('50000000-0000-0000-0000-000000000001', 'W1', 'wash', 8, 0.56, null, 44);
insert into public.price_list (kind, code, machine_type, size_kg, level, price, default_minutes, effective_from) values
  ('service', null, 'wash', 8, 'clean', 80, 30, '2025-01-01');
insert into public.utility_rates (kind, rate, effective_from) values ('electricity', 12, '2025-01-01'), ('water', 30, '2025-01-01');

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
select lives_ok($$select public.create_ticket('50000000-0000-0000-0000-000000000001', 'clean', 0, 0, null, 'Test Customer', '09170000001')$$, 'staff starts a wash');
select throws_ilike($$select public.clear_machine((select id from public.tickets limit 1))$$, '%still running%', 'a running job cannot be cleared');

set local "request.jwt.claims" = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
update public.settings set test_mode = true;
select public.test_skip_machine('50000000-0000-0000-0000-000000000001');
select pg_sleep(3.5);

set local "request.jwt.claims" = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
select lives_ok($$select public.clear_machine((select id from public.tickets limit 1))$$, 'a finished job can be cleared');
select ok((select cleared_at is not null and status = 'pending' and voided_at is null from public.tickets limit 1),
  'the ticket is cleared but still open');
select lives_ok($$select public.clear_machine((select id from public.tickets limit 1))$$, 'clearing twice is harmless');
select is((select count(*)::int from public.orders where closed_at is null), 1, 'the order is still open and payable');

set local "request.jwt.claims" = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select lives_ok($$select public.take_machine_down('50000000-0000-0000-0000-000000000001', 'maintenance')$$, 'a cleared job does not block taking the machine down');
select is((select status::text from public.machines), 'out_of_service', 'the machine is out of service');

set local "request.jwt.claims" = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
select throws_ilike($$select public.clear_machine('00000000-0000-0000-0000-00000000dead')$$, '%unknown ticket%', 'unknown ticket refused');

select * from finish();
rollback;
