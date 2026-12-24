import type { APIRoute } from 'astro';
import { createSupabaseAdminClient } from '../../../lib/supabase/server';

// Fase 8 (docs/MVP-PHASES.md): corre cada hora (ver vercel.json) y baja a
// 'gratis' cualquier negocio cuyo trial o período de gracia venció sin pago,
// desactivando profesionales excedentes. Mismo patrón de protección que
// /api/cron/notificaciones.
export const GET: APIRoute = async (context) => {
  const secret = import.meta.env.CRON_SECRET;
  if (secret) {
    const auth = context.request.headers.get('authorization');
    if (auth !== `Bearer ${secret}`) {
      return new Response('No autorizado', { status: 401 });
    }
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc('downgrade_expired_subscriptions');

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  // Fase 10: aprovecha esta misma corrida horaria para podar golpes viejos de
  // rate_limit_hits (además de la limpieza oportunística en checkRateLimit).
  await admin.rpc('cleanup_rate_limit_hits', { p_older_than_minutes: 180 });

  return new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
};
