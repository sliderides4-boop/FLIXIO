-- Public self-registration: enroll an email-confirmed Auth user once.
-- Removing a member remains a revocation; later Auth updates cannot re-enroll them.
begin;
create table flixio_private.enrollment_receipts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enrolled_at timestamptz not null default now()
);
alter table flixio_private.enrollment_receipts enable row level security;
revoke all on flixio_private.enrollment_receipts from public, anon, authenticated;
insert into flixio_private.enrollment_receipts(user_id)
select user_id from public.flixio_preview_members on conflict do nothing;

create function flixio_private.enroll_confirmed_email() returns trigger
language plpgsql security definer set search_path='' as $$
declare enrolled uuid;
begin
  if new.email_confirmed_at is null or nullif(btrim(new.email),'') is null or new.is_anonymous is true then
    return new;
  end if;
  if tg_op='UPDATE' then
    if old.email_confirmed_at is not null then return new; end if;
  end if;
  insert into flixio_private.enrollment_receipts(user_id) values(new.id)
    on conflict do nothing returning user_id into enrolled;
  if enrolled is not null then
    insert into public.flixio_preview_members(user_id) values(enrolled) on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke all on function flixio_private.enroll_confirmed_email() from public, anon, authenticated;
create trigger flixio_enroll_confirmed_email
after insert or update of email_confirmed_at on auth.users
for each row execute function flixio_private.enroll_confirmed_email();
commit;
