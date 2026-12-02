-- The detail of another member's public image shows its settings, prompt and tags, so anyone
-- can read the settings snapshot of a public image, one image at a time. Private and hidden
-- images, owners and the linked saved prompt stay out of it.
create function public.public_image_snapshot(image_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select i.prompt_snapshot from public.images i
  where i.id = image_id and i.visibility = 'public' and i.storage_state = 'ready'
    and not i.deleting;
$$;

revoke all on function public.public_image_snapshot(uuid) from public;
grant execute on function public.public_image_snapshot(uuid) to anon, authenticated;
