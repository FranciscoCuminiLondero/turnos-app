import type { APIRoute } from 'astro';
import { processPendingNotifications } from '../../../lib/notifications';

// Fase 7 (docs/MVP-PHASES.md): Vercel llama a este endpoint cada 5-10 min
// (ver vercel.json) con el header Authorization: Bearer <CRON_SECRET> que
// Vercel agrega automáticamente a partir de la env var del mismo nombre.
// Sin CRON_SECRET configurado (dev local) no exigimos el header, para poder
// probarlo a mano con curl.
export const GET: APIRoute = async (context) => {
  const secret = import.meta.env.CRON_SECRET;
  if (secret) {
    const auth = context.request.headers.get('authorization');
    if (auth !== `Bearer ${secret}`) {
      return new Response('No autorizado', { status: 401 });
    }
  }

  const result = await processPendingNotifications();
  return new Response(JSON.stringify(result), { status: 200, headers: { 'content-type': 'application/json' } });
};
