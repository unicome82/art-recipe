alter table public.images drop constraint images_visibility_check;
alter table public.images add constraint images_visibility_check
  check (visibility in ('private', 'public'));

grant select (visibility, prompt_id) on public.images to authenticated;

-- Keep the six-argument upload RPC and the database default private for older clients.
create function public.begin_image_upload(
  image_id uuid, linked_prompt uuid, image_width integer, image_height integer,
  image_bytes bigint, original_name text, image_visibility text
)
returns text language plpgsql security definer set search_path = '' as $$
declare
  state text;
begin
  if image_visibility is null or image_visibility not in ('private', 'public') then
    raise exception using errcode = 'PT422', message = 'invalid_image_visibility';
  end if;
  state := public.begin_image_upload(
    image_id, linked_prompt, image_width, image_height, image_bytes, original_name
  );
  if state = 'pending' then
    update public.images set visibility = image_visibility
    where id = image_id and user_id = auth.uid() and storage_state = 'pending';
  end if;
  return state;
end;
$$;

drop trigger validate_studio_image_name on public.images;
create trigger validate_studio_image_name before insert or update of file_name on public.images
  for each row execute function public.validate_studio_image_name();

create function public.update_studio_image(image_id uuid, display_name text, image_visibility text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('my-studio-images:' || auth.uid()::text, 0)
  );
  update public.images set file_name = display_name, visibility = image_visibility
  where id = image_id and user_id = auth.uid() and storage_state = 'ready' and not deleting;
  return found;
end;
$$;

create index studio_images_public_feed on public.images (created_at desc, id desc)
  where visibility = 'public' and storage_state = 'ready' and not deleting;

create function public.list_studio_images(
  before_created_at timestamptz default null, before_id uuid default null, only_ids uuid[] default null
)
returns table (id uuid, file_name text, width integer, height integer, bytes bigint, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, i.file_name, i.width, i.height, i.bytes, i.created_at
  from public.images i
  where i.visibility = 'public' and i.storage_state = 'ready' and not i.deleting
    and (only_ids is null or i.id = any(only_ids))
    and (before_created_at is null or (i.created_at, i.id) < (before_created_at, before_id))
  order by i.created_at desc, i.id desc
  limit 49;
$$;

revoke all on function public.begin_image_upload(uuid, uuid, integer, integer, bigint, text, text),
  public.update_studio_image(uuid, text, text), public.list_studio_images(timestamptz, uuid, uuid[])
  from public, anon, authenticated;
grant execute on function public.begin_image_upload(uuid, uuid, integer, integer, bigint, text, text),
  public.update_studio_image(uuid, text, text) to authenticated;
grant execute on function public.list_studio_images(timestamptz, uuid, uuid[]) to anon, authenticated;
