begin;

-- Filter metadata saved with an upload, limited to the known public filter options.
create function public.studio_image_filters(snapshot jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select coalesce((
    select pg_catalog.jsonb_object_agg(allowed.category, selected.ids)
    from (values
        ('Illustration Style', array['botanicalillustration', 'childlikeillustration', 'contemporaryflat', 'continuousline', 'editorialillustration', 'expressionism', 'geometricillustration', 'grunge', 'impressionism', 'isometric', 'maximalism', 'midcentury', 'minimalism', 'naivefolk', 'outlineillustration', 'papercutout', 'pixelart', 'popart', 'psychedelicart', 'risograph', 'surrealism', 'y2k']),
        ('Photo Style', array['abstract', 'cinematic', 'editorial', 'fashion', 'fineart', 'minimal', 'stilllife', 'street']),
        ('Photo Technique', array['crossprocess', 'disposable', 'expiredfilm', 'film', 'flash', 'lofi', 'mediumformat', 'newsprint', 'pictorialism', 'polaroid', 'silvergelatin']),
        ('Design Format', array['appscreen', 'character', 'emblem', 'greetingcard', 'iconset', 'infographic', 'logo', 'packaging', 'pattern', 'poster', 'product', 'signage', 'website']),
        ('Design Style', array['artdeco', 'avantgarde', 'brutalist', 'futurism', 'maximalism', 'midcentury', 'minimalist', 'postmodernism', 'retro', 'swiss', 'y2k']),
        ('Design Graphic', array['3d', 'abstract', 'chrome', 'collage', 'generative', 'geometric', 'glassmorphism', 'gradient', 'halftone', 'risograph']),
        ('Color', array['analogous', 'blackwhite', 'complementary', 'cool', 'duotone', 'earthy', 'iridescent', 'monochrome', 'muted', 'neon', 'neutralaccent', 'pastel', 'primarycolors', 'vivid', 'warm']),
        ('Tone', array['backlit', 'calm', 'dramatic', 'dreamy', 'elegant', 'faded', 'hazy', 'highcontrast', 'highkey', 'lowcontrast', 'lowkey', 'matte', 'moody', 'soft']),
        ('Texture', array['brushstroke', 'canvas', 'clean', 'digitalnoise', 'emboss', 'filmgrain', 'frostedglass', 'glossy', 'papergrain', 'softmatte'])
    ) as allowed(category, ids)
    cross join lateral (
      select pg_catalog.jsonb_agg(id order by id) as ids
      from pg_catalog.unnest(allowed.ids) as entry(id)
      where coalesce(snapshot->'options'->allowed.category, '[]'::jsonb) ? entry.id
    ) as selected
    where selected.ids is not null
  ), '{}'::jsonb);
$$;

create function public.studio_image_type(snapshot jsonb)
returns text language sql immutable set search_path = '' as $$
  select case when snapshot->>'type' in ('illustration', 'photo', 'design')
    then snapshot->>'type' end;
$$;

-- Mirrors matchesFilters in src/utils/filters.ts: OR within a category, AND between categories,
-- and the style categories of different image types as alternatives.
create function public.studio_filters_match(metadata jsonb, filters jsonb)
returns boolean language sql immutable set search_path = '' as $$
  with chosen as (
    select f.key as category, f.value as ids
    from pg_catalog.jsonb_each(filters) as f
    where pg_catalog.jsonb_typeof(f.value) = 'array' and pg_catalog.jsonb_array_length(f.value) > 0
  ), styles(type, category) as (
    values ('illustration', 'Illustration Style'), ('photo', 'Photo Style'),
      ('photo', 'Photo Technique'), ('design', 'Design Format'), ('design', 'Design Style'),
      ('design', 'Design Graphic')
  ), checked as (
    select c.category, exists (
      select 1 from pg_catalog.jsonb_array_elements_text(c.ids) as entry(id)
      where coalesce(metadata->c.category, '[]'::jsonb) ? entry.id
    ) as ok
    from chosen c
  )
  select (
      not exists (select 1 from checked join styles using (category))
      or exists (
        select 1 from checked join styles using (category)
        group by styles.type having bool_and(checked.ok)
      )
    ) and not exists (
      select 1 from checked
      where not checked.ok and checked.category not in (select category from styles)
    );
$$;

create function public.studio_image_metadata(snapshot jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select case when public.studio_image_type(snapshot) is null then '{}'::jsonb
    else public.studio_image_filters(snapshot)
      || pg_catalog.jsonb_build_object('Type', pg_catalog.jsonb_build_array(public.studio_image_type(snapshot)))
  end;
$$;

-- Older clients keep using this for favorites; cap the requested ids to one page.
create or replace function public.list_studio_images(
  before_created_at timestamptz default null, before_id uuid default null, only_ids uuid[] default null
)
returns table (
  id uuid, file_name text, width integer, height integer, bytes bigint, created_at timestamptz,
  filter_type text, filter_options jsonb
)
language sql stable security definer set search_path = '' as $$
  select i.id, i.file_name, i.width, i.height, i.bytes, i.created_at,
    public.studio_image_type(i.prompt_snapshot), public.studio_image_filters(i.prompt_snapshot)
  from public.images i
  where i.visibility = 'public' and i.storage_state = 'ready' and not i.deleting
    and (only_ids is null or (pg_catalog.cardinality(only_ids) <= 48 and i.id = any(only_ids)))
    and (before_created_at is null or (i.created_at, i.id) < (before_created_at, before_id))
  order by i.created_at desc, i.id desc
  limit 49;
$$;

-- Pages the public gallery in its chosen order with the filters applied on the server.
-- Random order is stable for one seed, so a visit keeps its order while it loads more pages.
create function public.list_public_images(
  sort text default 'random', seed text default '', filters jsonb default '{}'::jsonb,
  after_key text default null, after_id uuid default null
)
returns table (
  id uuid, file_name text, width integer, height integer, bytes bigint, created_at timestamptz,
  filter_type text, filter_options jsonb, sort_key text
)
language plpgsql stable security definer set search_path = '' as $$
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
    where i.visibility = 'public' and i.storage_state = 'ready' and not i.deleting
      and (filters = '{}'::jsonb
        or public.studio_filters_match(public.studio_image_metadata(i.prompt_snapshot), filters))
  )
  select c.id, c.file_name, c.width, c.height, c.bytes, c.created_at,
    public.studio_image_type(c.prompt_snapshot), public.studio_image_filters(c.prompt_snapshot), c.key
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

-- Every filter option present among public images, so the filter panel is complete before
-- all pages are loaded.
create function public.list_public_image_filters()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(pg_catalog.jsonb_object_agg(category, ids), '{}'::jsonb)
  from (
    select entry.key as category, pg_catalog.jsonb_agg(distinct option.id order by option.id) as ids
    from public.images i
    cross join lateral pg_catalog.jsonb_each(public.studio_image_metadata(i.prompt_snapshot)) as entry
    cross join lateral pg_catalog.jsonb_array_elements_text(entry.value) as option(id)
    where i.visibility = 'public' and i.storage_state = 'ready' and not i.deleting
    group by entry.key
  ) as options;
$$;

revoke all on function public.studio_image_filters(jsonb), public.studio_image_type(jsonb),
  public.studio_filters_match(jsonb, jsonb), public.studio_image_metadata(jsonb),
  public.list_studio_images(timestamptz, uuid, uuid[]),
  public.list_public_images(text, text, jsonb, text, uuid), public.list_public_image_filters()
  from public, anon, authenticated;
grant execute on function public.list_studio_images(timestamptz, uuid, uuid[]),
  public.list_public_images(text, text, jsonb, text, uuid), public.list_public_image_filters()
  to anon, authenticated;

-- Deleting a prompt clears images.prompt_id, which otherwise scans every image.
create index images_prompt_id on public.images (prompt_id) where prompt_id is not null;

commit;
