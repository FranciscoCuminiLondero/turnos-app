// Entrada según el tipo de usuario. Quien es parte de un negocio (dueño,
// admin o profesional) entra directo a la agenda de su panel; puede pasar a
// "modo cliente" para reservar algo para sí, y eso se recuerda en una cookie
// hasta que vuelva al panel o cierre sesión.
import type { AstroCookies } from 'astro';
import type { SupabaseClient } from '@supabase/supabase-js';

export const COOKIE_MODO = 'tt-modo';

export function enModoCliente(cookies: AstroCookies): boolean {
  return cookies.get(COOKIE_MODO)?.value === 'cliente';
}

export function activarModoCliente(cookies: AstroCookies) {
  cookies.set(COOKIE_MODO, 'cliente', { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax', httpOnly: true, secure: import.meta.env.PROD });
}

export function salirDeModoCliente(cookies: AstroCookies) {
  cookies.delete(COOKIE_MODO, { path: '/' });
}

/**
 * Panel principal del usuario: el de su primer negocio activo como owner o
 * admin, si no el primero donde es profesional. null si no es parte de
 * ningún negocio (es solo cliente).
 */
export async function panelPrincipal(supabase: SupabaseClient, userId: string): Promise<string | null> {
  const { data } = await supabase
    .from('business_memberships')
    .select('role, created_at, businesses(slug)')
    .eq('user_id', userId)
    .eq('status', 'active')
    .order('created_at', { ascending: true });

  const prioridad = (rol: string) => (rol === 'owner' ? 0 : rol === 'admin' ? 1 : 2);
  const elegido = (data ?? [])
    .filter((m) => (m.businesses as unknown as { slug: string } | null)?.slug)
    .sort((a, b) => prioridad(a.role) - prioridad(b.role))[0];

  const slug = (elegido?.businesses as unknown as { slug: string } | undefined)?.slug;
  return slug ? `/admin/${slug}` : null;
}

/**
 * Destino interno seguro para redirigir después de login/registro: solo
 * rutas del propio sitio. "//otro-sitio.com" o "/\\otro-sitio.com" empiezan
 * con "/" pero el navegador los trata como otro dominio.
 */
export function destinoSeguro(next: string | null | undefined): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null;
  return next;
}
