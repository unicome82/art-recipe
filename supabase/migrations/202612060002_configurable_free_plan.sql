-- Production deploys manage the single Free-plan row from config/free-plan.ts.
create table public.free_plan_limits (
  singleton boolean primary key default true check (singleton),
  prompt_limit smallint not null check (prompt_limit > 0),
  storage_bytes bigint not null check (storage_bytes between 1048576 and 9007199254740991)
);
-- Preserve live limits until the first configuration sync.
insert into public.free_plan_limits (prompt_limit, storage_bytes) values (100, 41943040);

alter table public.free_plan_limits enable row level security;
revoke all on public.free_plan_limits from public, anon, authenticated, service_role;
create role artrecipe_quota_writer nologin;
grant usage on schema public to artrecipe_quota_writer;
grant select on public.free_plan_limits to anon, authenticated, service_role, artrecipe_quota_writer;
grant update (prompt_limit, storage_bytes) on public.free_plan_limits to artrecipe_quota_writer;
create policy free_plan_limits_read on public.free_plan_limits for select
  to anon, authenticated, artrecipe_quota_writer using (singleton);
create policy free_plan_limits_write on public.free_plan_limits for update
  to artrecipe_quota_writer using (singleton) with check (singleton);

-- Existing prompts may occupy slots above the new quota. Enforce counts only on inserts.
alter table public.prompts drop constraint prompts_quota_slot_check;
alter table public.prompts add constraint prompts_quota_slot_check check (quota_slot > 0);

create or replace function public.set_prompt_quota_slot()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  max_prompts integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('my-studio-prompts:' || new.user_id::text, 0)
  );

  select prompt_limit into strict max_prompts from public.free_plan_limits where singleton;
  if (select count(*) from public.prompts where user_id = new.user_id) >= max_prompts then
    raise exception using errcode = 'PT409', message = 'prompt_limit_reached';
  end if;

  select slot into new.quota_slot
  from pg_catalog.generate_series(1, max_prompts) as slots(slot)
  where not exists (
    select 1 from public.prompts p where p.user_id = new.user_id and p.quota_slot = slots.slot
  )
  order by slot limit 1;
  return new;
end;
$$;

create or replace function public.prepare_image_upload()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  max_storage_bytes bigint;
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

  select storage_bytes into strict max_storage_bytes from public.free_plan_limits where singleton;
  new.quota_slot := null;
  if coalesce((
    select sum(i.bytes) from public.images i
    where i.user_id = new.user_id and coalesce(i.storage_state, '') <> 'deleting'
  ), 0) + new.bytes > max_storage_bytes then
    raise exception using errcode = 'PT409', message = 'image_limit_reached';
  end if;
  return new;
end;
$$;
