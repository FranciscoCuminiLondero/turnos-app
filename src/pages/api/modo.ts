import type { APIRoute } from 'astro';
import { activarModoCliente, salirDeModoCliente } from '../../lib/modo';

// Cambia entre "modo negocio" (panel) y "modo cliente" (la app para reservar).
//   /api/modo?a=cliente              → app de cliente
//   /api/modo?a=negocio&negocio=slug → panel de ese negocio
// Solo guarda una preferencia de vista en una cookie: no da ni quita permisos
// (el panel sigue validando la membresía en cada página).
export const GET: APIRoute = async (context) => {
  const a = context.url.searchParams.get('a');

  if (a === 'cliente') {
    activarModoCliente(context.cookies);
    return context.redirect('/');
  }

  salirDeModoCliente(context.cookies);
  const slug = context.url.searchParams.get('negocio') ?? '';
  return context.redirect(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) ? `/admin/${slug}` : '/');
};
