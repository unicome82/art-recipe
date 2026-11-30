create table public.images (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  prompt_id uuid references public.prompts(id) on delete set null,
  prompt_snapshot jsonb,
  file_key text not null unique,
  thumb_key text not null unique,
  width integer not null check (width between 1 and 2048),
  height integer not null check (height between 1 and 2048),
  bytes bigint not null check (bytes > 0),
  file_name text not null check (char_length(file_name) between 1 and 255),
  visibility text not null default 'private' check (visibility = 'private'),
  created_at timestamptz not null default now(),
  quota_slot smallint not null check (quota_slot between 1 and 50),
  unique (user_id, quota_slot)
);

alter table public.images enable row level security;
revoke all on public.images from public, anon, authenticated;
grant select on public.images to authenticated;
grant select, insert on public.images to service_role;
create policy images_select on public.images for select to authenticated
  using ((select auth.uid()) = user_id);

create function public.prepare_image_upload()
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

  select slot into new.quota_slot from pg_catalog.generate_series(1, 50) as slots(slot)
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

revoke all on function public.prepare_image_upload() from public, anon, authenticated;
create trigger prepare_image_upload before insert on public.images
  for each row execute function public.prepare_image_upload();
