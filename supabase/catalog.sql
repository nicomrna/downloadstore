-- =====================================================================
-- CATALOGO: archivadas, contador de consultas y ajustes de WhatsApp
-- NO borra datos. Pegar completo en Supabase > SQL Editor > Run.
-- Se puede ejecutar mas de una vez.
-- =====================================================================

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
