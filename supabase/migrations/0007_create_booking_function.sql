-- Fase 5 (docs/MVP-PHASES.md): confirmación atómica de una reserva pública,
-- con asignación "cualquier profesional disponible" y reparto equilibrado
-- (ver docs/ARCHITECTURE.md sección 3). El exclusion constraint de bookings
-- (migración 0001) es la garantía real de no-superposición; esta función
-- agrega la numeración de ficha, el reintento entre candidatos y la
-- revalidación final de la ventana de disponibilidad.

alter table bookings add column if not exists ticket_number int;
comment on column bookings.ticket_number is
  'Número de ficha del día (decisión de producto, no viene de MVP-OPEN-DECISIONS.md): se reinicia por negocio+día calendario del negocio, cuenta todas las reservas creadas ese día aunque luego se cancelen, para que nunca se repita dentro del mismo día.';

-- Revalida en el servidor que un horario sigue siendo válido para un
-- profesional puntual: dentro de una regla activa, sin bloqueos, y
-- respetando su anticipación mínima/máxima. No valida superposición con
-- otras reservas — de eso se encarga el exclusion constraint en el insert.
create or replace function public.is_slot_valid_for_professional(
  p_professional_id uuid,
  p_business_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz
) returns boolean
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_tz text;
  v_pp professional_profiles;
  v_weekday int;
  v_start_time time;
  v_end_time time;
begin
  select timezone into v_tz from businesses where id = p_business_id;
  select * into v_pp from professional_profiles where id = p_professional_id;

  if v_pp.id is null or v_pp.is_active = false or v_tz is null then
    return false;
  end if;

  if p_starts_at < now() + make_interval(hours => v_pp.min_advance_hours) then
    return false;
  end if;
  if p_starts_at > now() + make_interval(days => v_pp.max_advance_days) then
    return false;
  end if;

  v_weekday := extract(dow from (p_starts_at at time zone v_tz));
  v_start_time := (p_starts_at at time zone v_tz)::time;
  v_end_time := (p_ends_at at time zone v_tz)::time;

  if v_end_time <= v_start_time then
    -- el turno cruza medianoche en la hora local del negocio: fuera de
    -- alcance del MVP (ver docs/MVP-PHASES.md), lo rechazamos explícitamente
    -- en vez de evaluarlo mal.
    return false;
  end if;

  if not exists (
    select 1 from availability_rules ar
    where ar.professional_id = p_professional_id
      and ar.is_active = true
      and ar.weekday = v_weekday
      and ar.start_time <= v_start_time
      and ar.end_time >= v_end_time
  ) then
    return false;
  end if;

  if exists (
    select 1 from availability_exceptions ae
    where ae.type = 'bloqueo'
      and ae.business_id = p_business_id
      and (ae.professional_id = p_professional_id or ae.professional_id is null)
      and ae.starts_at < p_ends_at
      and ae.ends_at > p_starts_at
  ) then
    return false;
  end if;

  return true;
end;
$$;

revoke all on function public.is_slot_valid_for_professional(uuid, uuid, timestamptz, timestamptz) from public;

create or replace function public.create_booking(
  p_business_slug text,
  p_service_id uuid,
  p_professional_id uuid, -- null = "cualquier profesional disponible"
  p_starts_at timestamptz,
  p_customer_full_name text,
  p_customer_phone text,
  p_cancellation_token_hash text
) returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_business businesses;
  v_service services;
  v_customer_id uuid;
  v_profile_email text;
  v_profile_full_name text;
  v_ends_at timestamptz;
  v_candidates uuid[];
  v_candidate_id uuid;
  v_ticket_number int;
  v_booking_id uuid;
  v_i int;
begin
  if auth.uid() is null then
    raise exception 'Necesitás iniciar sesión para reservar' using errcode = '28000';
  end if;

  select * into v_business from businesses where slug = p_business_slug and status = 'active';
  if v_business.id is null then
    raise exception 'Negocio no encontrado' using errcode = 'P0001';
  end if;

  select * into v_service from services where id = p_service_id and business_id = v_business.id and is_active = true;
  if v_service.id is null then
    raise exception 'Servicio no encontrado o inactivo' using errcode = 'P0001';
  end if;

  v_ends_at := p_starts_at + make_interval(mins => v_service.duration_minutes);

  select email, full_name into v_profile_email, v_profile_full_name from profiles where id = auth.uid();

  insert into customers (user_id, full_name, phone, email)
  values (auth.uid(), coalesce(p_customer_full_name, v_profile_full_name), p_customer_phone, v_profile_email)
  on conflict (user_id) do update set
    full_name = coalesce(excluded.full_name, customers.full_name),
    phone = coalesce(excluded.phone, customers.phone)
  returning id into v_customer_id;

  if p_professional_id is not null then
    if not exists (
      select 1 from professional_profiles pp
      join professional_services ps on ps.professional_id = pp.id
      join business_memberships bm on bm.id = pp.business_membership_id
      where pp.id = p_professional_id and ps.service_id = p_service_id
        and bm.business_id = v_business.id and pp.is_active = true
    ) then
      raise exception 'Ese profesional no está disponible para este servicio' using errcode = 'P0001';
    end if;
    v_candidates := array[p_professional_id];
  else
    select array_agg(pp.id order by (
      select count(*) from bookings b
      where b.professional_id = pp.id and b.status = 'confirmada' and b.starts_at > now() - interval '30 days'
    ) asc, pp.display_order asc, pp.id asc)
    into v_candidates
    from professional_profiles pp
    join professional_services ps on ps.professional_id = pp.id
    join business_memberships bm on bm.id = pp.business_membership_id
    where ps.service_id = p_service_id and bm.business_id = v_business.id and pp.is_active = true;
  end if;

  if v_candidates is null or array_length(v_candidates, 1) = 0 then
    raise exception 'No hay profesionales disponibles para este servicio' using errcode = 'P0001';
  end if;

  for v_i in 1 .. array_length(v_candidates, 1) loop
    v_candidate_id := v_candidates[v_i];

    if not public.is_slot_valid_for_professional(v_candidate_id, v_business.id, p_starts_at, v_ends_at) then
      continue;
    end if;

    begin
      -- Lock por negocio: evita que dos reservas concurrentes del mismo
      -- negocio calculen el mismo número de ficha. No reemplaza al
      -- exclusion constraint (eso cubre la superposición de horario por
      -- profesional); esto solo numera.
      perform pg_advisory_xact_lock(hashtext(v_business.id::text));

      select count(*) + 1 into v_ticket_number
      from bookings
      where business_id = v_business.id
        and (starts_at at time zone v_business.timezone)::date = (p_starts_at at time zone v_business.timezone)::date;

      insert into bookings (
        business_id, service_id, professional_id, customer_id, starts_at, ends_at, status,
        customer_name_snapshot, customer_phone_snapshot, customer_email_snapshot,
        service_name_snapshot, service_duration_snapshot, price_amount_snapshot, price_currency_snapshot,
        cancellation_token_hash, ticket_number
      ) values (
        v_business.id, p_service_id, v_candidate_id, v_customer_id, p_starts_at, v_ends_at, 'confirmada',
        coalesce(p_customer_full_name, v_profile_full_name), p_customer_phone, v_profile_email,
        v_service.name, v_service.duration_minutes, v_service.price_amount, v_service.price_currency,
        p_cancellation_token_hash, v_ticket_number
      ) returning id into v_booking_id;

      return jsonb_build_object(
        'booking_id', v_booking_id,
        'professional_id', v_candidate_id,
        'ticket_number', v_ticket_number,
        'starts_at', p_starts_at,
        'ends_at', v_ends_at,
        'service_name', v_service.name,
        'price_amount', v_service.price_amount,
        'price_currency', v_service.price_currency
      );
    exception when exclusion_violation then
      -- Alguien más tomó a este profesional en ese horario justo antes que
      -- nosotros: probamos el siguiente candidato (si lo hay).
      continue;
    end;
  end loop;

  raise exception 'Ese horario ya no está disponible, elegí otro' using errcode = 'P0001';
end;
$$;

revoke all on function public.create_booking(text, uuid, uuid, timestamptz, text, text, text) from public;
grant execute on function public.create_booking(text, uuid, uuid, timestamptz, text, text, text) to authenticated;
