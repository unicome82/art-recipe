-- Keep in sync with freePlan.prompts and preserve previously allocated slots.
create or replace function public.set_prompt_quota_slot()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('my-studio-prompts:' || new.user_id::text, 0)
  );
  if (select count(*) from public.prompts p where p.user_id = new.user_id) >= 50 then
    raise exception using errcode = 'PT409', message = 'prompt_limit_reached';
  end if;

  select slot into new.quota_slot
  from pg_catalog.generate_series(1, 50) as slots(slot)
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
