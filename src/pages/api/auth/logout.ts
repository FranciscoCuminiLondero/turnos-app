import type { APIRoute } from 'astro';
import { createSupabaseServerClient } from '../../../lib/supabase/server';
import { salirDeModoCliente } from '../../../lib/modo';

export const POST: APIRoute = async (context) => {
  const supabase = createSupabaseServerClient(context.cookies, context.request.headers);
  await supabase.auth.signOut();
  salirDeModoCliente(context.cookies);
  return context.redirect('/');
};
