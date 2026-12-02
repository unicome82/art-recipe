-- Admin-only invite code management from the account menu.
-- Make an account an admin in the SQL Editor (the email stays out of the repository):
--   insert into public.studio_admins (user_id) select id from auth.users where email = '<your email>';
create table public.studio_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.studio_admins enable row level security;
revoke all on public.studio_admins from public, anon, authenticated;

create function public.is_studio_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.studio_admins a where a.user_id = auth.uid());
$$;

create function public.require_studio_admin()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.studio_admins a where a.user_id = auth.uid()) then
    raise insufficient_privilege;
  end if;
end;
$$;

create function public.list_invite_codes()
returns table (
  code text, max_uses integer, used_count integer, expires_at timestamptz, note text,
  created_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_studio_admin();
  return query
    select c.code, c.max_uses, c.used_count, c.expires_at, c.note, c.created_at
    from public.invite_codes c order by c.created_at desc, c.code;
end;
$$;

create function public.create_invite_code(
  new_code text, uses integer, expires timestamptz, memo text
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  entered text := pg_catalog.upper(pg_catalog.btrim(coalesce(new_code, '')));
begin
  perform public.require_studio_admin();
  if entered !~ '^[A-Z0-9-]{4,32}$' or uses is null or uses not between 1 and 1000
    or expires is null or expires <= now() or pg_catalog.char_length(coalesce(memo, '')) > 100 then
    raise exception using errcode = 'PT422', message = 'invalid_invite_code';
  end if;
  insert into public.invite_codes (code, max_uses, expires_at, note)
  values (entered, uses, expires, nullif(pg_catalog.btrim(memo), ''));
exception
  when unique_violation then
    raise exception using errcode = 'PT409', message = 'invite_code_exists';
end;
$$;

-- Stopping expires the code now; members who already joined keep their access.
create function public.stop_invite_code(target text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_studio_admin();
  update public.invite_codes set expires_at = now()
  where code = target and (expires_at is null or expires_at > now());
end;
$$;

revoke all on function public.is_studio_admin(), public.require_studio_admin(),
  public.list_invite_codes(), public.create_invite_code(text, integer, timestamptz, text),
  public.stop_invite_code(text)
  from public, anon, authenticated;
grant execute on function public.is_studio_admin(), public.list_invite_codes(),
  public.create_invite_code(text, integer, timestamptz, text), public.stop_invite_code(text)
  to authenticated;
