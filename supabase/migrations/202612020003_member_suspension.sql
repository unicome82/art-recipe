-- The admin can stop (suspend) and resume member accounts.
-- A suspended account keeps its data but cannot save prompts or upload images,
-- and an invite code cannot lift the suspension.
alter table public.studio_members add column suspended_at timestamptz;

create or replace function public.is_studio_member()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.studio_members m where m.user_id = auth.uid() and m.suspended_at is null
  );
$$;

-- member, suspended or guest, so the sign-in screen can explain a suspension.
create function public.studio_membership()
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select case when m.suspended_at is null then 'member' else 'suspended' end
     from public.studio_members m where m.user_id = auth.uid()),
    'guest'
  );
$$;

create or replace function public.require_studio_member()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.studio_members m where m.user_id = new.user_id and m.suspended_at is null
  ) then
    raise exception using errcode = 'PT403', message = 'invite_required';
  end if;
  return new;
end;
$$;

-- Returns joined, member, suspended, invalid or limited; failed attempts are recorded, so it never raises.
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
  if not found or matched.used_count >= matched.max_uses
    or (matched.expires_at is not null and matched.expires_at <= now()) then
    insert into public.invite_attempts (user_id) values (member_id);
    return 'invalid';
  end if;
  update public.invite_codes set used_count = used_count + 1 where code = matched.code;
  insert into public.studio_members (user_id, invite_code) values (member_id, matched.code);
  return 'joined';
end;
$$;

drop function if exists public.list_studio_members();
create function public.list_studio_members()
returns table (
  user_id uuid, email text, joined_at timestamptz, invite_code text, suspended_at timestamptz,
  is_admin boolean
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_studio_admin();
  return query
    select m.user_id, u.email::text, m.joined_at, m.invite_code, m.suspended_at,
      exists (select 1 from public.studio_admins a where a.user_id = m.user_id)
    from public.studio_members m join auth.users u on u.id = m.user_id
    order by m.joined_at desc, u.email;
end;
$$;

-- Admin accounts cannot be suspended, so the admin never locks themselves out.
create function public.set_member_suspended(target uuid, suspend boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_studio_admin();
  if exists (select 1 from public.studio_admins a where a.user_id = target) then
    raise exception using errcode = 'PT422', message = 'admin_cannot_be_suspended';
  end if;
  update public.studio_members
  set suspended_at = case when suspend then coalesce(suspended_at, now()) end
  where user_id = target;
end;
$$;

revoke all on function public.studio_membership(), public.list_studio_members(),
  public.set_member_suspended(uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.studio_membership(), public.list_studio_members(),
  public.set_member_suspended(uuid, boolean)
  to authenticated;
