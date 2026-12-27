-- Sparks: opt-in creative relay metadata on the existing moderated feed.
begin;
alter table public.flixio_posts add column spark_id text;
alter table public.flixio_posts add column parent_id uuid references public.flixio_posts(id) on delete set null;
alter table public.flixio_posts add constraint flixio_spark_valid check (
  (spark_id is null and parent_id is null)
  or (spark_id is not null and (
    (spark_id='local-lens' and topic='Culture')
    or (spark_id='build-zim' and topic='Technology')
    or (spark_id='remix-idea' and topic='Design')
  ))
);
create index flixio_spark_feed_idx on public.flixio_posts(spark_id,created_at desc,id desc) where spark_id is not null;
create index flixio_spark_parent_idx on public.flixio_posts(parent_id) where parent_id is not null;
grant insert(spark_id,parent_id) on public.flixio_posts to authenticated;
-- Invoke under the inserting user's role. Only a visible, approved contribution
-- in the same spark can be extended. The parent is immutable for user clients.
create function public.flixio_validate_spark_parent() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.parent_id is not null and not exists (
    select 1 from public.flixio_posts p where p.id=new.parent_id
      and p.spark_id=new.spark_id and p.status='approved'
  ) then
    raise exception 'A Spark continuation requires an approved contribution in the same Spark' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke all on function public.flixio_validate_spark_parent() from public, anon, authenticated;
create trigger flixio_spark_parent_valid before insert on public.flixio_posts
for each row execute function public.flixio_validate_spark_parent();
commit;
