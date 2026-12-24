import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Resuelve el professional_profile + los datos de membresía necesarios para
 * decidir quién puede tocar sus reglas/bloqueos: el dueño/admin del negocio
 * siempre puede; el propio profesional solo si tiene autonomía (igual que
 * refuerza RLS — esto es nada más para devolver errores prolijos en vez de
 * un 403 crudo de Postgres).
 */
export async function getProfessionalForAvailability(supabase: SupabaseClient, businessId: string, professionalId: string) {
  const { data } = await supabase
    .from('professional_profiles')
    .select('id, has_autonomy, business_membership_id, business_memberships!inner(business_id, user_id)')
    .eq('id', professionalId)
    .eq('business_memberships.business_id', businessId)
    .maybeSingle();

  return data as
    | { id: string; has_autonomy: boolean; business_membership_id: string; business_memberships: { business_id: string; user_id: string } }
    | null;
}

export function canManageAvailability(
  professional: { has_autonomy: boolean; business_memberships: { user_id: string } } | null,
  currentUserId: string,
  isAdmin: boolean
) {
  if (!professional) return false;
  if (isAdmin) return true;
  return professional.business_memberships.user_id === currentUserId && professional.has_autonomy;
}
