import type { APIContext } from 'astro';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getBusinessContext, hasRole } from './business';

/**
 * Acceso a una página del panel: negocio + membresía del usuario.
 * - 'no-existe' / 'sin-acceso' para responder 404 / 403.
 * - esAdmin: owner o admin (los profesionales ven solo su agenda y horario).
 */
export async function accesoPanel(supabase: SupabaseClient, slug: string, userId: string | undefined) {
  const { business, membership } = await getBusinessContext(supabase, slug, userId);
  if (!business) return { estado: 'no-existe' as const };
  if (!hasRole(membership, ['owner', 'admin', 'professional'])) return { estado: 'sin-acceso' as const };
  return { estado: 'ok' as const, business, membership: membership!, esAdmin: hasRole(membership, ['owner', 'admin']) };
}

// Panel del negocio (Fase 22): una página por sección.
export type SeccionPanel = 'agenda' | 'servicios' | 'equipo' | 'negocio';

export function rutaPanel(slug: string, seccion: SeccionPanel): string {
  return seccion === 'agenda' ? `/admin/${slug}` : `/admin/${slug}/${seccion}`;
}

/**
 * Redirige de vuelta a la pantalla del panel desde donde se envió el
 * formulario (por el Referer, solo si es del mismo panel y mismo origen),
 * así por ejemplo la agenda vuelve al mismo día. Si no se puede saber, va a
 * la sección indicada. Agrega ?error= u ?ok= si se pasan.
 */
export function volverAlPanel(
  context: APIContext,
  slug: string,
  seccion: SeccionPanel,
  mensaje: { error?: string; ok?: string } = {}
) {
  let destino = new URL(rutaPanel(slug, seccion), context.url.origin);
  const referer = context.request.headers.get('referer');
  if (referer) {
    try {
      const r = new URL(referer);
      const base = `/admin/${slug}`;
      if (r.origin === context.url.origin && (r.pathname === base || r.pathname.startsWith(`${base}/`))) destino = r;
    } catch {
      /* referer inválido: se usa la sección por defecto */
    }
  }
  destino.searchParams.delete('error');
  destino.searchParams.delete('ok');
  if (mensaje.error) destino.searchParams.set('error', mensaje.error);
  if (mensaje.ok) destino.searchParams.set('ok', mensaje.ok);
  return context.redirect(destino.pathname + destino.search);
}
