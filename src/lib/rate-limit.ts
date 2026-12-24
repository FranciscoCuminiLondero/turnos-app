import { createSupabaseAdminClient } from './supabase/server';

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

/**
 * Rate limiting simple basado en una tabla (sin Redis/Upstash disponible en
 * este entorno). Cuenta "golpes" para una clave dentro de una ventana
 * deslizante de `windowSeconds`, y si está por debajo del límite, registra
 * uno nuevo. Pensado para usarse desde endpoints públicos sensibles
 * (reserva, registro, login), siempre con el cliente admin (service role):
 * la tabla no tiene policies RLS para anon/authenticated.
 */
export async function checkRateLimit(
  key: string,
  maxHits: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const admin = createSupabaseAdminClient();
  const windowStart = new Date(Date.now() - windowSeconds * 1000).toISOString();

  const { count, error } = await admin
    .from('rate_limit_hits')
    .select('*', { count: 'exact', head: true })
    .eq('key', key)
    .gte('created_at', windowStart);

  if (error) {
    // Si la tabla de rate limiting falla por algún motivo, no bloqueamos al
    // usuario legítimo: fail-open. El límite es una defensa adicional, no la
    // única barrera (los endpoints igual validan datos y usan RLS/RPCs).
    return { allowed: true, remaining: maxHits, retryAfterSeconds: 0 };
  }

  const hits = count ?? 0;
  if (hits >= maxHits) {
    return { allowed: false, remaining: 0, retryAfterSeconds: windowSeconds };
  }

  await admin.from('rate_limit_hits').insert({ key });

  // Limpieza oportunística: ~1% de las veces, borra golpes viejos para que
  // la tabla no crezca sin límite entre corridas del cron horario.
  if (Math.random() < 0.01) {
    await admin.rpc('cleanup_rate_limit_hits', { p_older_than_minutes: 180 });
  }

  return { allowed: true, remaining: maxHits - hits - 1, retryAfterSeconds: 0 };
}

/** Extrae la IP del cliente desde el request, con fallback a x-forwarded-for. */
export function getClientIp(context: { clientAddress?: string; request: Request }): string {
  try {
    if (context.clientAddress) return context.clientAddress;
  } catch {
    // Astro puede tirar si el adapter no soporta clientAddress (p.ej. en dev sin proxy).
  }
  const forwarded = context.request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return 'desconocida';
}
