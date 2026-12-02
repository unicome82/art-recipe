-- The admin can stop the account that uploaded an image straight from the image detail.
-- Public images do not expose their owner, so the server looks the owner up here.
create function public.admin_suspend_image_owner(image_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare owner_id uuid;
begin
  perform public.require_studio_admin();
  select i.user_id into owner_id from public.images i where i.id = image_id;
  if not found then
    raise exception using errcode = 'PT404', message = 'image_not_found';
  end if;
  -- set_member_suspended refuses admins and hides the owner's public images.
  perform public.set_member_suspended(owner_id, true);
  return (select u.email::text from auth.users u where u.id = owner_id);
end;
$$;

revoke all on function public.admin_suspend_image_owner(uuid) from public, anon, authenticated;
grant execute on function public.admin_suspend_image_owner(uuid) to authenticated;
