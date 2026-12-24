import type { APIRoute } from 'astro';
import { createSupabaseServerClient } from '../../../lib/supabase/server';

export const POST: APIRoute = async (context) => {
  const supabase = createSupabaseServerClient(context.cookies, context.request.headers);
  await supabase.auth.signOut();
  return context.redirect('/');
};
