-- Another member's image settings (and so its prompt) are for signed-in visitors only;
-- signed-out visitors see the image, its name and the filter tags from the gallery list.
create or replace function public.public_image_snapshot(image_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select i.prompt_snapshot from public.images i
  where auth.uid() is not null and i.id = image_id and i.visibility = 'public'
    and i.storage_state = 'ready' and not i.deleting;
$$;

revoke all on function public.public_image_snapshot(uuid) from public, anon, authenticated;
grant execute on function public.public_image_snapshot(uuid) to authenticated;
