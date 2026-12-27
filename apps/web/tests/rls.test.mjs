import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
const migration=new URL('../../../supabase/migrations/20261227174624_20261227130528_closed_preview.sql',import.meta.url)
test('closed preview SQL: access / ownership / moderation / anon denied',async()=>{
 const db=new PGlite()
 const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',c='00000000-0000-4000-8000-000000000003'
 try {
  await db.exec(`create role anon; create role authenticated; create schema auth;
  create table auth.users(id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
  grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;
  insert into auth.users values ('${a}'),('${b}'),('${c}');`)
  await db.exec(await readFile(migration,'utf8'))
  await db.exec(await readFile(new URL('../../../supabase/migrations/20261227174644_restrict_default_rls_event_trigger_execute.sql',import.meta.url),'utf8'))
  await db.exec(`insert into flixio_preview_members(user_id) values ('${a}'),('${b}')`)
  const identity=async id=>db.exec(`reset role; select set_config('request.jwt.claim.sub','${id}',false);set role authenticated`)
  await identity(a)
  await db.exec(`insert into flixio_posts(author_id,body,topic) values ('${a}','pending post','Culture')`)
  assert.equal((await db.query('select status from flixio_posts')).rows[0].status,'pending')
  await assert.rejects(db.exec(`insert into flixio_posts(author_id,body,topic) values ('${b}','spoof','Culture')`))
  await assert.rejects(db.exec(`insert into flixio_posts(author_id,body,topic,status) values ('${a}','self approval','Culture','approved')`))
  await assert.rejects(db.exec("update flixio_posts set status='approved'"))
  await assert.rejects(db.exec(`insert into flixio_posts(author_id,body,topic) values ('${a}', 'x'||repeat(' ',2000),'Culture')`))
  await identity(b)
  assert.equal((await db.query('select * from flixio_posts')).rows.length,0)
  await db.exec("delete from flixio_posts")
  await db.exec("reset role; update flixio_posts set status='approved'")
  await identity(b)
  assert.equal((await db.query('select * from flixio_posts')).rows.length,1)
  await db.exec("delete from flixio_posts")
  assert.equal((await db.query('select * from flixio_posts')).rows.length,1)
  await identity(c)
  assert.equal((await db.query('select * from flixio_posts')).rows.length,0)
  await assert.rejects(db.exec(`insert into flixio_posts(author_id,body,topic) values ('${c}','uninvited','Culture')`))
  await db.exec('reset role;set role anon')
  await assert.rejects(db.query('select * from flixio_posts'))
  await db.exec('reset role')
  assert.equal((await db.query('select * from flixio_posts')).rows.length,1)
 } finally{await db.close()}
})
