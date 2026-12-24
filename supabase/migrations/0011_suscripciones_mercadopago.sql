-- Fase 8 (docs/MVP-PHASES.md): ciclo comercial completo.
--
-- docs/MVP-OPEN-DECISIONS.md punto 10 deja explícitamente abierto "qué
-- incluye exactamente el plan gratuito limitado (cuántos profesionales...)".
-- Decisión tomada acá para poder implementar el downgrade automático
-- (flagueada para que Fran la confirme en el reporte final): el plan
-- gratuito limitado es un plan más en la tabla `plans`, con el mismo
-- feature-set que los demás (página pública, servicios, agenda — la
-- diferenciación es solo la cantidad de profesionales, como ya dice
-- BUSINESS-MODEL.md para los otros tres) y 1 profesional de límite, igual
-- que "básico". price_amount=0 lo deja fuera de cualquier cobro.
insert into plans (code, name, price_amount, price_currency, max_professionals, features, status)
values ('gratis', 'Gratuito limitado', 0, 'ARS', 1, '{}'::jsonb, 'active')
on conflict (code) do nothing;

-- Falta un deadline explícito para el período de gracia de 3 días tras un
-- pago fallido (docs/BUSINESS-MODEL.md) — current_period_end es la fecha de
-- vencimiento del período ya pagado, no la del propio período de gracia.
alter table subscriptions
  add column if not exists grace_period_ends_at timestamptz;

-- -----------------------------------------------------------------------------
-- Downgrade automático: trial vencido sin pago, o período de gracia vencido
-- tras un pago fallido. En ambos casos: mismo tratamiento (BUSINESS-MODEL.md
-- "Reglas de trial y límites") — pasar a 'gratis'/'free_limited' y desactivar
-- profesionales excedentes (nunca borrar nada). Lo llama únicamente el cron
-- (service role) — no se expone a usuarios finales vía RPC pública.
-- -----------------------------------------------------------------------------
create or replace function public.downgrade_expired_subscriptions()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub record;
  v_count int := 0;
  v_limit int;
begin
  select max_professionals into v_limit from plans where code = 'gratis';

  for v_sub in
    select id, business_id
    from subscriptions
    where (status = 'trial' and trial_ends_at is not null and trial_ends_at < now())
       or (status = 'grace_period' and grace_period_ends_at is not null and grace_period_ends_at < now())
  loop
    update subscriptions
      set status = 'free_limited', plan_code = 'gratis', grace_period_ends_at = null, updated_at = now()
      where id = v_sub.id;

    -- Conserva activos a los profesionales más antiguos hasta el límite del
    -- plan gratis; desactiva el resto (is_active=false, no se borra nada —
    -- el admin los reactiva a mano si el negocio vuelve a pagar).
    with excedentes as (
      select pp.id
      from professional_profiles pp
      join business_memberships bm on bm.id = pp.business_membership_id
      where bm.business_id = v_sub.business_id and pp.is_active = true
      order by pp.created_at asc
      offset v_limit
    )
    update professional_profiles set is_active = false
    where id in (select id from excedentes);

    v_count := v_count + 1;
  end loop;

  return jsonb_build_object('downgraded', v_count);
end;
$$;

revoke all on function public.downgrade_expired_subscriptions() from public;
-- Sin grant a anon/authenticated a propósito: solo el cron (service role,
-- que no pasa por GRANT/RLS) lo ejecuta.
