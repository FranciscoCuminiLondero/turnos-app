import type { SupabaseClient } from '@supabase/supabase-js';

export type MembershipRole = 'owner' | 'admin' | 'professional';

/**
 * Resuelve el negocio por slug y la membresía del usuario logueado en ese
 * negocio (si la tiene). Se usa al principio de cada página bajo /admin/{slug}
 * y /pro para no duplicar esta consulta en cada una.
 */
export async function getBusinessContext(supabase: SupabaseClient, slug: string, userId: string | undefined) {
  const { data: business } = await supabase.from('businesses').select('*').eq('slug', slug).maybeSingle();

  if (!business) return { business: null, membership: null };
  if (!userId) return { business, membership: null };

  const { data: membership } = await supabase
    .from('business_memberships')
    .select('id, role, status')
    .eq('business_id', business.id)
    .eq('user_id', userId)
    .maybeSingle();

  return { business, membership };
}

export function hasRole(membership: { role: MembershipRole; status: string } | null, roles: MembershipRole[]) {
  return !!membership && membership.status === 'active' && roles.includes(membership.role);
}
