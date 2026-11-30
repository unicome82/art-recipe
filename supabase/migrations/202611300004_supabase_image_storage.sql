insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('my-studio-images', 'my-studio-images', false, 3145728, array['image/webp']);

alter table public.images add column storage_state text
  check (storage_state in ('pending', 'ready', 'deleting'));
grant select (storage_state) on public.images to authenticated;

create function public.begin_image_upload(
  image_id uuid, linked_prompt uuid, image_width integer, image_height integer,
  image_bytes bigint, original_name text
)
returns text language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  prefix text := owner_id::text || '/' || image_id::text || '/';
  state text;
begin
  if owner_id is null then raise insufficient_privilege; end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('my-studio-images:' || owner_id::text, 0)
  );
  select i.storage_state into state from public.images i
    where i.id = image_id and i.user_id = owner_id;
  if found then
    if state in ('pending', 'ready') then return state; end if;
    raise exception using errcode = 'PT409', message = 'image_upload_unavailable';
  end if;
  insert into public.images
    (id, user_id, prompt_id, width, height, bytes, file_name, file_key, thumb_key, storage_state)
  values
    (image_id, owner_id, linked_prompt, image_width, image_height, image_bytes, original_name,
     prefix || 'image.webp', prefix || 'thumb.webp', 'pending');
  return 'pending';
end;
$$;

create function public.finish_image_upload(image_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare img public.images%rowtype;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  select * into img from public.images where id = image_id and user_id = auth.uid() for update;
  if img.storage_state = 'ready' then return; end if;
  if img.storage_state is distinct from 'pending' or (
    select count(*) from storage.objects
    where bucket_id = 'my-studio-images' and name in (img.file_key, img.thumb_key)
  ) <> 2 then
    raise exception using errcode = 'PT409', message = 'image_upload_incomplete';
  end if;
  update public.images set storage_state = 'ready' where id = image_id;
end;
$$;

create function public.begin_image_removal(image_id uuid)
returns boolean language sql security definer set search_path = '' as $$
  with marked as (
    update public.images set storage_state = 'deleting', deleting = true
    where id = image_id and user_id = auth.uid() and storage_state is not null
    returning id
  ) select exists (select 1 from marked);
$$;

create function public.finish_image_removal(image_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare img public.images%rowtype;
begin
  select * into img from public.images
    where id = image_id and user_id = auth.uid() and storage_state = 'deleting' for update;
  if not found then return; end if;
  if exists (
    select 1 from storage.objects
    where bucket_id = 'my-studio-images' and name in (img.file_key, img.thumb_key)
  ) then
    raise exception using errcode = 'PT409', message = 'image_removal_incomplete';
  end if;
  delete from public.images where id = image_id;
end;
$$;

revoke all on function public.begin_image_upload(uuid, uuid, integer, integer, bigint, text),
  public.finish_image_upload(uuid), public.begin_image_removal(uuid), public.finish_image_removal(uuid)
  from public, anon, authenticated;
grant execute on function public.begin_image_upload(uuid, uuid, integer, integer, bigint, text),
  public.finish_image_upload(uuid), public.begin_image_removal(uuid), public.finish_image_removal(uuid)
  to authenticated;

-- Storage uses the reserved paths without exposing either key to direct table reads.
create function public.can_access_studio_image(object_name text, states text[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.images i
    where i.user_id = auth.uid() and object_name in (i.file_key, i.thumb_key)
      and i.storage_state = any(states)
  );
$$;
revoke all on function public.can_access_studio_image(text, text[]) from public, anon, authenticated;
grant execute on function public.can_access_studio_image(text, text[]) to authenticated;

create policy studio_images_read on storage.objects for select to authenticated
  using (bucket_id = 'my-studio-images' and
    public.can_access_studio_image(name, array['pending', 'ready', 'deleting']));
create policy studio_images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'my-studio-images' and
    public.can_access_studio_image(name, array['pending']));
create policy studio_images_update on storage.objects for update to authenticated
  using (bucket_id = 'my-studio-images' and public.can_access_studio_image(name, array['pending']))
  with check (bucket_id = 'my-studio-images' and public.can_access_studio_image(name, array['pending']));
create policy studio_images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'my-studio-images' and public.can_access_studio_image(name, array['deleting']));
