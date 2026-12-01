-- Invite-only membership: anyone can sign in, but only members can save prompts or images.
-- Issue codes in the SQL Editor, e.g.
--   insert into public.invite_codes (code, max_uses, note) values ('ART-2026', 20, 'Beta wave 1');
create table public.invite_codes (
  code text primary key check (code ~ '^[A-Z0-9-]{4,32}$'),
  max_uses integer not null default 1 check (max_uses > 0),
  used_count integer not null default 0 check (used_count >= 0),
  expires_at timestamptz,
  note text,
  created_at timestamptz not null default now()
);

create table public.studio_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  invite_code text references public.invite_codes(code) on delete set null,
  joined_at timestamptz not null default now()
);

-- Failed redemptions, kept to limit code guessing per account.
create table public.invite_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  attempted_at timestamptz not null default now()
);
create index invite_attempts_user_time on public.invite_attempts (user_id, attempted_at);

-- Only the functions below read or write these tables.
alter table public.invite_codes enable row level security;
alter table public.studio_members enable row level security;
alter table public.invite_attempts enable row level security;
revoke all on public.invite_codes, public.studio_members, public.invite_attempts
  from public, anon, authenticated;

-- Accounts that existed before invites keep their access.
insert into public.studio_members (user_id) select id from auth.users on conflict do nothing;

create function public.is_studio_member()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.studio_members m where m.user_id = auth.uid());
$$;

-- Returns joined, member, invalid or limited; failed attempts are recorded, so it never raises.
create function public.redeem_invite_code(entered_code text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  member_id uuid := auth.uid();
  entered text := pg_catalog.upper(pg_catalog.btrim(coalesce(entered_code, '')));
  matched public.invite_codes%rowtype;
begin
  if member_id is null then raise insufficient_privilege; end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('my-studio-invite:' || member_id::text, 0)
  );
  if exists (select 1 from public.studio_members m where m.user_id = member_id) then
    return 'member';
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

revoke all on function public.is_studio_member(), public.redeem_invite_code(text)
  from public, anon, authenticated;
grant execute on function public.is_studio_member(), public.redeem_invite_code(text)
  to authenticated;

-- Saving prompts and reserving image uploads both insert rows, so membership is checked there.
create function public.require_studio_member()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.studio_members m where m.user_id = new.user_id) then
    raise exception using errcode = 'PT403', message = 'invite_required';
  end if;
  return new;
end;
$$;
revoke all on function public.require_studio_member() from public, anon, authenticated;

create trigger require_studio_member before insert on public.prompts
  for each row execute function public.require_studio_member();
create trigger require_studio_member before insert on public.images
  for each row execute function public.require_studio_member();
