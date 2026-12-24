-- El rol service_role (cliente admin del backend: superadmin, cron,
-- notificaciones, rate limiting, invitaciones) no tenía SELECT/INSERT/
-- UPDATE/DELETE sobre las tablas de public, solo REFERENCES/TRIGGER/
-- TRUNCATE. Todo lo que el servidor hace con la service role key fallaba
-- con "permission denied". No se detectó antes porque los tests SQL
-- corrían como postgres.

grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Tablas, secuencias y funciones futuras creadas por postgres (migraciones).
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to service_role;
alter default privileges for role postgres in schema public
  grant usage, select on sequences to service_role;
alter default privileges for role postgres in schema public
  grant execute on functions to service_role;
