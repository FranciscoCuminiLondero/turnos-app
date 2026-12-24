import type { APIRoute } from 'astro';
import { createSupabaseAdminClient } from '../../../../../lib/supabase/server';

// Fase 12: aprueba un negocio pendiente — pasa a 'active' y su página
// pública queda visible/reservable. El middleware ya bloquea /superadmin/*
// a quien no es super admin, pero repetimos el chequeo acá por las dudas.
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

  await admin.from('businesses').update({ status: 'active' }).eq('id', businessId);

  return context.redirect('/superadmin/negocios');
};
