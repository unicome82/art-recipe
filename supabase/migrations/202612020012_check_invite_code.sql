-- Lets the sign-in page check an invite link before showing sign-up, even signed out.
-- It only answers yes or no for one code, never lists codes.
create function public.invite_code_valid(entered_code text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.invite_codes c
    where c.code = pg_catalog.upper(pg_catalog.btrim(coalesce(entered_code, '')))
      and c.stopped_at is null and c.used_count < c.max_uses
      and (c.expires_at is null or c.expires_at > now())
  );
$$;

revoke all on function public.invite_code_valid(text) from public;
grant execute on function public.invite_code_valid(text) to anon, authenticated;
