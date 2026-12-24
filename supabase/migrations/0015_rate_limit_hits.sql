-- Fase 10 (Hardening): rate limiting en endpoints públicos sensibles
-- (reserva, registro, login). Sin Redis/Upstash disponible, se implementa
-- con una tabla simple de "golpes" por clave + ventana de tiempo, consultada
-- desde el servidor con el cliente admin (service role). No lleva RLS propia
-- porque solo el backend la toca (nunca se expone vía PostgREST a anon/authenticated).

create table public.rate_limit_hits (
  id bigint generated always as identity primary key,
  key text not null,
  created_at timestamptz not null default now()
);

create index rate_limit_hits_key_created_at_idx on public.rate_limit_hits (key, created_at desc);

alter table public.rate_limit_hits enable row level security;
-- Ninguna policy: ni anon ni authenticated pueden leer/escribir esta tabla
-- directamente. Solo se accede vía service role (createSupabaseAdminClient),
-- que bypassa RLS.

-- Limpieza de registros viejos; se invoca oportunísticamente desde la app
-- (ver src/lib/rate-limit.ts) y también queda disponible para el cron horario.
create or replace function public.cleanup_rate_limit_hits(p_older_than_minutes int default 180)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.rate_limit_hits
  where created_at < now() - (p_older_than_minutes || ' minutes')::interval;
$$;

revoke all on function public.cleanup_rate_limit_hits(int) from public;
