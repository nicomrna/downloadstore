-- =====================================================================
-- SETUP LIMPIO (BORRA Y RECREA apps, codes, orders, news)
-- Pegar completo en Supabase > SQL Editor > Run.
-- =====================================================================

-- 0) Limpieza
drop function if exists public.claim_free_code(uuid);
drop function if exists public.increment_app_clicks(uuid);
drop function if exists public.reserve_paid_code(uuid, uuid);
drop function if exists public.fulfill_order(uuid, text);
drop function if exists public.release_order(uuid, text);
drop table if exists public.site_settings cascade;
drop table if exists public.news   cascade;
drop table if exists public.codes  cascade;
drop table if exists public.orders cascade;
drop table if exists public.apps   cascade;

-- 1) Tablas
create table public.apps (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text,
  image_url   text,
  price       numeric(12,2) not null default 0 check (price >= 0),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.orders (
  id                uuid primary key default gen_random_uuid(),
  app_id            uuid not null references public.apps(id) on delete restrict,
  email             text not null,
  amount            numeric(12,2) not null check (amount >= 0),
  status            text not null default 'pending'
                    check (status in ('pending','paid','rejected','cancelled','refunded')),
  mp_preference_id  text,
  mp_payment_id     text unique,
  code_id           uuid,
  created_at        timestamptz not null default now(),
  paid_at           timestamptz
);

create table public.codes (
  id          uuid primary key default gen_random_uuid(),
  app_id      uuid not null references public.apps(id) on delete cascade,
  code        text not null,
  is_free     boolean not null default false,
  status      text not null default 'available'
              check (status in ('available','reserved','sold','claimed')),
  expires_at  timestamptz,
  order_id    uuid references public.orders(id) on delete set null,
  claimed_at  timestamptz,
  created_at  timestamptz not null default now()
);

alter table public.orders
  add constraint orders_code_id_fkey
  foreign key (code_id) references public.codes(id) on delete set null;

create table public.news (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  content      text not null default '',
  tag          text,
  is_published boolean not null default true,
  created_at   timestamptz not null default now()
);

-- 2) Indices
create index codes_stock_idx     on public.codes (app_id, status, is_free, expires_at);
create index codes_code_idx      on public.codes (code);
create index orders_email_idx    on public.orders (email);
create index orders_status_idx   on public.orders (status);
create index news_published_idx   on public.news (is_published, created_at desc);
create index apps_active_idx     on public.apps (is_active, created_at desc);

-- 3) RLS
alter table public.apps   enable row level security;
alter table public.codes  enable row level security;
alter table public.orders enable row level security;
alter table public.news   enable row level security;

create policy "apps_public_read" on public.apps
  for select to anon, authenticated
  using (is_active = true);

create policy "news_public_read" on public.news
  for select to anon, authenticated
  using (is_published = true);

-- codes y orders: sin politicas => solo accesibles con service_role
revoke all on public.codes  from anon, authenticated;
revoke all on public.orders from anon, authenticated;

-- 4) Funcion claim_free_code (reclamo atomico de codigo gratuito)
create function public.claim_free_code(p_app_id uuid)
returns table (out_code text, out_expires_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code_id uuid;
  v_code    text;
  v_expires timestamptz;
begin
  if not exists (
    select 1 from public.apps a where a.id = p_app_id and a.is_active = true
  ) then
    raise exception 'APP_NOT_FOUND';
  end if;

  select c.id, c.code, c.expires_at
    into v_code_id, v_code, v_expires
  from public.codes c
  where c.app_id = p_app_id
    and c.is_free = true
    and c.status = 'available'
    and (c.expires_at is null or c.expires_at > now())
  order by c.expires_at asc nulls last, c.created_at asc
  limit 1
  for update skip locked;

  if v_code_id is null then
    raise exception 'NO_FREE_STOCK';
  end if;

  update public.codes
     set status = 'claimed', claimed_at = now()
   where id = v_code_id;

  return query select v_code, v_expires;
end;
$$;

revoke all on function public.claim_free_code(uuid) from public, anon, authenticated;
grant execute on function public.claim_free_code(uuid) to service_role;


-- 1) Apps: archivadas y contador de consultas reales (clics en "Comprar")
alter table public.apps add column if not exists is_archived boolean not null default false;
alter table public.apps add column if not exists click_count bigint not null default 0;

create index if not exists apps_catalog_idx
  on public.apps (is_active, is_archived, created_at desc);

-- 2) Ajustes del sitio (una sola fila): numero de WhatsApp y mensaje
create table if not exists public.site_settings (
  id               int primary key default 1 check (id = 1),
  whatsapp_number  text,
  whatsapp_message text not null default 'Hola, quiero comprar {app} ({precio}).',
  updated_at       timestamptz not null default now()
);

insert into public.site_settings (id) values (1) on conflict (id) do nothing;

-- Sin politicas: solo accesible desde el servidor (service_role)
alter table public.site_settings enable row level security;
revoke all on public.site_settings from anon, authenticated;

-- 3) Suma 1 al contador de una app visible y no archivada
create or replace function public.increment_app_clicks(p_app_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.apps
     set click_count = click_count + 1
   where id = p_app_id
     and is_active = true
     and is_archived = false;
$$;

revoke all on function public.increment_app_clicks(uuid) from public, anon, authenticated;
grant execute on function public.increment_app_clicks(uuid) to service_role;
