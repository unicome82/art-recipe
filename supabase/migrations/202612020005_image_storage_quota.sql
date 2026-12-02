-- Limit images by storage instead of count: 40 MB per account (full image plus thumbnail).
-- Keep the quota in sync with freePlan.storageBytes in src/utils/plans.ts.
alter table public.images drop constraint images_quota_slot_check;
alter table public.images alter column quota_slot drop not null;

create or replace function public.prepare_image_upload()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('my-studio-images:' || new.user_id::text, 0)
  );

  -- Check an identical request before counting storage so retries also work at the limit.
  if exists (select 1 from public.images where id = new.id) then
    raise exception using errcode = '23505', message = 'image_upload_exists';
  end if;

  if new.prompt_id is not null then
    select pg_catalog.jsonb_build_object(
      'version', 1, 'type', p.type, 'options', p.options,
      'subject', p.subject, 'typography', p.typography
    ) into new.prompt_snapshot
    from public.prompts p where p.id = new.prompt_id and p.user_id = new.user_id
    for key share;
    if not found then
      raise exception using errcode = 'PT404', message = 'upload_prompt_not_found';
    end if;
  else
    new.prompt_snapshot := null;
  end if;

  new.quota_slot := null;
  if coalesce((
    select sum(i.bytes) from public.images i
    where i.user_id = new.user_id and coalesce(i.storage_state, '') <> 'deleting'
  ), 0) + new.bytes > 41943040 then
    raise exception using errcode = 'PT409', message = 'image_limit_reached';
  end if;
  return new;
end;
$$;

-- The admin member list also shows each member's image storage.
drop function if exists public.list_studio_members();
create function public.list_studio_members()
returns table (
  user_id uuid, email text, joined_at timestamptz, invite_code text, suspended_at timestamptz,
  is_admin boolean, image_count bigint, prompt_count bigint, last_sign_in_at timestamptz,
  image_bytes bigint
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_studio_admin();
  return query
    select m.user_id, u.email::text, m.joined_at, m.invite_code, m.suspended_at,
      exists (select 1 from public.studio_admins a where a.user_id = m.user_id),
      (select count(*) from public.images i where i.user_id = m.user_id and i.storage_state = 'ready'),
      (select count(*) from public.prompts p where p.user_id = m.user_id),
      u.last_sign_in_at,
      (select coalesce(sum(i.bytes), 0)::bigint from public.images i
        where i.user_id = m.user_id and i.storage_state = 'ready')
    from public.studio_members m join auth.users u on u.id = m.user_id
    order by m.joined_at desc, u.email;
end;
$$;

revoke all on function public.list_studio_members() from public, anon, authenticated;
grant execute on function public.list_studio_members() to authenticated;
