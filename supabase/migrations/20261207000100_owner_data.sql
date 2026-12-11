begin;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 120),
  revision bigint not null default 1,
  updated_at timestamptz not null default now()
);

create table if not exists public.watchlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id)
);

create table if not exists public.watchlist_items (
  watchlist_id uuid not null,
  user_id uuid not null,
  asset_id text not null check (char_length(asset_id) between 1 and 160),
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (watchlist_id, asset_id),
  foreign key (watchlist_id, user_id) references public.watchlists(id, user_id) on delete cascade
);

create table if not exists public.portfolios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  base_currency text not null check (base_currency ~ '^[A-Z]{3}$'),
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id)
);

create table if not exists public.portfolio_positions (
  portfolio_id uuid not null,
  user_id uuid not null,
  asset_id text not null check (char_length(asset_id) between 1 and 160),
  quantity numeric(24,8) not null check (quantity > 0 and quantity < 'Infinity'::numeric),
  average_cost numeric(24,8) not null check (average_cost >= 0 and average_cost < 'Infinity'::numeric),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (portfolio_id, asset_id),
  foreign key (portfolio_id, user_id) references public.portfolios(id, user_id) on delete cascade
);

create table if not exists public.portfolio_transactions (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null,
  user_id uuid not null,
  asset_id text not null check (char_length(asset_id) between 1 and 160),
  side text not null check (side in ('buy', 'sell')),
  quantity numeric(24,8) not null check (quantity > 0 and quantity < 'Infinity'::numeric),
  unit_price numeric(24,8) not null check (unit_price > 0 and unit_price < 'Infinity'::numeric),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  traded_at timestamptz not null,
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (portfolio_id, user_id) references public.portfolios(id, user_id) on delete cascade
);

create table if not exists public.price_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  asset_id text not null check (char_length(asset_id) between 1 and 160),
  direction text not null check (direction in ('above', 'below')),
  target_price numeric(24,8) not null check (target_price > 0 and target_price < 'Infinity'::numeric),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  active boolean not null default true,
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id)
);

-- The scheduler owns writes. Clients can read their own delivery history.
create table if not exists public.alert_history (
  id uuid primary key default gen_random_uuid(),
  alert_id uuid not null,
  user_id uuid not null,
  quote_as_of timestamptz not null,
  triggered_at timestamptz not null default now(),
  triggered_price numeric(24,8) not null check (triggered_price > 0 and triggered_price < 'Infinity'::numeric),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  delivery_state text not null default 'pending' check (delivery_state in ('pending', 'sent', 'failed', 'skipped')),
  unique (alert_id, quote_as_of),
  foreign key (alert_id, user_id) references public.price_alerts(id, user_id) on delete cascade
);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  locale text not null default 'tr-TR' check (char_length(locale) between 2 and 24),
  notifications_enabled boolean not null default false,
  revision bigint not null default 1,
  updated_at timestamptz not null default now()
);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null check (endpoint like 'https://%' and char_length(endpoint) <= 2048),
  p256dh text not null check (char_length(p256dh) between 1 and 512),
  auth_secret text not null check (char_length(auth_secret) between 1 and 256),
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, endpoint)
);

create index if not exists price_alerts_active_asset_index
  on public.price_alerts(asset_id, user_id) where active and deleted_at is null;
create index if not exists alert_history_owner_time_index
  on public.alert_history(user_id, triggered_at desc);

create or replace function public.stockbear_set_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.revision := case when tg_op = 'INSERT' then 1 else old.revision + 1 end;
  new.updated_at := pg_catalog.clock_timestamp();
  return new;
end;
$$;
revoke all on function public.stockbear_set_revision() from public;

do $$
declare table_name text;
begin
  foreach table_name in array array[
    'profiles', 'watchlists', 'watchlist_items', 'portfolios', 'portfolio_positions',
    'portfolio_transactions', 'price_alerts', 'user_preferences', 'push_subscriptions'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', table_name);
    execute format('drop policy if exists stockbear_owner on public.%I', table_name);
    execute format(
      'create policy stockbear_owner on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      table_name
    );
    execute format('drop trigger if exists stockbear_revision on public.%I', table_name);
    execute format(
      'create trigger stockbear_revision before insert or update on public.%I for each row execute function public.stockbear_set_revision()',
      table_name
    );
    execute format(
      'create index if not exists %I on public.%I(user_id, updated_at)',
      'stockbear_' || table_name || '_sync', table_name
    );
  end loop;
end;
$$;

alter table public.alert_history enable row level security;
revoke all on public.alert_history from public, anon, authenticated;
grant select on public.alert_history to authenticated;
grant select, insert, update, delete on public.alert_history to service_role;
drop policy if exists stockbear_owner on public.alert_history;
create policy stockbear_owner on public.alert_history for select to authenticated
  using ((select auth.uid()) = user_id);

commit;
