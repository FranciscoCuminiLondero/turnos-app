-- Fase 16 — Datos de marketplace: categorías, ubicación/portada de negocios,
-- reseñas, y protección de campos que solo decide el superadmin.

-- 1. Categorías ---------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  icon text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.categories enable row level security;

drop policy if exists "publico ve categorias" on public.categories;
create policy "publico ve categorias" on public.categories
  for select using (true);

drop policy if exists "superadmin gestiona categorias" on public.categories;
create policy "superadmin gestiona categorias" on public.categories
  for all using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()));

insert into public.categories (slug, name, icon, sort_order) values
  ('peluqueria', 'Peluquería', 'tijera', 1),
  ('barberia', 'Barbería', 'navaja', 2),
  ('unas', 'Uñas', 'unas', 3),
  ('estetica', 'Estética', 'cara', 4),
  ('masajes', 'Masajes', 'camilla', 5),
  ('psicologia', 'Psicología', 'charla', 6),
  ('salud', 'Salud', 'salud', 7),
  ('entrenamiento', 'Entrenamiento', 'pesa', 8)
on conflict (slug) do nothing;

-- 2. Negocios: categoría, ubicación, portada, destacado, términos ------------
alter table public.businesses
  add column if not exists category_id uuid references public.categories(id),
  add column if not exists address text,
  add column if not exists city text,
  add column if not exists latitude double precision check (latitude between -90 and 90),
  add column if not exists longitude double precision check (longitude between -180 and 180),
  add column if not exists cover_image_url text,
  add column if not exists is_featured boolean not null default false,
  add column if not exists terms_accepted_at timestamptz;

create index if not exists businesses_category_id_idx on public.businesses (category_id);
create index if not exists businesses_featured_idx on public.businesses (is_featured) where is_featured;

-- Estado, destacado y dueño solo los cambia el superadmin (o el backend con
-- service role). Antes de esto, el dueño de un negocio `pending` podía
-- pasarlo a `active` él mismo llamando a la API directo.
create or replace function public.protect_business_admin_fields()
returns trigger
language plpgsql
-- security invoker a propósito: con security definer, current_user sería
-- siempre el dueño de la función (postgres) y el chequeo no serviría.
security invoker
set search_path = public
as $$
begin
  if (new.status is distinct from old.status
      or new.is_featured is distinct from old.is_featured
      or new.owner_user_id is distinct from old.owner_user_id)
     and current_user not in ('postgres', 'service_role', 'supabase_admin')
     and not public.is_super_admin(auth.uid()) then
    raise exception 'Solo un superadmin puede cambiar el estado, el destacado o el dueño de un negocio'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_business_admin_fields on public.businesses;
create trigger protect_business_admin_fields
  before update on public.businesses
  for each row execute function public.protect_business_admin_fields();

-- 3. Reseñas ------------------------------------------------------------------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 1000),
  reviewer_name text,
  created_at timestamptz not null default now()
);

create index if not exists reviews_business_id_idx on public.reviews (business_id);

alter table public.reviews enable row level security;

-- Lectura pública de reseñas de negocios activos (la subconsulta a
-- businesses funciona para anon porque businesses tiene lectura pública
-- de negocios activos).
drop policy if exists "publico ve resenas de negocios activos" on public.reviews;
create policy "publico ve resenas de negocios activos" on public.reviews
  for select using (
    exists (select 1 from public.businesses b where b.id = reviews.business_id and b.status = 'active')
  );

-- Por ahora no hay escritura desde la app (cargar reseñas es una fase
-- futura). Además, anon/authenticated no ven customer_id ni booking_id.
revoke all on public.reviews from anon, authenticated;
grant select (id, business_id, rating, comment, reviewer_name, created_at) on public.reviews to anon, authenticated;

-- Promedio y cantidad por negocio. security_invoker: respeta la RLS de reviews.
create or replace view public.business_rating_summary
with (security_invoker = true) as
  select business_id,
         round(avg(rating)::numeric, 1) as rating_avg,
         count(*)::integer as rating_count
  from public.reviews
  group by business_id;

grant select on public.business_rating_summary to anon, authenticated;
