import type { APIRoute } from 'astro';
import { getBusinessContext, hasRole } from '../../../../../../lib/business';
import { volverAlPanel } from '../../../../../../lib/panel';

export const POST: APIRoute = async (context) => {
  const slug = context.params.business!;
  const serviceId = context.params.id!;
  const { supabase, user } = context.locals;
  if (!user) return context.redirect(`/login?next=/admin/${slug}`);

  const { business, membership } = await getBusinessContext(supabase, slug, user.id);
  if (!business || !hasRole(membership, ['owner', 'admin'])) {
    return new Response('No autorizado', { status: 403 });
  }

  const { data: service } = await supabase
    .from('services')
    .select('id, is_active')
    .eq('id', serviceId)
    .eq('business_id', business.id)
    .maybeSingle();

  if (!service) return new Response('Servicio no encontrado', { status: 404 });

  await supabase.from('services').update({ is_active: !service.is_active }).eq('id', serviceId);

  return volverAlPanel(context, slug, 'servicios');
};
