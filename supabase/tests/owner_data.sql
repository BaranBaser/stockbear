begin;
insert into auth.users values
  ('10000000-0000-0000-0000-000000000000'),
  ('20000000-0000-0000-0000-000000000000');
insert into public.portfolios(id, user_id, name, base_currency) values
  ('10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000000', 'A', 'TRY'),
  ('20000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000000', 'B', 'USD');
insert into public.price_alerts(id, user_id, asset_id, direction, target_price, currency)
values ('10000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000000', 'bist:THYAO', 'above', 100, 'TRY');

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000000';
do $$
declare affected integer;
begin
  if (select array_agg(name order by name) from public.portfolios) is distinct from array['A'] then
    raise exception 'Cross-owner SELECT succeeded';
  end if;

  insert into public.portfolios(user_id, name, base_currency)
  values ('10000000-0000-0000-0000-000000000000', 'Owner create/delete', 'TRY');
  delete from public.portfolios where name = 'Owner create/delete';
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'Owner DELETE failed'; end if;

  update public.portfolios set name = 'Updated', revision = 999 where name = 'A';
  if not exists (select from public.portfolios where name = 'Updated' and revision = 2) then
    raise exception 'Owner update or server revision failed';
  end if;
  update public.portfolios set name = 'Edited by A' where name = 'B';
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Cross-owner UPDATE succeeded'; end if;
  delete from public.portfolios where name = 'B';
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Cross-owner DELETE succeeded'; end if;

  begin
    insert into public.portfolios(user_id, name, base_currency)
    values ('20000000-0000-0000-0000-000000000000', 'Forged owner', 'USD');
    raise exception 'Cross-owner INSERT succeeded';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.portfolios set user_id = '20000000-0000-0000-0000-000000000000' where name = 'Updated';
    raise exception 'Changing owner succeeded';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.portfolio_positions(portfolio_id, user_id, asset_id, quantity, average_cost, currency)
    values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000000', 'equity:XNAS:AAPL', 1, 99, 'USD');
    raise exception 'Cross-owner foreign key succeeded';
  exception when foreign_key_violation then null;
  end;
  begin
    insert into public.alert_history(alert_id, user_id, quote_as_of, triggered_price, currency)
    values ('10000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000000', now(), 100, 'TRY');
    raise exception 'Client forged scheduler history';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;
set local role service_role;
insert into public.alert_history(alert_id, user_id, quote_as_of, triggered_price, currency)
values ('10000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000000', now(), 100, 'TRY');
do $$
begin
  begin
    insert into public.alert_history(alert_id, user_id, quote_as_of, triggered_price, currency)
    values ('10000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000000', now(), 100, 'TRY');
    raise exception 'Duplicate alerts were written';
  exception when unique_violation then null;
  end;
end;
$$;

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '20000000-0000-0000-0000-000000000000';
do $$
begin
  if not exists (select from public.portfolios where name = 'B') or exists (select from public.alert_history) then
    raise exception 'Owner B cannot see their portfolio or can see owner A history';
  end if;
end;
$$;

reset role;
set local role anon;
do $$
begin
  begin
    perform id from public.portfolios;
    raise exception 'Anonymous read succeeded';
  exception when insufficient_privilege then null;
  end;
end;
$$;
rollback;
