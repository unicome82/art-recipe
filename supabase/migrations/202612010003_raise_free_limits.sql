-- Raise the Free limits to 100 images and 20 saved prompts per account.
-- Keep these numbers in sync with freePlan in src/utils/plans.ts.
alter table public.images drop constraint images_quota_slot_check;
alter table public.images add constraint images_quota_slot_check
  check (quota_slot between 1 and 100);
alter table public.prompts drop constraint prompts_quota_slot_check;
alter table public.prompts add constraint prompts_quota_slot_check
  check (quota_slot between 1 and 20);

create or replace function public.set_prompt_quota_slot()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('my-studio-prompts:' || new.user_id::text, 0)
  );
  select slot into new.quota_slot
  from pg_catalog.generate_series(1, 20) as slots(slot)
  where not exists (
    select 1 from public.prompts p where p.user_id = new.user_id and p.quota_slot = slots.slot
  )
  order by slot limit 1;
  if new.quota_slot is null then
    raise exception using errcode = 'PT409', message = 'prompt_limit_reached';
  end if;
  return new;
end;
$$;

create or replace function public.prepare_image_upload()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('my-studio-images:' || new.user_id::text, 0)
  );

  -- Check an identical request before allocating quota so retries also work at the limit.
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

  select slot into new.quota_slot from pg_catalog.generate_series(1, 100) as slots(slot)
  where not exists (
    select 1 from public.images i where i.user_id = new.user_id and i.quota_slot = slots.slot
  )
  order by slot limit 1;
  if new.quota_slot is null then
    raise exception using errcode = 'PT409', message = 'image_limit_reached';
  end if;
  return new;
end;
$$;
