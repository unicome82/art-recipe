create function public.validate_studio_image_name()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  stem text;
begin
  if new.storage_state is null then
    return new;
  end if;

  if new.file_name !~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,119}\.(webp|jpe?g|png)$' then
    raise exception using errcode = 'PT422', message = 'invalid_image_name';
  end if;

  -- All versions are delivered as WebP, so compare the base names even for older uploads.
  stem := pg_catalog.lower(pg_catalog.regexp_replace(new.file_name, '\.[^.]+$', ''));
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('my-studio-images:' || new.user_id::text, 0)
  );
  if exists (
    select 1 from public.images i
    where i.user_id = new.user_id and i.id <> new.id and i.storage_state is not null
      and pg_catalog.lower(pg_catalog.regexp_replace(i.file_name, '\.[^.]+$', '')) = stem
  ) then
    raise exception using errcode = 'PT409', message = 'duplicate_image_name';
  end if;
  return new;
end;
$$;
revoke all on function public.validate_studio_image_name() from public, anon, authenticated;
create trigger validate_studio_image_name before insert on public.images
  for each row execute function public.validate_studio_image_name();
