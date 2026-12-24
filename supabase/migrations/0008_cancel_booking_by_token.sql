-- Fase 6 (docs/MVP-PHASES.md): cancelación de turno por el cliente desde el
-- enlace seguro que recibió por email (docs/USER-FLOWS.md "D. Cancelación
-- por el cliente"). A diferencia de /mis-turnos (donde el cliente ya está
-- logueado y "cliente cancela su propia reserva" alcanza), acá quien hace
-- clic puede no tener sesión iniciada — la posesión del token es la
-- autorización, mismo patrón que accept_invitation.
create or replace function public.cancel_booking_by_token(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_token_hash text;
  v_booking bookings;
  v_pp professional_profiles;
  v_customer customers;
begin
  v_token_hash := encode(digest(p_token, 'sha256'), 'hex');

  select * into v_booking from bookings where cancellation_token_hash = v_token_hash;
  if v_booking.id is null then
    raise exception 'Enlace de cancelación inválido' using errcode = 'P0001';
  end if;

  if v_booking.status <> 'confirmada' then
    raise exception 'Este turno ya no está activo' using errcode = 'P0001';
  end if;

  select * into v_pp from professional_profiles where id = v_booking.professional_id;

  if v_booking.starts_at < now() + make_interval(hours => coalesce(v_pp.cancellation_window_hours, 0)) then
    raise exception 'Ya pasó el plazo para cancelar este turno online' using errcode = 'P0001';
  end if;

  update bookings set status = 'cancelada', cancelled_at = now() where id = v_booking.id;

  select * into v_customer from customers where id = v_booking.customer_id;

  return jsonb_build_object(
    'booking_id', v_booking.id,
    'service_name', v_booking.service_name_snapshot,
    'starts_at', v_booking.starts_at,
    'customer_email', coalesce(v_customer.email, v_booking.customer_email_snapshot)
  );
end;
$$;

revoke all on function public.cancel_booking_by_token(text) from public;
grant execute on function public.cancel_booking_by_token(text) to anon, authenticated;

-- Para ver qué turno es antes de confirmar la cancelación (la página muestra
-- "datos mínimos del turno" antes de pedir confirmación — USER-FLOWS.md D.3).
create or replace function public.get_booking_by_token(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_token_hash text;
  v_booking bookings;
begin
  v_token_hash := encode(digest(p_token, 'sha256'), 'hex');
  select * into v_booking from bookings where cancellation_token_hash = v_token_hash;

  if v_booking.id is null then
    raise exception 'Enlace de cancelación inválido' using errcode = 'P0001';
  end if;

  return jsonb_build_object(
    'service_name', v_booking.service_name_snapshot,
    'starts_at', v_booking.starts_at,
    'status', v_booking.status
  );
end;
$$;

revoke all on function public.get_booking_by_token(text) from public;
grant execute on function public.get_booking_by_token(text) to anon, authenticated;
