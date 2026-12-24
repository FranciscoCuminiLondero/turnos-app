import type { SupabaseClient } from '@supabase/supabase-js';

/** Si el usuario es profesional en este negocio, su professional_profile (id + autonomía). Si no, null. */
export async function getOwnProfessionalProfile(supabase: SupabaseClient, businessId: string, userId: string) {
  const { data } = await supabase
    .from('business_memberships')
    .select('professional_profiles(id, has_autonomy)')
    .eq('business_id', businessId)
    .eq('user_id', userId)
    .eq('role', 'professional')
    .maybeSingle();

  const pp = (data?.professional_profiles ?? null) as unknown as { id: string; has_autonomy: boolean } | null;
  return pp;
}
