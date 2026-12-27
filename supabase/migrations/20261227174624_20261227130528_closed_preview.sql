-- Closed preview only. No public signups or public visibility.
-- An operator must add a verified, consenting test account to the membership table manually.
begin;
create table public.flixio_preview_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
create table public.flixio_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.flixio_preview_members(user_id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000 and char_length(btrim(body)) > 0),
  topic text not null check (topic in ('Travel','Music','Culture','Design','Technology')),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create index flixio_posts_author_idx on public.flixio_posts(author_id, created_at desc);
create index flixio_posts_feed_idx on public.flixio_posts(created_at desc,id desc) where status='approved';
alter table public.flixio_preview_members enable row level security;
alter table public.flixio_posts enable row level security;
revoke all on public.flixio_preview_members,public.flixio_posts from public, anon, authenticated;
grant select(user_id) on public.flixio_preview_members to authenticated;
grant select on public.flixio_posts to authenticated;
grant insert(author_id,body,topic) on public.flixio_posts to authenticated;
grant delete on public.flixio_posts to authenticated;
create policy members_self on public.flixio_preview_members for select to authenticated
using (user_id = (select auth.uid()));
create policy posts_preview_read on public.flixio_posts for select to authenticated
using (
 exists (select 1 from public.flixio_preview_members m where m.user_id = (select auth.uid()))
 and (status = 'approved' or author_id = (select auth.uid()))
);
create policy posts_preview_create on public.flixio_posts for insert to authenticated
with check (
 author_id=(select auth.uid()) and status='pending'
 and exists (select 1 from public.flixio_preview_members m where m.user_id=(select auth.uid()))
);
create policy posts_preview_delete on public.flixio_posts for delete to authenticated
using (author_id=(select auth.uid()) and exists
(select 1 from public.flixio_preview_members m where m.user_id=(select auth.uid())));
commit;
