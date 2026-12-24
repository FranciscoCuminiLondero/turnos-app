import type { APIRoute } from 'astro';
import { createSupabaseAdminClient } from '../../../../../lib/supabase/server';
import { avisarAlNegocio } from '../../../../../lib/avisos-negocio';

// Fase 12: aprueba un negocio pendiente — pasa a 'active' y su página
// pública queda visible/reservable. El middleware ya bloquea /superadmin/*
// a quien no es super admin, pero repetimos el chequeo acá por las dudas.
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

  await admin.from('businesses').update({ status: 'active' }).eq('id', businessId);

  await avisarAlNegocio({
    businessId,
    soloDuenos: true,
    templateKey: 'negocio_aprobado',
    subject: `¡${business.name} ya está en Tu Turno!`,
    body: `Aprobamos ${business.name}: ya aparece en la app y los clientes pueden reservar. Revisá que tengas servicios, equipo y horarios cargados: ${new URL(`/admin/${business.slug}`, context.url.origin)}`,
  });

  return context.redirect('/superadmin/negocios');
};
