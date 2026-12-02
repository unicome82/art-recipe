-- Admin-only list of members for the invite dialog: who joined, when, and with which code.
create function public.list_studio_members()
returns table (email text, joined_at timestamptz, invite_code text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_studio_admin();
  return query
    select u.email::text, m.joined_at, m.invite_code
    from public.studio_members m join auth.users u on u.id = m.user_id
    order by m.joined_at desc, u.email;
end;
$$;

revoke all on function public.list_studio_members() from public, anon, authenticated;
grant execute on function public.list_studio_members() to authenticated;
