-- The admin can also delete a used invite code whose members have all left (deleted their
-- accounts), so codes that only point at departed members do not pile up.
create or replace function public.delete_invite_code(target text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_studio_admin();
  delete from public.invite_codes c
  where c.code = target and (c.stopped_at is not null or c.used_count > 0)
    and not exists (select 1 from public.studio_members m where m.invite_code = c.code);
  if not found then
    raise exception using errcode = 'PT409', message = 'invite_code_not_deletable';
  end if;
end;
$$;
