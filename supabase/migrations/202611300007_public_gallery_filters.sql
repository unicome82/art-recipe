begin;

drop function public.list_studio_images(timestamptz, uuid, uuid[]);

create function public.list_studio_images(
  before_created_at timestamptz default null, before_id uuid default null, only_ids uuid[] default null
)
returns table (
  id uuid, file_name text, width integer, height integer, bytes bigint, created_at timestamptz,
  filter_type text, filter_options jsonb
)
language sql stable security definer set search_path = '' as $$
  select i.id, i.file_name, i.width, i.height, i.bytes, i.created_at,
    case when i.prompt_snapshot->>'type' in ('illustration', 'photo', 'design')
      then i.prompt_snapshot->>'type' end,
    coalesce((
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
        where coalesce(i.prompt_snapshot->'options'->allowed.category, '[]'::jsonb) ? entry.id
      ) as selected
      where selected.ids is not null
    ), '{}'::jsonb)
  from public.images i
  where i.visibility = 'public' and i.storage_state = 'ready' and not i.deleting
    and (only_ids is null or i.id = any(only_ids))
    and (before_created_at is null or (i.created_at, i.id) < (before_created_at, before_id))
  order by i.created_at desc, i.id desc
  limit 49;
$$;

revoke all on function public.list_studio_images(timestamptz, uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.list_studio_images(timestamptz, uuid, uuid[]) to anon, authenticated;

commit;
