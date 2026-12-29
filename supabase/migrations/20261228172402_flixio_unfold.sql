-- Interactive creator episodes on existing member-only moderated posts.
-- Exactly 13 text beats, 2 decisions per play, 4 possible endings.
begin;
alter table public.flixio_posts add column story jsonb;
alter table public.flixio_posts add constraint flixio_story_valid check (
  case when story is null then true
  when jsonb_typeof(story) <> 'array' then false
  when jsonb_array_length(story) <> 13 then false
  else spark_id is null and parent_id is null and char_length(body) <= 80
    and jsonb_typeof(story->0) = 'string' and char_length(btrim(story->>0)) between 1 and 280 and char_length(story->>0) <= 280
    and jsonb_typeof(story->1) = 'string' and char_length(btrim(story->>1)) between 1 and 52 and char_length(story->>1) <= 52
    and jsonb_typeof(story->2) = 'string' and char_length(btrim(story->>2)) between 1 and 52 and char_length(story->>2) <= 52
    and jsonb_typeof(story->3) = 'string' and char_length(btrim(story->>3)) between 1 and 280 and char_length(story->>3) <= 280
    and jsonb_typeof(story->4) = 'string' and char_length(btrim(story->>4)) between 1 and 52 and char_length(story->>4) <= 52
    and jsonb_typeof(story->5) = 'string' and char_length(btrim(story->>5)) between 1 and 52 and char_length(story->>5) <= 52
    and jsonb_typeof(story->6) = 'string' and char_length(btrim(story->>6)) between 1 and 280 and char_length(story->>6) <= 280
    and jsonb_typeof(story->7) = 'string' and char_length(btrim(story->>7)) between 1 and 280 and char_length(story->>7) <= 280
    and jsonb_typeof(story->8) = 'string' and char_length(btrim(story->>8)) between 1 and 280 and char_length(story->>8) <= 280
    and jsonb_typeof(story->9) = 'string' and char_length(btrim(story->>9)) between 1 and 52 and char_length(story->>9) <= 52
    and jsonb_typeof(story->10) = 'string' and char_length(btrim(story->>10)) between 1 and 52 and char_length(story->>10) <= 52
    and jsonb_typeof(story->11) = 'string' and char_length(btrim(story->>11)) between 1 and 280 and char_length(story->>11) <= 280
    and jsonb_typeof(story->12) = 'string' and char_length(btrim(story->>12)) between 1 and 280 and char_length(story->>12) <= 280
  end
);
grant insert(story) on public.flixio_posts to authenticated;
create index flixio_story_feed_idx on public.flixio_posts(created_at desc,id desc) where story is not null;
commit;
