-- Admin moderation: hide or delete any image, and hide a member's public images while
-- their account is stopped. A hidden image is private and its owner cannot make it public.
alter table public.images
  add column hidden_at timestamptz,
  add column hidden_reason text check (hidden_reason in ('admin', 'suspended'));

create or replace function public.update_studio_image(
  image_id uuid, display_name text, image_visibility text
)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('my-studio-images:' || auth.uid()::text, 0)
  );
  update public.images set file_name = display_name,
    visibility = case when hidden_at is null then image_visibility else 'private' end
  where id = image_id and user_id = auth.uid() and storage_state = 'ready' and not deleting;
  return found;
end;
$$;

create function public.admin_hide_image(image_id uuid, hide boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_studio_admin();
  if hide then
    update public.images
    set hidden_at = now(), hidden_reason = 'admin', visibility = 'private'
    where id = image_id and hidden_at is null;
  else
    update public.images
    set hidden_at = null, hidden_reason = null, visibility = 'public'
    where id = image_id and hidden_at is not null;
  end if;
end;
$$;

create function public.list_hidden_images()
returns table (
  id uuid, file_name text, email text, hidden_at timestamptz, hidden_reason text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_studio_admin();
  return query
    select i.id, i.file_name, u.email::text, i.hidden_at, i.hidden_reason
    from public.images i join auth.users u on u.id = i.user_id
    where i.hidden_at is not null and not i.deleting
    order by i.hidden_at desc;
end;
$$;

-- Admin removal mirrors the owner's: mark the row, remove both files, then drop the row.
create function public.admin_begin_image_removal(image_id uuid)
returns table (file_key text, thumb_key text)
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_studio_admin();
  return query
    update public.images i set storage_state = 'deleting', deleting = true
    where i.id = image_id and i.storage_state is not null
    returning i.file_key, i.thumb_key;
end;
$$;

create function public.admin_finish_image_removal(image_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare img public.images%rowtype;
begin
  perform public.require_studio_admin();
  select * into img from public.images where id = image_id and storage_state = 'deleting' for update;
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

-- Lets the admin remove the files of an image that is being deleted, whoever owns it.
create function public.can_admin_remove_studio_image(object_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.studio_admins a where a.user_id = auth.uid())
    and exists (
      select 1 from public.images i
      where object_name in (i.file_key, i.thumb_key) and i.storage_state = 'deleting'
    );
$$;

create policy studio_images_admin_read on storage.objects for select to authenticated
  using (bucket_id = 'my-studio-images' and public.can_admin_remove_studio_image(name));
create policy studio_images_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'my-studio-images' and public.can_admin_remove_studio_image(name));

-- Stopping an account hides its public images; resuming shows the ones it hid again.
create or replace function public.set_member_suspended(target uuid, suspend boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_studio_admin();
  if exists (select 1 from public.studio_admins a where a.user_id = target) then
    raise exception using errcode = 'PT422', message = 'admin_cannot_be_suspended';
  end if;
  update public.studio_members
  set suspended_at = case when suspend then coalesce(suspended_at, now()) end
  where user_id = target;
  if suspend then
    update public.images
    set hidden_at = now(), hidden_reason = 'suspended', visibility = 'private'
    where user_id = target and visibility = 'public' and hidden_at is null;
  else
    update public.images
    set hidden_at = null, hidden_reason = null, visibility = 'public'
    where user_id = target and hidden_reason = 'suspended';
  end if;
end;
$$;

revoke all on function public.admin_hide_image(uuid, boolean), public.list_hidden_images(),
  public.admin_begin_image_removal(uuid), public.admin_finish_image_removal(uuid),
  public.can_admin_remove_studio_image(text)
  from public, anon, authenticated;
grant execute on function public.admin_hide_image(uuid, boolean), public.list_hidden_images(),
  public.admin_begin_image_removal(uuid), public.admin_finish_image_removal(uuid),
  public.can_admin_remove_studio_image(text)
  to authenticated;
