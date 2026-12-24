import { defineMiddleware } from 'astro:middleware';
import { createSupabaseServerClient } from './lib/supabase/server';

// Rutas que no requieren sesión. Todo lo demás pasa por la verificación
// de usuario logueado; cada página/endpoint decide además qué rol necesita.
const PUBLIC_PREFIXES = [
  '/api/public',
  '/api/auth',
  '/api/mis-turnos/cancelar-token',
  '/api/cron',
  '/api/webhooks',
  '/login',
  '/registro',
  '/recuperar-contrasena',
  '/actualizar-contrasena',
  '/mis-turnos/cancelar',
  '/dev',
];

function isPublicRoute(pathname: string) {
  if (pathname === '/' || pathname.startsWith('/_') || pathname.startsWith('/assets')) return true;
  if (PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))) return true;
  // Páginas públicas de negocio: /{slug} y el flujo de reserva bajo /{slug}/reservar
  // No tienen prefijo propio porque el slug es dinámico; se detectan por
  // profundidad: un solo segmento, o dos con "reservar" al final.
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 1 && !['admin', 'pro', 'superadmin', 'mis-turnos', 'api'].includes(segments[0])) {
    return true;
  }
  if (segments.length === 2 && segments[1] === 'reservar') return true;
  return false;
}

export const onRequest = defineMiddleware(async (context, next) => {
  const supabase = createSupabaseServerClient(context.cookies, context.request.headers);
  context.locals.supabase = supabase;

  const {
    data: { session },
  } = await supabase.auth.getSession();
  context.locals.session = session;
  context.locals.user = session?.user ?? null;

  if (session?.user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, full_name, is_super_admin')
      .eq('id', session.user.id)
      .single();
    context.locals.profile = profile ?? null;
  } else {
    context.locals.profile = null;
  }

  const pathname = context.url.pathname;

  if (!isPublicRoute(pathname) && !session) {
    return context.redirect(`/login?next=${encodeURIComponent(pathname)}`);
  }

  if (pathname.startsWith('/superadmin') && !context.locals.profile?.is_super_admin) {
    return context.redirect('/');
  }

  return next();
});
