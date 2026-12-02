begin;

-- The admin also sees hidden images and members' private images in the gallery, marked
-- on the thumbnail. Other visitors still get public images only. For those extra images the
-- admin gets their storage paths and may read the files, since the public image function
-- serves public images only.
drop function public.list_public_images(text, text, jsonb, text, uuid);

create function public.list_public_images(
  sort text default 'random', seed text default '', filters jsonb default '{}'::jsonb,
  after_key text default null, after_id uuid default null
)
returns table (
  id uuid, file_name text, width integer, height integer, bytes bigint, created_at timestamptz,
  filter_type text, filter_options jsonb, sort_key text,
  visibility text, hidden_reason text, file_key text, thumb_key text
)
language plpgsql stable security definer set search_path = '' as $$
declare admin boolean := public.is_studio_admin();
begin
  if sort is null or sort not in ('random', 'newest', 'oldest')
    or seed is null or pg_catalog.char_length(seed) > 64
    or filters is null or pg_catalog.jsonb_typeof(filters) <> 'object'
    or pg_catalog.octet_length(filters::text) > 4096 then
    raise exception using errcode = 'PT422', message = 'invalid_gallery_query';
  end if;
  return query
  with candidates as (
    select i.*,
      case sort
        when 'random' then pg_catalog.md5(seed || i.id::text)
        else pg_catalog.to_char(i.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US')
      end as key
    from public.images i
    where (i.visibility = 'public' or admin) and i.storage_state = 'ready' and not i.deleting
      and (filters = '{}'::jsonb
        or public.studio_filters_match(public.studio_image_metadata(i.prompt_snapshot), filters))
  )
  select c.id, c.file_name, c.width, c.height, c.bytes, c.created_at,
    public.studio_image_type(c.prompt_snapshot), public.studio_image_filters(c.prompt_snapshot), c.key,
    c.visibility, c.hidden_reason,
    case when c.visibility <> 'public' then c.file_key end,
    case when c.visibility <> 'public' then c.thumb_key end
  from candidates c
  where after_key is null
    or (sort = 'oldest' and (c.key, c.id) > (after_key, after_id))
    or (sort <> 'oldest' and (c.key, c.id) < (after_key, after_id))
  order by
    case when sort = 'oldest' then c.key end asc, case when sort = 'oldest' then c.id end asc,
    case when sort <> 'oldest' then c.key end desc, case when sort <> 'oldest' then c.id end desc
  limit 49;
end;
$$;

create or replace function public.list_public_image_filters()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(pg_catalog.jsonb_object_agg(category, ids), '{}'::jsonb)
  from (
    select entry.key as category, pg_catalog.jsonb_agg(distinct option.id order by option.id) as ids
    from public.images i
    cross join lateral pg_catalog.jsonb_each(public.studio_image_metadata(i.prompt_snapshot)) as entry
    cross join lateral pg_catalog.jsonb_array_elements_text(entry.value) as option(id)
    where (i.visibility = 'public' or public.is_studio_admin())
      and i.storage_state = 'ready' and not i.deleting
    group by entry.key
  ) as options;
$$;

-- The admin reads the settings of any image it can see.
create or replace function public.public_image_snapshot(image_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select i.prompt_snapshot from public.images i
  where auth.uid() is not null and i.id = image_id
    and (i.visibility = 'public' or public.is_studio_admin())
    and i.storage_state = 'ready' and not i.deleting;
$$;

create policy studio_images_admin_view on storage.objects for select to authenticated
  using (bucket_id = 'my-studio-images' and public.is_studio_admin());

revoke all on function public.list_public_images(text, text, jsonb, text, uuid)
  from public, anon, authenticated;
grant execute on function public.list_public_images(text, text, jsonb, text, uuid)
  to anon, authenticated;

commit;
