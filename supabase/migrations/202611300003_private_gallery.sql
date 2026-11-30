alter table public.images
  add column deleting boolean not null default false;

grant update (deleting), delete on public.images to service_role;
revoke select on public.images from authenticated;
grant select (id, user_id, prompt_snapshot, width, height, bytes, file_name, created_at, deleting)
  on public.images to authenticated;
