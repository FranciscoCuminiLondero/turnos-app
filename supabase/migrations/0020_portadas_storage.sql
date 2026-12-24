-- Fase 21 — Portadas de negocios en Supabase Storage.
-- Bucket público de lectura (las portadas se ven en la app sin sesión);
-- escritura solo para owner/admin del negocio, dentro de la carpeta
-- {business_id}/ de ese negocio.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portadas', 'portadas', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Devuelve el business_id de la carpeta, o null si el path no tiene un uuid
-- válido como primer segmento (así un path raro no rompe la policy con error).
create or replace function public.portada_business_id(p_name text)
returns uuid
language plpgsql
immutable
set search_path = public
as $$
begin
  return (storage.foldername(p_name))[1]::uuid;
exception when others then
  return null;
end;
$$;

drop policy if exists "portadas: owner/admin sube" on storage.objects;
create policy "portadas: owner/admin sube" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'portadas'
    and public.has_business_role(public.portada_business_id(name), array['owner', 'admin']::membership_role[])
  );

drop policy if exists "portadas: owner/admin actualiza" on storage.objects;
create policy "portadas: owner/admin actualiza" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'portadas'
    and public.has_business_role(public.portada_business_id(name), array['owner', 'admin']::membership_role[])
  );

drop policy if exists "portadas: owner/admin borra" on storage.objects;
create policy "portadas: owner/admin borra" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'portadas'
    and public.has_business_role(public.portada_business_id(name), array['owner', 'admin']::membership_role[])
  );

-- Para que el owner pueda listar/borrar sus archivos (delete necesita select).
drop policy if exists "portadas: owner/admin ve sus archivos" on storage.objects;
create policy "portadas: owner/admin ve sus archivos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'portadas'
    and public.has_business_role(public.portada_business_id(name), array['owner', 'admin']::membership_role[])
  );
