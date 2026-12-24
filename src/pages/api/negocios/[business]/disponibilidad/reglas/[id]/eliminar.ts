import type { APIRoute } from 'astro';
import { getBusinessContext, hasRole } from '../../../../../../../lib/business';
import { canManageAvailability } from '../../../../../../../lib/availability-access';
import { volverAlPanel } from '../../../../../../../lib/panel';

export const POST: APIRoute = async (context) => {
  const slug = context.params.business!;
  const ruleId = context.params.id!;
  const { supabase, user } = context.locals;
  if (!user) return context.redirect(`/login?next=/admin/${slug}`);

  const { business, membership } = await getBusinessContext(supabase, slug, user.id);
  if (!business) return new Response('Negocio no encontrado', { status: 404 });
  const isAdmin = hasRole(membership, ['owner', 'admin']);

  const { data: rule } = await supabase
    .from('availability_rules')
    .select('id, professional_id, professional_profiles!inner(has_autonomy, business_membership_id, business_memberships!inner(business_id, user_id))')
    .eq('id', ruleId)
    .eq('professional_profiles.business_memberships.business_id', business.id)
    .maybeSingle();

  if (!rule) return new Response('Regla no encontrada', { status: 404 });

  const prof = rule.professional_profiles as unknown as {
    has_autonomy: boolean;
    business_membership_id: string;
    business_memberships: { business_id: string; user_id: string };
  };

  if (!canManageAvailability({ has_autonomy: prof.has_autonomy, business_memberships: prof.business_memberships }, user.id, isAdmin)) {
    return new Response('No autorizado', { status: 403 });
  }

  await supabase.from('availability_rules').delete().eq('id', ruleId);

  return volverAlPanel(context, slug, 'equipo');
};
