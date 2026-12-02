-- Accounts that never redeemed an invite code hold no prompts or images, so they are removed:
-- right away when they sign out of the invite screen, and by a daily job once a day old.
-- The day of grace covers an email sign-up whose confirmation link is not opened yet.
-- Members (stopped ones included) and admins are never removed here.
create function public.delete_my_unjoined_account()
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise insufficient_privilege; end if;
  if exists (select 1 from public.studio_members m where m.user_id = me)
    or exists (select 1 from public.studio_admins a where a.user_id = me) then
    raise exception using errcode = 'PT422', message = 'account_has_joined';
  end if;
  delete from auth.users where id = me;
end;
$$;

revoke all on function public.delete_my_unjoined_account() from public, anon, authenticated;
grant execute on function public.delete_my_unjoined_account() to authenticated;

create function public.cleanup_unjoined_accounts()
returns integer language plpgsql security definer set search_path = '' as $$
declare removed integer;
begin
  delete from auth.users u
  where u.created_at < now() - interval '24 hours'
    and not exists (select 1 from public.studio_members m where m.user_id = u.id)
    and not exists (select 1 from public.studio_admins a where a.user_id = u.id);
  get diagnostics removed = row_count;
  return removed;
end;
$$;

revoke all on function public.cleanup_unjoined_accounts() from public, anon, authenticated;

-- Runs every day at 03:17 UTC. Scheduling again under the same name replaces the job.
create extension if not exists pg_cron;
select cron.schedule(
  'cleanup-unjoined-accounts',
  '17 3 * * *',
  'select public.cleanup_unjoined_accounts()'
);
