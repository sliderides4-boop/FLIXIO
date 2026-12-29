import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
const file=n=>new URL('../../../supabase/migrations/'+n,import.meta.url)
test('Premiere: private uploads, pending review, one ballot, no self voting, exact count',async()=>{
 const db=new PGlite()
 const ids=Array.from({length:5},(_,i)=>'00000000-0000-4000-8000-00000000000'+(i+1))
 const [a,b,c,d,e]=ids
 try{
  await db.exec(`create role anon; create role authenticated; create schema auth;create schema storage;
  create table auth.users(id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
  grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;
  create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
  create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text not null references storage.buckets(id),name text not null,unique(bucket_id,name));
  alter table storage.objects enable row level security;grant usage on schema storage to authenticated;grant select,insert,update,delete on storage.objects to authenticated;
  insert into auth.users values ${ids.map(x=>"('"+x+"')").join(',')};`)
  await db.exec(await readFile(file('20261227174624_20261227130528_closed_preview.sql'),'utf8'))
  await db.exec(await readFile(file('20261229104739_flixio_premiere.sql'),'utf8'))
  await db.exec(`insert into flixio_preview_members(user_id) values ('${a}'),('${b}'),('${c}'),('${d}')`)
  const login=async id=>db.exec(`reset role;select set_config('request.jwt.claim.sub','${id}',false);set role authenticated`)
  const create=async (id,title,challenge="zim-2040")=> (await db.query(`insert into flixio_video_entries(author_id,challenge_id,title,creation_mode) values ('${id}','${challenge}','${title}','ai') returning id,media_path,status,vote_count`)).rows[0]
  const upload=path=>db.exec(`insert into storage.objects(bucket_id,name) values ('flixio-premiere','${path}')`)
  const vote=(id,entry,challenge="zim-2040")=>db.exec(`insert into flixio_video_votes(voter_id,challenge_id,entry_id) values ('${id}','${challenge}','${entry}')`)
  await login(a)
  const x=await create(a,'City')
  assert.equal(x.media_path,a+'/zim-2040');assert.equal(x.status,'pending');assert.equal(x.vote_count,0)
  await assert.rejects(create(a,'Duplicate entry'))
  await assert.rejects(create(b,'Spoof'))
  await assert.rejects(db.exec(`update flixio_video_entries set vote_count=9`))
  await assert.rejects(db.exec(`insert into flixio_video_entries(author_id,challenge_id,title,creation_mode,status) values ('${a}','zim-2040','spoof','ai','approved')`))
  await assert.rejects(upload(b+'/zim-2040'))
  await assert.rejects(upload(a+'/other'))
  await db.exec('reset role')
  await assert.rejects(db.exec(`update flixio_video_entries set status='approved' where id='${x.id}'`))
  await login(a);await upload(x.media_path)
  await assert.rejects(upload(x.media_path))
  assert.equal((await db.query('select * from storage.objects')).rows.length,1)
  await login(b);assert.equal((await db.query('select * from flixio_video_entries')).rows.length,0);assert.equal((await db.query('select * from storage.objects')).rows.length,0)
  const y=await create(b,'River')
  await upload(y.media_path)
  await login(c);await assert.rejects(vote(c,x.id))
  await db.exec(`reset role;update flixio_video_entries set status='approved' where id='${x.id}'`)
  await login(c);await assert.rejects(vote(c,x.id))
  await db.exec(`reset role;update flixio_video_entries set status='approved' where id='${y.id}'`)
  await login(a);await assert.rejects(vote(a,x.id));await vote(a,y.id)
  await assert.rejects(vote(a,y.id))
  await login(c);await vote(c,x.id);await assert.rejects(vote(c,y.id))
  await login(d);await vote(d,x.id)
  assert.equal((await db.query('select * from flixio_video_votes')).rows.length,1)
  assert.equal((await db.query(`select vote_count from flixio_video_entries where id='${x.id}'`)).rows[0].vote_count,2)
  assert.equal((await db.query(`select vote_count from flixio_video_entries where id='${y.id}'`)).rows[0].vote_count,1)
  assert.equal((await db.query('select * from storage.objects')).rows.length,2)
  assert.equal((await db.query(`update storage.objects set name='changed' returning id`)).rows.length,0)
  assert.equal((await db.query('delete from storage.objects returning id')).rows.length,0)
  // Independent challenges share the same security model and cannot bleed ballots across rooms.
  await login(a);const secondA=await create(a,'Gravity','impossible-shot')
  assert.equal(secondA.media_path,a+'/impossible-shot')
  await upload(secondA.media_path)
  await assert.rejects(create(a,'Duplicate','impossible-shot'))
  await assert.rejects(create(a,'Unknown','fake-challenge'))
  const third=await create(a,'Silent frame','silent-story')
  await upload(third.media_path)
  await login(b);const secondB=await create(b,'Floating city','impossible-shot');await upload(secondB.media_path)
  await db.exec(`reset role;update flixio_video_entries set status='approved' where challenge_id='impossible-shot'`)
  await login(c);await assert.rejects(vote(c,secondA.id,'zim-2040'))
  await assert.rejects(vote(c,x.id,'impossible-shot'))
  await vote(c,secondA.id,'impossible-shot')
  await assert.rejects(vote(c,secondB.id,'impossible-shot'))
  assert.equal((await db.query('select * from flixio_video_votes')).rows.length,2)
  assert.equal((await db.query(`select vote_count from flixio_video_entries where id='${secondA.id}'`)).rows[0].vote_count,1)
  assert.equal((await db.query(`select vote_count from flixio_video_entries where id='${x.id}'`)).rows[0].vote_count,2)
  await login(e);assert.equal((await db.query('select * from flixio_video_entries')).rows.length,0);assert.equal((await db.query('select * from storage.objects')).rows.length,0);await assert.rejects(vote(e,x.id))
  await db.exec('reset role;set role anon');await assert.rejects(db.query('select * from flixio_video_entries'));await assert.rejects(db.query('select * from storage.objects'))
  await db.exec(`reset role;delete from flixio_preview_members where user_id='${d}'`)
  assert.equal((await db.query(`select vote_count from flixio_video_entries where id='${x.id}'`)).rows[0].vote_count,1)
  await db.exec(`delete from flixio_preview_members where user_id='${a}'`)
  assert.equal((await db.query(`select vote_count from flixio_video_entries where id='${y.id}'`)).rows[0].vote_count,0)
 }finally{await db.close()}
})
