create table public.prompts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null check (type in ('illustration', 'photo', 'design')),
  options jsonb not null check (jsonb_typeof(options) = 'object'),
  subject text not null default '',
  typography jsonb not null default '{}' check (jsonb_typeof(typography) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  quota_slot smallint not null check (quota_slot between 1 and 10),
  unique (user_id, quota_slot)
);

alter table public.prompts enable row level security;
revoke all on public.prompts from public, anon, authenticated;
grant select, delete on public.prompts to authenticated;
grant insert (id, type, options, subject, typography) on public.prompts to authenticated;
grant update (type, options, subject, typography) on public.prompts to authenticated;

create policy prompts_select on public.prompts for select to authenticated
  using ((select auth.uid()) = user_id);
create policy prompts_insert on public.prompts for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy prompts_update on public.prompts for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy prompts_delete on public.prompts for delete to authenticated
  using ((select auth.uid()) = user_id);

create function public.set_prompt_quota_slot()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('my-studio-prompts:' || new.user_id::text, 0)
  );
  select slot into new.quota_slot
  from pg_catalog.generate_series(1, 10) as slots(slot)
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

create function public.set_prompt_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

revoke all on function public.set_prompt_quota_slot() from public, anon, authenticated;
revoke all on function public.set_prompt_updated_at() from public, anon, authenticated;
create trigger set_prompt_quota_slot before insert on public.prompts
  for each row execute function public.set_prompt_quota_slot();
create trigger set_prompt_updated_at before update on public.prompts
  for each row execute function public.set_prompt_updated_at();
