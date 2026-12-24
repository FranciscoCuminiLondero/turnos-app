-- Fase 3 (docs/MVP-PHASES.md): aceptar una invitación a un negocio.
--
-- Mismo problema de huevo y gallina que create_business: la única policy de
-- INSERT en business_memberships exige ya ser owner/admin de ese negocio,
-- así que la persona invitada (que todavía no tiene membresía) no puede
-- crear su propia fila respetando RLS normal. Se resuelve como función
-- security definer que valida el token a mano antes de insertar nada.
create or replace function public.accept_invitation(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_token_hash text;
  v_invitation invitations;
  v_membership_id uuid;
  v_profile_email text;
  v_display_name text;
begin
  if auth.uid() is null then
    raise exception 'Debés estar logueado para aceptar la invitación' using errcode = '28000';
  end if;

  v_token_hash := encode(digest(p_token, 'sha256'), 'hex');

  select * into v_invitation
  from invitations
  where token_hash = v_token_hash
    and accepted_at is null
    and expires_at > now()
  limit 1;

  if v_invitation.id is null then
    raise exception 'La invitación no existe, ya fue usada o venció' using errcode = 'P0001';
  end if;

  select email, full_name into v_profile_email, v_display_name from profiles where id = auth.uid();

  if lower(v_profile_email) is distinct from lower(v_invitation.email) then
    raise exception 'Esta invitación es para % — iniciá sesión con ese email', v_invitation.email
      using errcode = 'P0001';
  end if;

  if exists (
    select 1 from business_memberships
    where business_id = v_invitation.business_id and user_id = auth.uid()
  ) then
    raise exception 'Ya formás parte de este negocio' using errcode = 'P0001';
  end if;

  insert into business_memberships (business_id, user_id, role, status)
  values (v_invitation.business_id, auth.uid(), v_invitation.role, 'active')
  returning id into v_membership_id;

  if v_invitation.role = 'professional' then
    insert into professional_profiles (business_membership_id, display_name)
    values (v_membership_id, coalesce(v_display_name, v_profile_email));
  end if;

  update invitations set accepted_at = now() where id = v_invitation.id;

  return jsonb_build_object(
    'business_id', v_invitation.business_id,
    'role', v_invitation.role,
    'membership_id', v_membership_id
  );
end;
$$;

grant execute on function public.accept_invitation(text) to authenticated;
