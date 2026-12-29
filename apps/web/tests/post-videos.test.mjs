import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
const root=new URL('../../../supabase/migrations/',import.meta.url)
test('Post videos: owner-only pending media, three slots, no orphan on normal delete',async()=>{
 const db=new PGlite(),a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',c='00000000-0000-4000-8000-000000000003'
 try{
  await db.exec(`create role anon; create role authenticated;create schema auth;create schema storage;
  create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
  grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;
  create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
  create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text not null references storage.buckets(id),name text not null,unique(bucket_id,name));
  alter table storage.objects enable row level security;grant usage on schema storage to authenticated;grant select,insert,update,delete on storage.objects to authenticated;
  insert into auth.users values ('${a}'),('${b}'),('${c}');`)
  for(const name of ['20261227174624_20261227130528_closed_preview.sql','20261227174644_restrict_default_rls_event_trigger_execute.sql','20261227191136_flixio_sparks.sql','20261228172402_flixio_unfold.sql','20261229104739_flixio_premiere.sql','20261229130736_flixio_post_videos.sql'])await db.exec(await readFile(new URL(name,root),'utf8'))
  await db.exec(`insert into flixio_preview_members(user_id) values ('${a}'),('${b}')`)
  const identity=async id=>db.exec(`reset role;select set_config('request.jwt.claim.sub','${id}',false);set role authenticated`)
  const create=(uid,slot,key='gen_random_uuid()')=>db.query(`insert into flixio_posts(author_id,body,topic,video_slot,video_request_id) values ('${uid}','','Culture',${slot},${key}) returning id,media_path,status,video_request_id`)
  const upload=path=>db.exec(`insert into storage.objects(bucket_id,name) values ('flixio-post-videos','${path}')`)
  await identity(a)
  await assert.rejects(db.exec(`insert into flixio_posts(author_id,body,topic) values ('${a}','','Culture')`))
  const text=(await db.query(`insert into flixio_posts(author_id,body,topic) values ('${a}','hello','Culture') returning media_path`)).rows[0];assert.equal(text.media_path,null)
  const one=(await create(a,1)).rows[0]
  await assert.rejects(create(a,2,"'"+one.video_request_id+"'"))
  await assert.rejects(db.exec(`insert into flixio_posts(author_id,body,topic,video_slot) values ('${a}','','Culture',2)`))
  await assert.rejects(db.exec(`insert into flixio_posts(author_id,body,topic,video_request_id) values ('${a}','hello','Culture',gen_random_uuid())`))
  assert.equal(one.status,'pending');assert.equal(one.media_path,a+'/'+one.id)
  await assert.rejects(create(a,1));await assert.rejects(create(a,4));await assert.rejects(create(b,2))
  await create(a,2);await create(a,3)
  await assert.rejects(db.exec(`update flixio_posts set video_slot=1 where id='${one.id}'`))
  await assert.rejects(db.exec(`insert into flixio_posts(author_id,body,topic,video_slot,video_request_id,spark_id) values ('${a}','hello','Culture',1,gen_random_uuid(),'local-lens')`))
  await db.exec(`reset role`)
  await assert.rejects(db.exec(`update flixio_posts set status='approved' where id='${one.id}'`))
  await identity(a)
  await assert.rejects(upload(a+'/random'));await assert.rejects(upload(b+'/'+one.id));await upload(one.media_path)
  await assert.rejects(upload(one.media_path))
  assert.equal((await db.query('select * from storage.objects')).rows.length,1)
  await assert.rejects(db.exec(`delete from flixio_posts where id='${one.id}'`))
  await identity(b)
  assert.equal((await db.query('select * from storage.objects')).rows.length,0)
  assert.equal((await db.query(`select * from flixio_posts where id='${one.id}'`)).rows.length,0)
  await db.exec(`reset role;update flixio_posts set status='approved' where id='${one.id}'`)
  await identity(b)
  assert.equal((await db.query('select * from storage.objects')).rows.length,1)
  assert.equal((await db.query('delete from storage.objects returning id')).rows.length,0)
  assert.equal((await db.query("update storage.objects set name='changed' returning id")).rows.length,0)
  await identity(c);assert.equal((await db.query('select * from storage.objects')).rows.length,0)
  await db.exec('reset role;set role anon');await assert.rejects(db.query('select * from flixio_posts'));await assert.rejects(db.query('select * from storage.objects'))
  await identity(a);await db.exec(`delete from storage.objects where name='${one.media_path}' and bucket_id='flixio-post-videos'`);await db.exec(`delete from flixio_posts where id='${one.id}'`)
  const replacement=(await create(a,1)).rows[0];assert.notEqual(replacement.media_path,one.media_path)
  await upload(replacement.media_path)
  await db.exec(`reset role;delete from flixio_preview_members where user_id='${a}'`)
  await identity(b);assert.equal((await db.query('select * from storage.objects')).rows.length,0)
 }finally{await db.close()}
})
