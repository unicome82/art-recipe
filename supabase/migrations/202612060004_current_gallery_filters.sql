begin;

-- Keep old callers compatible while exposing the current catalog to the gallery.
create or replace function public.studio_image_filters(snapshot jsonb)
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
        ('New Illustration Style', array['absurdist', 'anime', 'boho', 'botanical', 'celestial', 'childlikeillustration', 'contemporary', 'cozy', 'editorial', 'experimental', 'midcentury', 'minimal', 'naivefolk', 'retro70s', 'surreal', 'uncanny']),
        ('New Illustration Technique', array['3drender', 'collage', 'coloredpencil', 'digitalpainting', 'flatvector', 'gouache', 'grainy', 'ink', 'isometric', 'lineart', 'oilpaint', 'oilpastel', 'papercutout', 'pixel', 'risograph', 'sandart', 'watercolor']),
        ('New Photo Style', array['absurdist', 'cinematic', 'commercial', 'darkmoody', 'documentary', 'dreamy', 'editorial', 'experimental', 'fineart', 'lightairy', 'minimal', 'surreal', 'uncanny', 'vintage']),
        ('New Photo Technique', array['35mmfilm', 'digital', 'disposable', 'doubleexposure', 'expiredfilm', 'faded', 'flash', 'lightleak', 'longexposure', 'mediumformat', 'polaroid', 'tiltshift', 'toycamera']),
        ('New Design Format', array['appscreen', 'bookcover', 'card', 'logo', 'magazine', 'packaging', 'pattern', 'poster', 'socialpost', 'website']),
        ('New Design Style', array['acid', 'artdeco', 'bauhaus', 'boho', 'brutalism', 'contemporary', 'experimental', 'luxury', 'midcentury', 'postmodern', 'retro', 'swiss', 'y2k']),
        ('New Design Technique', array['3d', 'chrome', 'collage', 'flat', 'generative', 'glass', 'gradient', 'halftone', 'lettering', 'lineillustration', 'risograph', 'typeonly']),
        ('New Color Count', array['fourplus', 'one', 'three', 'two']),
        ('New Color Intensity', array['monotone', 'muted', 'natural', 'pastel', 'rich', 'vivid']),
        ('New Palette', array['aqua-pink-salmon', 'blue-wasabi-burgundy', 'cherry-butter-indigo', 'cobalt-orange-ivory', 'cool', 'desert-aqua-mocha', 'earthy', 'grayscale', 'jewel', 'lavender-navy-mustard', 'lilac-mint-butter', 'neutral', 'persimmon-jade-cream', 'warm']),
        ('New Contrast', array['high', 'low']),
        ('Tone', array['backlit', 'calm', 'dramatic', 'dreamy', 'elegant', 'faded', 'flatlighting', 'hazy', 'highcontrast', 'highkey', 'lowcontrast', 'lowkey', 'matte', 'moody', 'soft']),
        ('Texture', array['brushstroke', 'canvas', 'clean', 'digitalnoise', 'emboss', 'filmgrain', 'frostedglass', 'glossy', 'papergrain', 'softmatte'])
    ) as allowed(category, ids)
    cross join lateral (
      select pg_catalog.jsonb_agg(id order by id) as ids
      from pg_catalog.unnest(allowed.ids) as entry(id)
      where case when allowed.category = 'Tone' and (
        coalesce(snapshot->'options'->'New Illustration Technique', '[]'::jsonb) ? 'flatlighting'
        or coalesce(snapshot->'options'->'New Photo Technique', '[]'::jsonb) ? 'flatlighting'
        or coalesce(snapshot->'options'->'New Design Technique', '[]'::jsonb) ? 'flatlighting'
      ) then entry.id = 'flatlighting'
      else coalesce(snapshot->'options'->allowed.category, '[]'::jsonb) ? entry.id
      end
    ) as selected
    where selected.ids is not null
  ), '{}'::jsonb);
$$;

create or replace function public.studio_filters_match(metadata jsonb, filters jsonb)
returns boolean language sql immutable set search_path = '' as $$
  with chosen as (
    select f.key as category, f.value as ids
    from pg_catalog.jsonb_each(filters) as f
    where pg_catalog.jsonb_typeof(f.value) = 'array' and pg_catalog.jsonb_array_length(f.value) > 0
  ), styles(type, category) as (
    values ('illustration', 'Illustration Style'), ('photo', 'Photo Style'),
      ('photo', 'Photo Technique'), ('design', 'Design Format'), ('design', 'Design Style'),
      ('design', 'Design Graphic'),
      ('illustration', 'New Illustration Style'), ('illustration', 'New Illustration Technique'),
      ('photo', 'New Photo Style'), ('photo', 'New Photo Technique'),
      ('design', 'New Design Format'), ('design', 'New Design Style'),
      ('design', 'New Design Technique')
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

commit;
