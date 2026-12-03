-- Security Advisor: close two functions nobody calls over the API.
begin;

-- Supabase's event-trigger helper runs on its own; visitors never call it.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- The older upload entry point is now reached only through the one with a visibility,
-- which runs as its owner, so signed-in users no longer call it directly.
revoke execute on function public.begin_image_upload(uuid, uuid, integer, integer, bigint, text)
  from public, anon, authenticated;

commit;
