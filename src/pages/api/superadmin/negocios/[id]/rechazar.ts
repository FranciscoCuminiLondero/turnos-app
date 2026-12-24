import type { APIRoute } from 'astro';
import { createSupabaseAdminClient } from '../../../../../lib/supabase/server';

// Fase 12: rechaza un negocio pendiente — pasa a 'suspended' (reversible:
// el superadmin puede reactivarlo después desde el mismo panel si fue un
// error, en vez de perder los datos cargados).
export const POST: APIRoute = async (context) => {
  const { profile } = context.locals;
  if (!profile?.is_super_admin) return new Response('No autorizado', { status: 403 });

  const businessId = context.params.id!;
  const admin = createSupabaseAdminClient();

  const { data: business } = await admin.from('businesses').select('status').eq('id', businessId).maybeSingle();
  if (!business) return new Response('Negocio no encontrado', { status: 404 });
  if (business.status !== 'pending') {
    return context.redirect('/superadmin/negocios?error=' + encodeURIComponent('Ese negocio no está pendiente de aprobación'));
  }

  await admin.from('businesses').update({ status: 'suspended' }).eq('id', businessId);

  return context.redirect('/superadmin/negocios');
};
