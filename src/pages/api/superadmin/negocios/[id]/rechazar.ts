import type { APIRoute } from 'astro';
import { createSupabaseAdminClient } from '../../../../../lib/supabase/server';
import { avisarAlNegocio } from '../../../../../lib/avisos-negocio';

// Fase 12: rechaza un negocio pendiente — pasa a 'suspended' (reversible:
// el superadmin puede reactivarlo después desde el mismo panel si fue un
// error, en vez de perder los datos cargados).
export const POST: APIRoute = async (context) => {
  const { profile } = context.locals;
  if (!profile?.is_super_admin) return new Response('No autorizado', { status: 403 });

  const businessId = context.params.id!;
  const admin = createSupabaseAdminClient();

  const { data: business } = await admin.from('businesses').select('status, name, slug').eq('id', businessId).maybeSingle();
  if (!business) return new Response('Negocio no encontrado', { status: 404 });
  if (business.status !== 'pending') {
    return context.redirect('/superadmin/negocios?error=' + encodeURIComponent('Ese negocio no está pendiente de aprobación'));
  }

  await admin.from('businesses').update({ status: 'suspended' }).eq('id', businessId);

  await avisarAlNegocio({
    businessId,
    soloDuenos: true,
    templateKey: 'negocio_rechazado',
    subject: `No pudimos aprobar ${business.name}`,
    body: `Revisamos ${business.name} y por ahora no lo pudimos aprobar. Si creés que es un error, escribinos y lo revisamos de nuevo.`,
  });

  return context.redirect('/superadmin/negocios');
};
