import type { APIRoute } from 'astro';
import { createSupabaseAdminClient } from '../../../../../lib/supabase/server';

// Fase 9: el middleware ya bloquea /superadmin/* a quien no es super admin,
// pero este endpoint vive bajo /api/, así que repetimos el chequeo acá —
// nunca de más en el panel con más poder del sistema.
export const POST: APIRoute = async (context) => {
  const { profile } = context.locals;
  if (!profile?.is_super_admin) return new Response('No autorizado', { status: 403 });

  const businessId = context.params.id!;
  const admin = createSupabaseAdminClient();

  const { data: business } = await admin.from('businesses').select('status').eq('id', businessId).maybeSingle();
  if (!business) return new Response('Negocio no encontrado', { status: 404 });

  const nuevoEstado = business.status === 'active' ? 'suspended' : 'active';
  await admin.from('businesses').update({ status: nuevoEstado }).eq('id', businessId);

  return context.redirect('/superadmin/negocios');
};
