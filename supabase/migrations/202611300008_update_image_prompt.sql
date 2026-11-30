create function public.update_studio_image_prompt(
  image_id uuid, display_name text, image_visibility text, linked_prompt uuid
)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  snapshot jsonb;
begin
  if owner_id is null then raise insufficient_privilege; end if;
  if not public.update_studio_image(image_id, display_name, image_visibility) then
    return false;
  end if;

  if linked_prompt is not null then
    select pg_catalog.jsonb_build_object(
      'version', 1, 'type', p.type, 'options', p.options,
      'subject', p.subject, 'typography', p.typography
    ) into snapshot
    from public.prompts p
    where p.id = linked_prompt and p.user_id = owner_id
    for key share;
    if not found then
      raise exception using errcode = 'PT404', message = 'upload_prompt_not_found';
    end if;
  end if;

  update public.images set prompt_id = linked_prompt, prompt_snapshot = snapshot
  where id = image_id and user_id = owner_id;
  return true;
end;
$$;

revoke all on function public.update_studio_image_prompt(uuid, text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.update_studio_image_prompt(uuid, text, text, uuid)
  to authenticated;
