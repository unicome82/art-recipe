-- Favorites follow the account instead of the browser. Members read and remove their own rows;
-- adding goes through add_favorites so only their own or public images can be saved, and
-- browser favorites from before this change can be imported in one call.
create table public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  image_id uuid not null references public.images(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, image_id)
);
create index favorites_image_id on public.favorites (image_id);

alter table public.favorites enable row level security;
revoke all on public.favorites from public, anon, authenticated;
grant select, delete on public.favorites to authenticated;
create policy favorites_select on public.favorites for select to authenticated
  using ((select auth.uid()) = user_id);
create policy favorites_delete on public.favorites for delete to authenticated
  using ((select auth.uid()) = user_id);

create function public.add_favorites(image_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  if pg_catalog.cardinality(image_ids) > 500 then
    raise exception using errcode = 'PT422', message = 'too_many_favorites';
  end if;
  -- Images that are gone or not visible to this member are skipped, not reported.
  insert into public.favorites (user_id, image_id)
    select auth.uid(), i.id from public.images i
    where i.id = any(image_ids) and not i.deleting
      and (i.user_id = auth.uid() or i.visibility = 'public')
  on conflict do nothing;
end;
$$;

revoke all on function public.add_favorites(uuid[]) from public, anon, authenticated;
grant execute on function public.add_favorites(uuid[]) to authenticated;
