-- Email sign-up needs a valid invite code, checked by Supabase Auth before the account is
-- created, so no confirmation email goes to an address without an invite.
-- Enable it once: Authentication > Hooks > Before User Created > Postgres >
-- public.hook_require_invite_on_signup. Google sign-in passes here and meets the invite
-- screen after signing in instead.
create function public.hook_require_invite_on_signup(event jsonb)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  account jsonb := event -> 'user';
  provider text := coalesce(account -> 'app_metadata' ->> 'provider', 'email');
  entered text := pg_catalog.upper(pg_catalog.btrim(coalesce(
    account -> 'user_metadata' ->> 'invite_code',
    account -> 'raw_user_meta_data' ->> 'invite_code',
    ''
  )));
begin
  if provider <> 'email' then return '{}'::jsonb; end if;
  if exists (
    select 1 from public.invite_codes c
    where c.code = entered and c.stopped_at is null and c.used_count < c.max_uses
      and (c.expires_at is null or c.expires_at > now())
  ) then
    return '{}'::jsonb;
  end if;
  return pg_catalog.jsonb_build_object(
    'error', pg_catalog.jsonb_build_object('http_code', 403, 'message', 'invite_required')
  );
end;
$$;

revoke all on function public.hook_require_invite_on_signup(jsonb) from public, anon, authenticated;
grant execute on function public.hook_require_invite_on_signup(jsonb) to supabase_auth_admin;
