begin;

create schema tolk_private;
revoke all on schema tolk_private from public, anon, authenticated;

create table tolk_private.homepage_likes (
  visitor_id uuid primary key,
  created_at timestamptz not null default pg_catalog.now(),
  constraint homepage_likes_uuid_v4 check (
    visitor_id::text ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
  )
);

alter table tolk_private.homepage_likes enable row level security;
revoke all on table tolk_private.homepage_likes from public, anon, authenticated;

-- Only these narrow RPCs can reach the table on behalf of an anonymous visitor.
-- The unique key decides which concurrent request is the first.
create function public.tolk_add_homepage_like(p_visitor_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into tolk_private.homepage_likes (visitor_id)
  values (p_visitor_id)
  on conflict (visitor_id) do nothing;
  return found;
end;
$$;

create function public.tolk_has_homepage_like(p_visitor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from tolk_private.homepage_likes where visitor_id = p_visitor_id
  );
$$;

create function public.tolk_homepage_like_count()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.count(*) from tolk_private.homepage_likes;
$$;

revoke all on function public.tolk_add_homepage_like(uuid) from public, anon, authenticated;
revoke all on function public.tolk_has_homepage_like(uuid) from public, anon, authenticated;
revoke all on function public.tolk_homepage_like_count() from public, anon, authenticated;

grant execute on function public.tolk_add_homepage_like(uuid) to anon;
grant execute on function public.tolk_has_homepage_like(uuid) to anon;
grant execute on function public.tolk_homepage_like_count() to anon;

commit;
