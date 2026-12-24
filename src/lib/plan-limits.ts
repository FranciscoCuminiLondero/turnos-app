import type { SupabaseClient } from '@supabase/supabase-js';

// BUSINESS-MODEL.md "Reglas de trial y límites": cuentan profesionales
// activos + invitaciones de rol 'professional' pendientes (una invitación
// reserva una plaza para evitar sobreventa del límite).
export async function getProfessionalSeatUsage(supabase: SupabaseClient, businessId: string) {
  const { data: sub } = await supabase
    .from('subscriptions')
    .select('plan_code, status, trial_ends_at, grace_period_ends_at')
    .eq('business_id', businessId)
    .maybeSingle();

  const planCode = sub?.plan_code ?? 'gratis';

  const { data: plan } = await supabase.from('plans').select('name, max_professionals').eq('code', planCode).maybeSingle();

  const { count: activeCount } = await supabase
    .from('business_memberships')
    .select('id', { count: 'exact', head: true })
    .eq('business_id', businessId)
    .eq('role', 'professional')
    .eq('status', 'active');

  const { count: pendingCount } = await supabase
    .from('invitations')
    .select('id', { count: 'exact', head: true })
    .eq('business_id', businessId)
    .eq('role', 'professional')
    .is('accepted_at', null)
    .gt('expires_at', new Date().toISOString());

  const used = (activeCount ?? 0) + (pendingCount ?? 0);
  const max = plan?.max_professionals ?? 1;

  return {
    used,
    max,
    hasCapacity: used < max,
    planCode,
    planName: plan?.name ?? planCode,
    subscriptionStatus: sub?.status ?? 'free_limited',
    trialEndsAt: sub?.trial_ends_at ?? null,
    gracePeriodEndsAt: sub?.grace_period_ends_at ?? null,
  };
}
