-- =============================================================================
-- Tu Turno — esquema inicial
-- Alineado con docs/DOMAIN-MODEL.md, docs/ARCHITECTURE.md y docs/SECURITY.md
-- de la rama docs/product-foundation, al 2026-12-23.
--
-- IMPORTANTE: no es una migración de un esquema anterior. Es el esquema
-- fresco para el proyecto nuevo de Volk, directamente alineado con el
-- modelo multi-tenant (negocios con múltiples profesionales) ya vigente.
-- No existen datos reales que preservar.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. Extensiones
-- -----------------------------------------------------------------------------
create extension if not exists pgcrypto;   -- gen_random_uuid()
create extension if not exists btree_gist; -- constraint de exclusión para bookings

-- -----------------------------------------------------------------------------
-- 1. Enums
-- -----------------------------------------------------------------------------
create type business_status as enum ('active', 'suspended');
create type membership_role as enum ('owner', 'admin', 'professional');
create type membership_status as enum ('active', 'invited', 'disabled');
create type booking_status as enum ('confirmada', 'cancelada', 'completada', 'ausente');
create type subscription_status as enum ('trial', 'active', 'grace_period', 'free_limited', 'canceled');
create type exception_type as enum ('bloqueo', 'disponibilidad_especial');

-- -----------------------------------------------------------------------------
-- 2. profiles — identidad (extiende auth.users)
-- -----------------------------------------------------------------------------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  email text,
  is_super_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email);
  return new;
end;
$$ language plpgsql security definer set search_path = public;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Nadie puede auto-otorgarse is_super_admin, ni siquiera el dueño del perfil.
create function public.prevent_self_promotion_super_admin()
returns trigger as $$
begin
  if new.is_super_admin is distinct from old.is_super_admin then
    if not exists (
      select 1 from profiles p where p.id = auth.uid() and p.is_super_admin = true
    ) then
      raise exception 'Solo un super admin puede cambiar is_super_admin';
    end if;
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public;

create trigger protect_super_admin_flag
  before update on profiles
  for each row execute procedure public.prevent_self_promotion_super_admin();

-- -----------------------------------------------------------------------------
-- 3. businesses
-- -----------------------------------------------------------------------------
create table businesses (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references profiles(id),
  name text not null,
  slug text not null unique,
  description text,
  contact_email text,
  contact_phone text,
  timezone text not null default 'America/Argentina/Buenos_Aires',
  status business_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 4. business_memberships — vincula User con Business (owner/admin/professional)
-- -----------------------------------------------------------------------------
create table business_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  business_id uuid not null references businesses(id) on delete cascade,
  role membership_role not null,
  status membership_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, business_id)
);

-- Función helper: ¿tiene el usuario alguno de estos roles activos en el negocio?
create function public.has_business_role(p_business_id uuid, p_roles membership_role[])
returns boolean as $$
  select exists (
    select 1 from business_memberships bm
    where bm.business_id = p_business_id
      and bm.user_id = auth.uid()
      and bm.status = 'active'
      and bm.role = any(p_roles)
  );
$$ language sql security definer stable set search_path = public;

create function public.is_super_admin(p_uid uuid)
returns boolean as $$
  select coalesce((select is_super_admin from profiles where id = p_uid), false);
$$ language sql security definer stable set search_path = public;

-- -----------------------------------------------------------------------------
-- 5. professional_profiles — 1:1 con una membresía de rol 'professional'
-- -----------------------------------------------------------------------------
create table professional_profiles (
  id uuid primary key default gen_random_uuid(),
  business_membership_id uuid not null references business_memberships(id) on delete cascade,
  display_name text not null,
  bio text,
  photo_url text,
  is_active boolean not null default true,
  display_order int not null default 0,
  has_autonomy boolean not null default false,
  min_advance_hours int not null default 2,
  max_advance_days int not null default 60,
  cancellation_window_hours int not null default 12,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_membership_id)
);

-- -----------------------------------------------------------------------------
-- 6. services
-- -----------------------------------------------------------------------------
create table services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name text not null,
  description text,
  duration_minutes int not null check (duration_minutes > 0),
  buffer_minutes int not null default 0 check (buffer_minutes >= 0),
  price_amount numeric(12,2),
  price_currency text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (price_amount is null or price_currency is not null)
);

create table professional_services (
  professional_id uuid not null references professional_profiles(id) on delete cascade,
  service_id uuid not null references services(id) on delete cascade,
  primary key (professional_id, service_id)
);

-- -----------------------------------------------------------------------------
-- 7. customers — identidad GLOBAL del cliente (1:1 con su cuenta)
-- -----------------------------------------------------------------------------
create table customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references profiles(id),
  full_name text,
  phone text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 8. bookings — con constraint de exclusión para prevenir solapamientos
-- -----------------------------------------------------------------------------
create table bookings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  service_id uuid not null references services(id),
  professional_id uuid not null references professional_profiles(id),
  customer_id uuid not null references customers(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status booking_status not null default 'confirmada',
  customer_name_snapshot text,
  customer_phone_snapshot text,
  customer_email_snapshot text,
  service_name_snapshot text,
  service_duration_snapshot int,
  price_amount_snapshot numeric(12,2),
  price_currency_snapshot text,
  cancellation_token_hash text,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- Rechaza a nivel de motor cualquier solapamiento para el mismo profesional
  -- entre reservas confirmadas. Ver ARCHITECTURE.md sección 3.
  exclude using gist (
    professional_id with =,
    tstzrange(starts_at, ends_at) with &&
  ) where (status = 'confirmada')
);

create index idx_bookings_business_date on bookings (business_id, starts_at);
create index idx_bookings_customer on bookings (customer_id);
create index idx_bookings_professional_date on bookings (professional_id, starts_at);

-- -----------------------------------------------------------------------------
-- 9. availability_rules y availability_exceptions
-- -----------------------------------------------------------------------------
create table availability_rules (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references professional_profiles(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6), -- 0 = domingo
  start_time time not null,
  end_time time not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);

create table availability_exceptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  professional_id uuid references professional_profiles(id) on delete cascade, -- null = todo el negocio
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  type exception_type not null,
  reason text,
  created_by uuid not null references profiles(id),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

-- -----------------------------------------------------------------------------
-- 10. booking_pages — configuración de la página pública, 1:1 con negocio
-- -----------------------------------------------------------------------------
create table booking_pages (
  business_id uuid primary key references businesses(id) on delete cascade,
  template text not null default 'default',
  logo_url text,
  banner_url text,
  colors jsonb not null default '{}'::jsonb,
  layout jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'published')),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 11. plans y subscriptions
-- -----------------------------------------------------------------------------
create table plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  price_amount numeric(12,2),
  price_currency text not null default 'ARS',
  max_professionals int not null,
  features jsonb not null default '{}'::jsonb,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table subscriptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  provider text not null default 'mercadopago',
  provider_customer_id text,
  provider_subscription_id text,
  plan_code text not null references plans(code),
  status subscription_status not null default 'trial',
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Como máximo una suscripción "viva" (no cancelada) por negocio.
create unique index uq_one_live_subscription_per_business
  on subscriptions (business_id)
  where (status <> 'canceled');

-- -----------------------------------------------------------------------------
-- 12. payment_events — idempotencia de webhooks
-- -----------------------------------------------------------------------------
create table payment_events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references businesses(id),
  provider text not null,
  provider_event_id text not null,
  event_type text not null,
  processing_status text not null default 'received',
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (provider, provider_event_id)
);

-- -----------------------------------------------------------------------------
-- 13. notifications — cola de emails, no bloquea la transacción de reserva
-- -----------------------------------------------------------------------------
create table notifications (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references businesses(id),
  booking_id uuid references bookings(id),
  channel text not null default 'email',
  recipient text not null,
  template_key text not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempt_count int not null default 0,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

-- -----------------------------------------------------------------------------
-- 14. audit_logs
-- -----------------------------------------------------------------------------
create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references profiles(id),
  business_id uuid references businesses(id),
  entity text not null,
  entity_id uuid,
  action text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 15. invitations — invitación de profesional con token hasheado
-- -----------------------------------------------------------------------------
create table invitations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  email text not null,
  role membership_role not null default 'professional',
  token_hash text not null,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  invited_by uuid not null references profiles(id),
  created_at timestamptz not null default now()
);

-- =============================================================================
-- 16. Row Level Security
-- Principio rector (SECURITY.md): ninguna policy confía en un business_id
-- enviado por el cliente; todo se deriva de auth.uid() contra las tablas
-- de membresía/propiedad. RLS es refuerzo, no sustituto de la validación
-- en servidor dentro de cada API route.
-- =============================================================================

alter table profiles enable row level security;
alter table businesses enable row level security;
alter table business_memberships enable row level security;
alter table professional_profiles enable row level security;
alter table services enable row level security;
alter table professional_services enable row level security;
alter table customers enable row level security;
alter table bookings enable row level security;
alter table availability_rules enable row level security;
alter table availability_exceptions enable row level security;
alter table booking_pages enable row level security;
alter table plans enable row level security;
alter table subscriptions enable row level security;
alter table payment_events enable row level security;
alter table notifications enable row level security;
alter table audit_logs enable row level security;
alter table invitations enable row level security;

-- profiles
create policy "ver propio perfil" on profiles for select using (auth.uid() = id);
create policy "editar propio perfil" on profiles for update using (auth.uid() = id);
create policy "superadmin ve todos los perfiles" on profiles for select using (is_super_admin(auth.uid()));

-- businesses
create policy "publico ve negocios activos" on businesses for select using (status = 'active');
create policy "miembros ven su negocio" on businesses for select
  using (has_business_role(id, array['owner','admin','professional']::membership_role[]));
create policy "owner crea su negocio" on businesses for insert with check (owner_user_id = auth.uid());
create policy "admin/owner edita su negocio" on businesses for update
  using (has_business_role(id, array['owner','admin']::membership_role[]));
create policy "superadmin gestiona cualquier negocio" on businesses for all using (is_super_admin(auth.uid()));

-- business_memberships
create policy "ver membresias del propio negocio" on business_memberships for select
  using (has_business_role(business_id, array['owner','admin','professional']::membership_role[]));
create policy "admin/owner gestiona membresias" on business_memberships for all
  using (has_business_role(business_id, array['owner','admin']::membership_role[]));

-- professional_profiles
create policy "publico ve profesionales activos de negocios activos" on professional_profiles for select
  using (
    is_active = true
    and exists (
      select 1 from business_memberships bm join businesses b on b.id = bm.business_id
      where bm.id = business_membership_id and b.status = 'active'
    )
  );
create policy "miembros ven profesionales de su negocio" on professional_profiles for select
  using (exists (
    select 1 from business_memberships bm
    where bm.id = business_membership_id
      and has_business_role(bm.business_id, array['owner','admin','professional']::membership_role[])
  ));
create policy "admin/owner gestiona profesionales" on professional_profiles for all
  using (exists (
    select 1 from business_memberships bm
    where bm.id = business_membership_id
      and has_business_role(bm.business_id, array['owner','admin']::membership_role[])
  ));

-- services
create policy "publico ve servicios activos de negocios activos" on services for select
  using (is_active = true and exists (select 1 from businesses b where b.id = business_id and b.status = 'active'));
create policy "miembros ven servicios de su negocio" on services for select
  using (has_business_role(business_id, array['owner','admin','professional']::membership_role[]));
create policy "admin/owner gestiona servicios" on services for all
  using (has_business_role(business_id, array['owner','admin']::membership_role[]));

-- professional_services (misma lógica que services/professional_profiles combinadas)
create policy "publico ve asignaciones de negocios activos" on professional_services for select
  using (exists (
    select 1 from services s join businesses b on b.id = s.business_id
    where s.id = service_id and b.status = 'active' and s.is_active = true
  ));
create policy "admin/owner gestiona asignaciones" on professional_services for all
  using (exists (
    select 1 from services s where s.id = service_id
      and has_business_role(s.business_id, array['owner','admin']::membership_role[])
  ));

-- customers
create policy "cliente ve su propio registro" on customers for select using (user_id = auth.uid());
create policy "cliente edita su propio registro" on customers for update using (user_id = auth.uid());
create policy "cliente crea su propio registro" on customers for insert with check (user_id = auth.uid());
-- Un admin/profesional necesita leer datos de clientes solo a través de bookings (join),
-- no un acceso directo de tabla completa; se resuelve con una policy de solo lectura acotada:
create policy "negocio ve clientes de sus propias reservas" on customers for select
  using (exists (
    select 1 from bookings bk
    where bk.customer_id = customers.id
      and has_business_role(bk.business_id, array['owner','admin','professional']::membership_role[])
  ));

-- bookings
create policy "cliente ve sus propias reservas" on bookings for select
  using (exists (select 1 from customers c where c.id = customer_id and c.user_id = auth.uid()));
create policy "cliente crea su propia reserva" on bookings for insert
  with check (exists (select 1 from customers c where c.id = customer_id and c.user_id = auth.uid()));
create policy "cliente cancela su propia reserva" on bookings for update
  using (exists (select 1 from customers c where c.id = customer_id and c.user_id = auth.uid()));
create policy "negocio ve reservas de su negocio" on bookings for select
  using (has_business_role(business_id, array['owner','admin','professional']::membership_role[]));
create policy "negocio gestiona reservas de su negocio" on bookings for update
  using (has_business_role(business_id, array['owner','admin','professional']::membership_role[]));

-- availability_rules
create policy "publico ve reglas de profesionales activos" on availability_rules for select
  using (exists (
    select 1 from professional_profiles pp
    where pp.id = professional_id and pp.is_active = true
  ));
create policy "profesional gestiona sus reglas si tiene autonomia" on availability_rules for all
  using (exists (
    select 1 from professional_profiles pp join business_memberships bm on bm.id = pp.business_membership_id
    where pp.id = professional_id
      and ((bm.user_id = auth.uid() and pp.has_autonomy = true)
           or has_business_role(bm.business_id, array['owner','admin']::membership_role[]))
  ));

-- availability_exceptions
create policy "publico ve excepciones (para calcular disponibilidad)" on availability_exceptions for select
  using (true);
create policy "profesional crea bloqueos propios si tiene autonomia" on availability_exceptions for insert
  with check (
    (professional_id is not null and exists (
      select 1 from professional_profiles pp join business_memberships bm on bm.id = pp.business_membership_id
      where pp.id = professional_id and bm.user_id = auth.uid() and pp.has_autonomy = true
    ))
    or has_business_role(business_id, array['owner','admin']::membership_role[])
  );
create policy "admin/owner gestiona excepciones" on availability_exceptions for all
  using (has_business_role(business_id, array['owner','admin']::membership_role[]));

-- booking_pages
create policy "publico ve paginas publicadas" on booking_pages for select using (status = 'published');
create policy "admin/owner gestiona su pagina" on booking_pages for all
  using (has_business_role(business_id, array['owner','admin']::membership_role[]));

-- plans (catálogo global, solo lectura pública; escritura solo superadmin)
create policy "todos ven planes activos" on plans for select using (status = 'active');
create policy "superadmin gestiona planes" on plans for all using (is_super_admin(auth.uid()));

-- subscriptions
create policy "admin/owner ve su suscripcion" on subscriptions for select
  using (has_business_role(business_id, array['owner','admin']::membership_role[]));
create policy "superadmin gestiona cualquier suscripcion" on subscriptions for all using (is_super_admin(auth.uid()));

-- payment_events: nadie fuera de superadmin/servidor necesita leerlos directamente
create policy "superadmin ve eventos de pago" on payment_events for select using (is_super_admin(auth.uid()));

-- notifications
create policy "admin/owner ve notificaciones de su negocio" on notifications for select
  using (business_id is null or has_business_role(business_id, array['owner','admin']::membership_role[]));

-- audit_logs
create policy "superadmin ve todo el audit log" on audit_logs for select using (is_super_admin(auth.uid()));
create policy "admin/owner ve audit log de su negocio" on audit_logs for select
  using (business_id is not null and has_business_role(business_id, array['owner','admin']::membership_role[]));

-- invitations
create policy "admin/owner gestiona invitaciones de su negocio" on invitations for all
  using (has_business_role(business_id, array['owner','admin']::membership_role[]));

-- =============================================================================
-- 17. Seed: planes tentativos (MVP-OPEN-DECISIONS.md punto 7, aún no definitivos)
-- =============================================================================
insert into plans (code, name, price_amount, price_currency, max_professionals, status) values
  ('basico', 'Básico', null, 'ARS', 1, 'active'),
  ('profesional', 'Profesional', null, 'ARS', 5, 'active'),
  ('negocio', 'Negocio', null, 'ARS', 15, 'active');
-- price_amount queda null a propósito: los precios todavía no están aprobados
-- (ver BUSINESS-MODEL.md). Cargarlos desde el panel de superadmin cuando se definan.
