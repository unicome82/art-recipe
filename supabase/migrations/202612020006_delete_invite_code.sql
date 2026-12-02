-- The admin can delete a stopped invite code that nobody joined with.
create function public.delete_invite_code(target text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_studio_admin();
  delete from public.invite_codes c
  where c.code = target and c.stopped_at is not null
    and not exists (select 1 from public.studio_members m where m.invite_code = c.code);
  if not found then
    raise exception using errcode = 'PT409', message = 'invite_code_not_deletable';
  end if;
end;
$$;

revoke all on function public.delete_invite_code(text) from public, anon, authenticated;
grant execute on function public.delete_invite_code(text) to authenticated;
