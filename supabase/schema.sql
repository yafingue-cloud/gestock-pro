-- ============================================================================
-- GeStock Pro - Base de Donnees Supabase (Societe Unique - Pret a l'emploi)
--
-- IMPORTANT : Desactivez la traduction automatique de Google Chrome sur
-- supabase.com avant de copier-coller et d'executer ce script SQL !
-- Selectionnez TOUT (Ctrl+A), collez dans SQL Editor -> New query -> Run.
-- ============================================================================

-- 1. Table principale partagee (Produits, Stocks IAS 2, Ventes, Clients, Fournisseurs, Parametres)
create table if not exists public.gestock_state (
  workspace_id text primary key default 'principal',
  state        jsonb not null,
  version      bigint not null default 1,
  updated_at   timestamptz not null default now(),
  updated_by   text not null default ''
);

-- 2. Table d'historique des sauvegardes
create table if not exists public.gestock_snapshots (
  id           bigserial primary key,
  workspace_id text not null default 'principal',
  version      bigint not null default 1,
  updated_by   text not null default '',
  created_at   timestamptz not null default now(),
  state        jsonb not null
);

create index if not exists idx_gestock_snapshots_ws_date
  on public.gestock_snapshots (workspace_id, created_at desc);

-- 3. Trigger de mise a jour automatique de updated_at
create or replace function public.gestock_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_gestock_state_touch on public.gestock_state;
create trigger trg_gestock_state_touch
before insert or update on public.gestock_state
for each row execute function public.gestock_touch_updated_at();

-- 4. Droits PostgreSQL explicites & Politiques RLS (indispensable sur Supabase)
grant usage on schema public to anon, authenticated;
grant select, insert, update on public.gestock_state to anon, authenticated;
grant select, insert on public.gestock_snapshots to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

alter table public.gestock_state enable row level security;
alter table public.gestock_snapshots enable row level security;

drop policy if exists "gestock_state_select" on public.gestock_state;
create policy "gestock_state_select"
  on public.gestock_state for select
  to anon, authenticated
  using (true);

drop policy if exists "gestock_state_insert" on public.gestock_state;
create policy "gestock_state_insert"
  on public.gestock_state for insert
  to anon, authenticated
  with check (true);

drop policy if exists "gestock_state_update" on public.gestock_state;
create policy "gestock_state_update"
  on public.gestock_state for update
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "gestock_snapshots_select" on public.gestock_snapshots;
create policy "gestock_snapshots_select"
  on public.gestock_snapshots for select
  to anon, authenticated
  using (true);

drop policy if exists "gestock_snapshots_insert" on public.gestock_snapshots;
create policy "gestock_snapshots_insert"
  on public.gestock_snapshots for insert
  to anon, authenticated
  with check (true);

-- 5. Vues SQL analytiques (consultables directement dans Supabase Table Editor)
create or replace view public.v_gestock_products as
select
  gs.workspace_id,
  p->>'id' as product_id,
  p->>'sku' as sku,
  p->>'name' as name,
  p->>'category' as category,
  p->>'location' as location,
  coalesce((p->>'stock')::numeric, 0) as stock,
  coalesce((p->>'cump')::numeric, 0) as cump,
  coalesce((p->>'salePriceTTC')::numeric, 0) as sale_price_ttc,
  coalesce((p->>'dormant')::boolean, false) as dormant,
  gs.updated_at
from public.gestock_state gs,
     jsonb_array_elements(coalesce(gs.state->'products', '[]'::jsonb)) as p;

create or replace view public.v_gestock_invoices as
select
  gs.workspace_id,
  i->>'number' as invoice_number,
  i->>'date' as invoice_date,
  i->>'saleType' as sale_type,
  i->>'customerName' as customer_name,
  i->>'user' as cashier_name,
  coalesce((i->>'totalTTC')::numeric, 0) as total_ttc,
  coalesce((i->>'amountPaid')::numeric, 0) as amount_paid,
  coalesce((i->>'balanceDue')::numeric, 0) as balance_due,
  i->>'status' as status
from public.gestock_state gs,
     jsonb_array_elements(coalesce(gs.state->'invoices', '[]'::jsonb)) as i;

create or replace view public.v_gestock_customers as
select
  gs.workspace_id,
  c->>'code' as customer_code,
  c->>'name' as name,
  c->>'phone' as phone,
  c->>'email' as email,
  coalesce((c->>'creditLimit')::numeric, 0) as credit_limit
from public.gestock_state gs,
     jsonb_array_elements(coalesce(gs.state->'customers', '[]'::jsonb)) as c;

grant select on public.v_gestock_products, public.v_gestock_invoices, public.v_gestock_customers to anon, authenticated;
