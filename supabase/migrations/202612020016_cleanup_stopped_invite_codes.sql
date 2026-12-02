-- The daily cleanup also removes stopped invite codes that no current member joined with;
-- the invite manager no longer shows them. Codes in use stay.
create or replace function public.cleanup_unjoined_accounts()
returns integer language plpgsql security definer set search_path = '' as $$
declare removed integer;
begin
  delete from auth.users u
  where u.created_at < now() - interval '24 hours'
    and not exists (select 1 from public.studio_members m where m.user_id = u.id)
    and not exists (select 1 from public.studio_admins a where a.user_id = u.id);
  get diagnostics removed = row_count;

  delete from public.invite_codes c
  where c.stopped_at is not null
    and not exists (select 1 from public.studio_members m where m.invite_code = c.code);

  return removed;
end;
$$;

revoke all on function public.cleanup_unjoined_accounts() from public, anon, authenticated;
