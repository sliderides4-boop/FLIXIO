-- Premiere pilot: one entry and one ballot per approved member for each of three allow-listed challenges.
-- Apply only after explicit staging approval. No public bucket or paid AI endpoint.
begin;
create schema if not exists flixio_private;
revoke all on schema flixio_private from public, anon, authenticated;
create table public.flixio_video_entries (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.flixio_preview_members(user_id) on delete cascade,
  challenge_id text not null check (challenge_id in ('zim-2040','impossible-shot','silent-story')),
  title text not null check (char_length(title) between 1 and 80 and char_length(btrim(title))>0),
  creation_mode text not null check (creation_mode in ('ai','original')),
  media_path text generated always as (author_id::text || '/' || challenge_id) stored,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  vote_count integer not null default 0 check(vote_count >= 0),
  created_at timestamptz not null default now(),
  unique(author_id, challenge_id),
  unique(id,challenge_id)
);
create index flixio_video_approved_idx on public.flixio_video_entries(challenge_id,created_at,id) where status='approved';
create table public.flixio_video_votes (
  voter_id uuid not null references public.flixio_preview_members(user_id) on delete cascade,
  challenge_id text not null check(challenge_id in ('zim-2040','impossible-shot','silent-story')),
  entry_id uuid not null,
  created_at timestamptz not null default now(),
  primary key(voter_id,challenge_id),
  foreign key(entry_id,challenge_id) references public.flixio_video_entries(id,challenge_id) on delete cascade
);
create index flixio_video_vote_entry_idx on public.flixio_video_votes(entry_id,challenge_id);
alter table public.flixio_video_entries enable row level security;
alter table public.flixio_video_votes enable row level security;
revoke all on public.flixio_video_entries,public.flixio_video_votes from public,anon,authenticated;
grant select on public.flixio_video_entries,public.flixio_video_votes to authenticated;
grant insert(author_id,challenge_id,title,creation_mode) on public.flixio_video_entries to authenticated;
grant insert(voter_id,challenge_id,entry_id) on public.flixio_video_votes to authenticated;
create policy premiere_entries_read on public.flixio_video_entries for select to authenticated using (
  exists(select 1 from public.flixio_preview_members m where m.user_id=(select auth.uid()))
  and (status='approved' or author_id=(select auth.uid()))
);
create policy premiere_entries_create on public.flixio_video_entries for insert to authenticated with check (
  author_id=(select auth.uid()) and status='pending' and vote_count=0
  and exists(select 1 from public.flixio_preview_members m where m.user_id=(select auth.uid()))
);
create policy premiere_ballot_read on public.flixio_video_votes for select to authenticated using (
  voter_id=(select auth.uid()) and exists(select 1 from public.flixio_preview_members m where m.user_id=(select auth.uid()))
);
create policy premiere_ballot_create on public.flixio_video_votes for insert to authenticated with check (
  voter_id=(select auth.uid()) and exists(select 1 from public.flixio_preview_members m where m.user_id=(select auth.uid()))
  and exists(select 1 from public.flixio_video_entries e where e.id=entry_id and e.challenge_id=flixio_video_votes.challenge_id and e.status='approved' and e.author_id<>(select auth.uid()))
  and exists(select 1 from public.flixio_video_entries e where e.id<>entry_id and e.challenge_id=flixio_video_votes.challenge_id and e.status='approved')
);
-- No public execution, fixed search path, trigger only: atomic aggregate, no voter identity exposure.
create function flixio_private.premiere_count_ballot() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' then
    update public.flixio_video_entries set vote_count=vote_count+1 where id=new.entry_id and status='approved' and author_id<>new.voter_id;
    if not found then raise exception 'Entry is not eligible for voting'; end if;
    return new;
  end if;
  update public.flixio_video_entries set vote_count=vote_count-1 where id=old.entry_id;
  return old;
end;
$$;
revoke all on function flixio_private.premiere_count_ballot() from public,anon,authenticated;
create trigger premiere_count_ballot after insert or delete on public.flixio_video_votes for each row execute function flixio_private.premiere_count_ballot();
-- One fixed object path per challenge bounds each pilot member to three uploads. No overwrite, no public listing.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('flixio-premiere','flixio-premiere',false,8388608,array['video/mp4','video/webm']);
create policy premiere_media_insert on storage.objects for insert to authenticated with check (
  bucket_id='flixio-premiere' and exists(select 1 from public.flixio_video_entries e
   where e.media_path=name and e.author_id=(select auth.uid()) and e.status='pending')
);
create policy premiere_media_read on storage.objects for select to authenticated using (
  bucket_id='flixio-premiere' and exists(select 1 from public.flixio_video_entries e where e.media_path=name)
);
-- Approval requires an uploaded object; operator must review real duration, content and rights before approving.
create function flixio_private.premiere_require_video() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='approved' and not exists(select 1 from storage.objects o where o.bucket_id='flixio-premiere' and o.name=(new.author_id::text || '/' || new.challenge_id)) then
   raise exception 'Upload a video before approving entry';
 end if;
 return new;
end;
$$;
revoke all on function flixio_private.premiere_require_video() from public,anon,authenticated;
create trigger premiere_require_video before insert or update of status on public.flixio_video_entries for each row execute function flixio_private.premiere_require_video();
commit;
