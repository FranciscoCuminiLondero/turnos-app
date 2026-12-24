// Clientes de Supabase para uso exclusivo del servidor (páginas .astro,
// endpoints de API, middleware). Nunca importar desde un componente que
// se hidrata en el browser.
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import type { AstroCookies } from 'astro';

/**
 * Cliente "como el usuario logueado": respeta RLS siempre. Es el que se
 * debe usar para prácticamente todas las lecturas/escrituras de negocio,
 * porque deja que la base de datos sea la última línea de defensa del
 * aislamiento multi-tenant.
 */
export function createSupabaseServerClient(cookies: AstroCookies, headers: Headers) {
  return createServerClient(
    import.meta.env.PUBLIC_SUPABASE_URL,
    import.meta.env.PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return parseCookieHeader(headers.get('cookie') ?? '');
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookies.set(name, value, options);
          });
        },
      },
    }
  );
}

function parseCookieHeader(cookieHeader: string) {
  if (!cookieHeader) return [];
  return cookieHeader.split(';').map((cookie) => {
    const [name, ...rest] = cookie.trim().split('=');
    return { name, value: rest.join('=') };
  });
}

/**
 * Cliente con la service role key: ignora RLS por completo. Se usa SOLO
 * en rutas de servidor que ya validaron autorización a mano (ej.: aceptar
 * una invitación antes de tener sesión, webhooks de pago, el cron de
 * notificaciones). Cualquier uso nuevo de este cliente debe poder
 * justificar por qué RLS no alcanza para ese caso puntual.
 */
export function createSupabaseAdminClient() {
  return createClient(
    import.meta.env.PUBLIC_SUPABASE_URL,
    import.meta.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}
