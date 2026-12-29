import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
const read=(p)=>readFile(new URL('../../../supabase/migrations/'+p,import.meta.url),'utf8')
test('public signup enrolls a verified email once; member revocation and moderation remain effective',async()=>{
 const db=new PGlite()
 const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',c='00000000-0000-4000-8000-000000000003',d='00000000-0000-4000-8000-000000000004'
 try{
  await db.exec(`create role anon;create role authenticated;create schema auth;create schema flixio_private;
   create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
   create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
   grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`)
  await db.exec(await read('20261227174624_20261227130528_closed_preview.sql'))
  await db.exec(`insert into auth.users values ('${d}','existing@example.invalid',now(),false);
   insert into public.flixio_preview_members(user_id) values ('${d}');`)
  await db.exec(await read('20261229173000_flixio_public_registration.sql'))
  const identity=async id=>db.exec(`reset role;select set_config('request.jwt.claim.sub','${id}',false);set role authenticated`)
  await db.exec(`insert into auth.users values ('${a}','a@example.invalid',null,false),('${b}','b@example.invalid',now(),false),('${c}','c@example.invalid',now(),true)`)
  assert.deepEqual((await db.query('select user_id from public.flixio_preview_members order by user_id')).rows.map(x=>x.user_id),[b,d])
  await identity(a)
  assert.equal((await db.query('select user_id from public.flixio_preview_members')).rows.length,0)
  await assert.rejects(db.exec(`insert into public.flixio_preview_members(user_id) values ('${a}')`))
  await assert.rejects(db.exec(`insert into public.flixio_posts(author_id,body,topic) values ('${a}','unconfirmed','Culture')`))
  await db.exec(`reset role;update auth.users set email_confirmed_at=now() where id='${a}'`)
  await identity(a)
  assert.deepEqual((await db.query('select user_id from public.flixio_preview_members')).rows.map(x=>x.user_id),[a])
  await db.exec(`insert into public.flixio_posts(author_id,body,topic) values ('${a}','private pending','Culture')`)
  await identity(b)
  assert.equal((await db.query('select * from public.flixio_posts')).rows.length,0)
  await assert.rejects(db.exec("update public.flixio_posts set status='approved'"))
  await db.exec("reset role;update public.flixio_posts set status='approved'")
  await identity(b)
  assert.equal((await db.query('select * from public.flixio_posts')).rows.length,1)
  await db.exec(`reset role;delete from public.flixio_preview_members where user_id='${b}';update auth.users set email_confirmed_at=now() where id='${b}';update auth.users set email_confirmed_at=null where id='${b}';update auth.users set email_confirmed_at=now() where id='${b}'`)
  await identity(b)
  assert.equal((await db.query('select * from public.flixio_posts')).rows.length,0)
  await assert.rejects(db.exec(`insert into public.flixio_posts(author_id,body,topic) values ('${b}','revoked','Culture')`))
  await db.exec('reset role;set role anon')
  await assert.rejects(db.query('select * from public.flixio_posts'))
  await db.exec('reset role')
  assert.equal((await db.query("select has_function_privilege('authenticated','flixio_private.enroll_confirmed_email()','EXECUTE') as allowed")).rows[0].allowed,false)
 }finally{await db.close()}
})
