-- Regular feed video attachments. Only approved members, private bucket, three slots per member.
begin;
alter table public.flixio_posts add column video_slot smallint;
alter table public.flixio_posts add column video_request_id uuid;
alter table public.flixio_posts add column media_path text generated always as
  (case when video_slot is not null then author_id::text || '/' || id::text else null end) stored;
alter table public.flixio_posts add constraint flixio_post_video_valid check (
  (video_slot is null and video_request_id is null) or (video_slot is not null and video_slot between 1 and 3 and video_request_id is not null and spark_id is null and parent_id is null and story is null)
);
alter table public.flixio_posts drop constraint flixio_posts_body_check;
alter table public.flixio_posts add constraint flixio_posts_body_check check (
  char_length(body)<=2000 and (char_length(btrim(body))>0 or video_slot is not null)
);
create unique index flixio_post_video_request_idx on public.flixio_posts(author_id,video_request_id) where video_request_id is not null;
create unique index flixio_post_video_slot_idx on public.flixio_posts(author_id,video_slot) where video_slot is not null;
create unique index flixio_post_video_path_idx on public.flixio_posts(media_path) where media_path is not null;
grant insert(video_slot,video_request_id) on public.flixio_posts to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('flixio-post-videos','flixio-post-videos',false,8388608,array['video/mp4','video/webm']);
create policy post_video_insert on storage.objects for insert to authenticated with check (
 bucket_id='flixio-post-videos' and exists(select 1 from public.flixio_posts p where
 p.media_path=storage.objects.name and p.author_id=(select auth.uid()) and p.status='pending')
);
create policy post_video_read on storage.objects for select to authenticated using (
 bucket_id='flixio-post-videos' and exists(select 1 from public.flixio_posts p where p.media_path=storage.objects.name)
);
create policy post_video_delete on storage.objects for delete to authenticated using (
 bucket_id='flixio-post-videos' and exists(select 1 from public.flixio_posts p where
 p.media_path=storage.objects.name and p.author_id=(select auth.uid()))
);
create function flixio_private.post_video_require_upload() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='approved' and new.video_slot is not null and not exists(
  select 1 from storage.objects o where o.bucket_id='flixio-post-videos' and o.name=(new.author_id::text || '/' || new.id::text)
 ) then raise exception 'Upload a video before approving the post'; end if;
 return new;
end;
$$;
revoke all on function flixio_private.post_video_require_upload() from public,anon,authenticated;
create trigger post_video_require_upload before insert or update of status on public.flixio_posts for each row execute function flixio_private.post_video_require_upload();
-- A member must remove the physical object via Storage API before deleting its post.
-- Operators can still revoke membership immediately; afterwards orphan cleanup uses Storage API.
create function flixio_private.post_video_require_cleanup() returns trigger language plpgsql set search_path='' as $$
begin
 if current_user='authenticated' and old.video_slot is not null and exists(
  select 1 from storage.objects o where o.bucket_id='flixio-post-videos' and o.name=old.media_path
 ) then raise exception 'Remove the video through Storage before deleting the post'; end if;
 return old;
end;
$$;
revoke all on function flixio_private.post_video_require_cleanup() from public,anon,authenticated;
create trigger post_video_require_cleanup before delete on public.flixio_posts for each row execute function flixio_private.post_video_require_cleanup();
commit;
