import type { APIRoute } from 'astro';
import { getBusinessContext, hasRole } from '../../../../../../../lib/business';
import { volverAlPanel } from '../../../../../../../lib/panel';

export const POST: APIRoute = async (context) => {
  const slug = context.params.business!;
  const exceptionId = context.params.id!;
  const { supabase, user } = context.locals;
  if (!user) return context.redirect(`/login?next=/admin/${slug}`);

  const { business, membership } = await getBusinessContext(supabase, slug, user.id);
  if (!business || !hasRole(membership, ['owner', 'admin'])) {
    // Solo admin/owner puede borrar bloqueos ya creados (ver policy
    // "admin/owner gestiona excepciones" — un profesional con autonomía
    // puede crear los suyos pero no editarlos/borrarlos después).
    return new Response('No autorizado', { status: 403 });
  }

  await supabase.from('availability_exceptions').delete().eq('id', exceptionId).eq('business_id', business.id);

  return volverAlPanel(context, slug, 'equipo');
};
