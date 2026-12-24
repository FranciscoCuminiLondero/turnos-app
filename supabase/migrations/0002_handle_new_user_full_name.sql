-- La migración 0001 crea el perfil al registrarse pero no copia el nombre
-- completo que se manda en auth.signUp({ options: { data: { full_name } } }).
-- Esta migración reemplaza la función para que sí lo haga.
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$ language plpgsql security definer set search_path = public;
