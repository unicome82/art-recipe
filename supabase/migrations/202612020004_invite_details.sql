-- Invite dialog details: stopped codes, a cap of 20 invited members (admins not counted), and usage.
-- Keep the cap in sync with memberLimit in src/utils/invite.ts.
alter table public.invite_codes add column stopped_at timestamptz;

-- Stopping also expires the code, so older clients and redemption treat it as closed.
create or replace function public.stop_invite_code(target text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_studio_admin();
  update public.invite_codes
  set stopped_at = now(),
    expires_at = case when expires_at is null or expires_at > now() then now() else expires_at end
  where code = target and stopped_at is null;
end;
$$;

drop function if exists public.list_invite_codes();
create function public.list_invite_codes()
returns table (
  code text, max_uses integer, used_count integer, expires_at timestamptz, note text,
  created_at timestamptz, stopped_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_studio_admin();
  return query
    select c.code, c.max_uses, c.used_count, c.expires_at, c.note, c.created_at, c.stopped_at
    from public.invite_codes c order by c.created_at desc, c.code;
end;
$$;

drop function if exists public.list_studio_members();
create function public.list_studio_members()
returns table (
  user_id uuid, email text, joined_at timestamptz, invite_code text, suspended_at timestamptz,
  is_admin boolean, image_count bigint, prompt_count bigint, last_sign_in_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_studio_admin();
  return query
    select m.user_id, u.email::text, m.joined_at, m.invite_code, m.suspended_at,
      exists (select 1 from public.studio_admins a where a.user_id = m.user_id),
      (select count(*) from public.images i where i.user_id = m.user_id and i.storage_state = 'ready'),
      (select count(*) from public.prompts p where p.user_id = m.user_id),
      u.last_sign_in_at
    from public.studio_members m join auth.users u on u.id = m.user_id
    order by m.joined_at desc, u.email;
end;
$$;

-- Returns joined, member, suspended, full, invalid or limited; it never raises for a bad code.
create or replace function public.redeem_invite_code(entered_code text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  member_id uuid := auth.uid();
  entered text := pg_catalog.upper(pg_catalog.btrim(coalesce(entered_code, '')));
  matched public.invite_codes%rowtype;
  suspended timestamptz;
begin
  if member_id is null then raise insufficient_privilege; end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('my-studio-invite:' || member_id::text, 0)
  );
  select m.suspended_at into suspended from public.studio_members m where m.user_id = member_id;
  if found then
    return case when suspended is null then 'member' else 'suspended' end;
  end if;
  if (
    select count(*) from public.invite_attempts a
    where a.user_id = member_id and a.attempted_at > now() - interval '1 hour'
  ) >= 10 then
    return 'limited';
  end if;
  select * into matched from public.invite_codes c where c.code = entered for update;
  if not found or matched.stopped_at is not null or matched.used_count >= matched.max_uses
    or (matched.expires_at is not null and matched.expires_at <= now()) then
    insert into public.invite_attempts (user_id) values (member_id);
    return 'invalid';
  end if;
  -- One lock for every sign-up keeps the member cap exact when people join at once.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('my-studio-members', 0));
  if (
    select count(*) from public.studio_members m
    where not exists (select 1 from public.studio_admins a where a.user_id = m.user_id)
  ) >= 20 then
    return 'full';
  end if;
  update public.invite_codes set used_count = used_count + 1 where code = matched.code;
  insert into public.studio_members (user_id, invite_code) values (member_id, matched.code);
  return 'joined';
end;
$$;

revoke all on function public.list_invite_codes(), public.list_studio_members()
  from public, anon, authenticated;
grant execute on function public.list_invite_codes(), public.list_studio_members()
  to authenticated;
