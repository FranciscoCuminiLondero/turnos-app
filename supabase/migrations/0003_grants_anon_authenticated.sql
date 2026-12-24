-- BUG CRÍTICO encontrado al testear la Fase 1 (ver docs/MVP-PHASES.md): la
-- migración 0001 habilitó RLS en todas las tablas pero nunca otorgó los
-- GRANT de tabla (SELECT/INSERT/UPDATE/DELETE) a los roles `anon` y
-- `authenticated`. Postgres evalúa los privilegios de GRANT ANTES que las
-- políticas de RLS: sin esto, cualquier query de la app fallaba con
-- "permission denied" sin importar lo que dijeran las políticas.
--
-- Esto es seguro de aplicar así de amplio porque RLS sigue siendo la
-- barrera real fila por fila — el GRANT solo habilita "intentar", las
-- políticas ya creadas en 0001 deciden qué fila se ve o se modifica.
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

alter default privileges in schema public
  grant select, insert, update, delete on tables to anon, authenticated;
alter default privileges in schema public
  grant usage, select on sequences to anon, authenticated;
