-- Hardening menor detectado por el advisor de seguridad de Supabase durante
-- la Fase 3: handle_new_user() y prevent_self_promotion_super_admin() son
-- funciones de trigger puras (usan NEW/OLD), nunca deberían llamarse como
-- RPC directo. Las ejecuta el trigger sin importar los GRANT del rol que
-- dispara el INSERT/UPDATE, así que revocar EXECUTE no rompe nada.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.prevent_self_promotion_super_admin() from public, anon, authenticated;
