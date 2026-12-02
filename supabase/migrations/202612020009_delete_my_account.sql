-- Members can delete their own account. The app first marks every image for removal and
-- deletes the files through Storage, then removes the account; prompts, images, membership
-- and invite attempts go with it through their foreign keys. Admin accounts cannot leave.
create function public.begin_account_deletion()
returns table (file_key text, thumb_key text)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  if exists (select 1 from public.studio_admins a where a.user_id = auth.uid()) then
    raise exception using errcode = 'PT422', message = 'admin_cannot_leave';
  end if;
  return query
    update public.images i set storage_state = 'deleting', deleting = true
    where i.user_id = auth.uid() and i.storage_state is not null
    returning i.file_key, i.thumb_key;
end;
$$;

create function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise insufficient_privilege; end if;
  if exists (select 1 from public.studio_admins a where a.user_id = me) then
    raise exception using errcode = 'PT422', message = 'admin_cannot_leave';
  end if;
  -- Refuse while any image file is still stored, so nothing is left behind in Storage.
  if exists (
    select 1 from storage.objects o join public.images i on o.name in (i.file_key, i.thumb_key)
    where i.user_id = me and o.bucket_id = 'my-studio-images'
  ) then
    raise exception using errcode = 'PT409', message = 'account_files_remaining';
  end if;
  delete from auth.users where id = me;
end;
$$;

revoke all on function public.begin_account_deletion(), public.delete_my_account()
  from public, anon, authenticated;
grant execute on function public.begin_account_deletion(), public.delete_my_account()
  to authenticated;
