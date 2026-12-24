-- Fase 10 (Hardening): resolver el advisory de seguridad "extension_in_public".
-- btree_gist vivía en el esquema public (default de Supabase). Lo movemos a
-- extensions, que ya forma parte del search_path por defecto (public, extensions),
-- por lo que el exclusion constraint de bookings (que usa operadores gist por OID,
-- no por nombre calificado por esquema) sigue funcionando sin cambios.
-- Nota: este alter ya fue aplicado directamente en la base de Volk antes de crear
-- este archivo; se deja documentado aquí como fuente de verdad del esquema.
alter extension btree_gist set schema extensions;
