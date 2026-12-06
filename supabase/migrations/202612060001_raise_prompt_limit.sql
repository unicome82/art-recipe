-- Keep this limit in sync with freePlan.prompts in src/utils/plans.ts.
alter table public.prompts drop constraint prompts_quota_slot_check;
alter table public.prompts add constraint prompts_quota_slot_check
  check (quota_slot between 1 and 100);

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
  from pg_catalog.generate_series(1, 100) as slots(slot)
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
