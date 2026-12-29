import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {createClient} from '@supabase/supabase-js'
import type {Session,SupabaseClient} from '@supabase/supabase-js'
import {ArrowUpRight,Clapperboard,BookOpen,Check,Compass,Home,Lock,MessageCircle,Sparkles,LogOut,RefreshCw,Send,ShieldCheck,Trash2,UserRound} from 'lucide-react'
import type {Config} from './connected'
import {RegistrationPanel,readAuthCallback} from './registration'
import {SparkSpace,SparkTeaser} from './sparks'
import type {SparkEntry,SparkId} from './sparks'
import {Unfold,validStory} from './unfold'
import type {Story,StoryInput} from './unfold'
import {POST_VIDEO_BUCKET,useVideoDraft,VideoPicker,VideoDraftPreview,PostVideoPlayer} from './video-attachment'
type Entry={id:string;author_id:string;body:string;topic:string;created_at:string;status:'pending'|'approved'|'rejected';spark_id?:SparkId|null;parent_id?:string|null;story?:string[]|null;video_slot?:number|null;media_path?:string|null}
function LivePostVideo({entry,client,mine}:{entry:Entry;client:SupabaseClient;mine:boolean}){
 const [src,setSrc]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[resume,setResume]=useState(false),[consent,setConsent]=useState(false),[notice,setNotice]=useState('')
 const video=useVideoDraft()
 async function watch(){if(!entry.media_path||busy)return;setBusy(true);setError('');try{const result=await client.storage.from(POST_VIDEO_BUCKET).createSignedUrl(entry.media_path,300);if(result.error||!result.data?.signedUrl)throw Error();setSrc(result.data.signedUrl)}catch{setError('Video not available yet. The creator may still need to finish uploading it.')}finally{setBusy(false)}}
 async function upload(){if(!video.draft||!consent||!entry.media_path||!mine||entry.status!=='pending'||busy)return;setBusy(true);setError('');try{const result=await client.storage.from(POST_VIDEO_BUCKET).upload(entry.media_path,video.draft.file,{contentType:video.draft.file.type,upsert:false,cacheControl:'60'});if(result.error)throw Error();video.clear();setConsent(false);setResume(false);setNotice('Video uploaded. Waiting for moderation.')}catch{setError('Upload failed or a video already exists. Use Watch video to check before retrying.')}finally{setBusy(false)}}
 return <><PostVideoPlayer src={src||undefined} onWatch={()=>void watch()} busy={busy} error={error}/>{src&&<button className="unfold-plain" disabled={busy} onClick={()=>void watch()}>Refresh video link</button>}{notice&&<p role="status" className="live-notice">{notice}</p>}{mine&&entry.status==='pending'&&!src&&<><button className="unfold-plain" disabled={busy} onClick={()=>setResume(!resume)}>{resume?'Cancel resume':'Resume video upload'}</button>{resume&&<div className="post-video-resume"><p>This post is reserved. If the previous upload failed, select the same or another permitted video. Existing videos cannot be overwritten.</p><VideoPicker control={video} disabled={busy} label="Resume video"/><VideoDraftPreview control={video} disabled={busy}/><label className="post-video-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>I have permission to share this video and its audio.</label><button className="primary" disabled={!video.draft||!consent||video.checking||busy} onClick={()=>void upload()}>Upload reserved video</button></div>}</>}</>
}
const categories=['Culture','Travel','Music','Design','Technology']
export default function LiveWorkspace({config,onDemo}:{config:Config;onDemo:()=>void}){
 const client=useMemo(()=>createClient(config.supabase_url,config.publishable_key,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false}}),[config])
 const [session,setSession]=useState<Session|null>(null),[error,setError]=useState(''),[entries,setEntries]=useState<Entry[]>([]),[access,setAccess]=useState<'checking'|'allowed'|'denied'>('checking'),[busy,setBusy]=useState(false),[draft,setDraft]=useState(''),[topic,setTopic]=useState('Culture'),[filter,setFilter]=useState('All'),[notice,setNotice]=useState('')
 const [view,setView]=useState<'unfold'|'feed'|'sparks'>('unfold'),[storyEntries,setStoryEntries]=useState<Entry[]>([]),[storyProgress,setStoryProgress]=useState<Record<string,string[]>>({})
 const video=useVideoDraft(),[videoConsent,setVideoConsent]=useState(false),[reserved,setReserved]=useState<Entry|null>(null),[videoRequestId,setVideoRequestId]=useState<string|null>(null)
 useEffect(()=>{if(!video.draft){setReserved(null);setVideoConsent(false);setVideoRequestId(null)}},[video.draft])
 const [callback]=useState(readAuthCallback),[recovering,setRecovering]=useState(callback.kind==='recovery')
 const token=recovering?undefined:session?.access_token
 const tokenRef=useRef(token);tokenRef.current=token
 useEffect(()=>{const {data:{subscription}}=client.auth.onAuthStateChange((_event,s)=>setSession(s));return()=>subscription.unsubscribe()},[client])
 const loadFeed=useCallback(async(signal?:AbortSignal)=>{
  if(!token)return
  try{const response=await fetch('/api/posts?limit=50&kind=community',{headers:{Authorization:'Bearer '+token},cache:'no-store',signal});if(signal?.aborted||tokenRef.current!==token)return
   if(!response.ok){setEntries([]);setStoryEntries([]);setAccess('denied');setError(response.status===403?'This account has not been approved for the closed preview.':'Could not open the staging feed. Sign in again or retry.');return}
   const data=await response.json();if(!Array.isArray(data))throw Error()
   const dropResponse=await fetch('/api/posts?limit=50&kind=story',{headers:{Authorization:'Bearer '+token},cache:'no-store',signal})
   if(signal?.aborted||tokenRef.current!==token)return
   if(!dropResponse.ok)throw Error()
   const drops=await dropResponse.json()
   if(!Array.isArray(drops))throw Error()
   setEntries(data);setStoryEntries(drops);setAccess('allowed');setError('')
  }catch(e){if(!signal?.aborted&&tokenRef.current===token){setAccess('denied');setEntries([]);setStoryEntries([]);setError('Unable to connect to the staging feed. Retry in a moment.')}}
 },[token])
 useEffect(()=>{setEntries([]);setStoryEntries([]);setStoryProgress({});setAccess('checking');if(!token)return;const controller=new AbortController();void loadFeed(controller.signal);return()=>controller.abort()},[token,loadFeed])
 async function logout(){video.clear();setReserved(null);setVideoConsent(false);setVideoRequestId(null);setEntries([]);setStoryEntries([]);setStoryProgress({});setDraft('');setNotice('');setError('');setAccess('checking');setView('unfold');try{await client.auth.signOut({scope:'local'})}finally{setSession(null)}}
 async function publish(){
  if((!draft.trim()&&!video.draft)||!token||busy||video.checking||(video.draft&&!videoConsent))return
  setBusy(true);setError('');setNotice('')
  const requestId=video.draft?(videoRequestId||crypto.randomUUID()):null
  if(requestId)setVideoRequestId(requestId)
  try{
   let post=reserved
   if(!post){
    const r=await fetch('/api/posts',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({body:draft.trim(),topic,...(video.draft?{has_video:true,video_request_id:requestId}:{})})})
    if(r.status===409){const data=await r.json().catch(()=>null);throw Error(typeof data?.detail==='string'?data.detail:'Could not reserve this video. Refresh to check your existing drafts.')}
    if(!r.ok)throw Error(video.draft?'Reservation could not be confirmed. Retry the same draft safely.':'Your post was not submitted. Try again.')
    post=await r.json() as Entry
   }
   if(video.draft){
    if(post.status!=='pending')throw Error('This video post has already been reviewed. Open it in your feed.')
    if(!post.media_path||!post.video_slot)throw Error('Video reservation was not returned. Refresh before retrying.')
    setReserved(post)
    const result=await client.storage.from(POST_VIDEO_BUCKET).upload(post.media_path,video.draft.file,{contentType:video.draft.file.type,upsert:false,cacheControl:'60'})
    if(result.error){await loadFeed();throw Error('Post reserved, but video upload failed or already exists. Retry here or open the reserved post to check it.')}
   }
   video.clear();setReserved(null);setVideoConsent(false);setVideoRequestId(null);setDraft('');setNotice('Submitted for moderation. Only you can see pending posts.');await loadFeed()
  }catch(e){setError(e instanceof TypeError&&requestId?'Reservation response not received. Retry the same draft safely.':e instanceof Error?e.message:'Your post was not submitted. Try again.')}finally{setBusy(false)}
 }
 async function remove(id:string){if(!token||busy)return;if(!window.confirm('Delete this post from staging?'))return;setBusy(true);try{
  const entry=[...entries,...storyEntries].find(x=>x.id===id)
  if(entry?.media_path){const result=await client.storage.from(POST_VIDEO_BUCKET).remove([entry.media_path]);if(result.error)throw Error('Could not remove the video. The post was not deleted.')}
  const r=await fetch('/api/posts/'+encodeURIComponent(id),{method:'DELETE',headers:{Authorization:'Bearer '+token}});if(!r.ok)throw Error('Could not delete this post.');await loadFeed();if(reserved?.id===id){video.clear();setReserved(null)}setNotice('Post removed.')
 }catch(e){setError(e instanceof Error?e.message:'Could not delete this post.')}finally{setBusy(false)}}
 async function publishSpark(value:{body:string;topic:string;spark_id:SparkId;parent_id?:string}){
  if(!token||busy)return false;setBusy(true);setError('');try{const r=await fetch('/api/posts',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(value)});if(!r.ok)throw Error();await loadFeed();return true}catch{setError('Spark contribution was not submitted. Try again.');return false}finally{setBusy(false)}
 }
 async function publishStory(value:StoryInput){
  if(!token||busy)return false;setBusy(true);setError('');try{const r=await fetch('/api/posts',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({body:value.title,topic:value.topic,story:value.beats})});if(!r.ok)throw Error();await loadFeed();return true}catch{setError('Drop was not submitted. Try again.');return false}finally{setBusy(false)}
 }
 const stories:Story[]=storyEntries.filter(x=>validStory(x.story)).map(x=>({id:x.id,title:x.body,topic:x.topic,beats:x.story!,status:x.status,mine:x.author_id===session?.user.id}))
 const visible=entries.filter(x=>!x.spark_id&&(filter==='All'||x.topic===filter))
 const sparkEntries:SparkEntry[]=entries.filter(x=>x.spark_id).map(x=>({id:x.id,body:x.body,spark_id:x.spark_id!,parent_id:x.parent_id,author:x.author_id===session?.user.id?'You':'FLIXIO creator',status:x.status,mine:x.author_id===session?.user.id}))
 if(!session||recovering)return <div className="auth-page">
  <header className="landing-nav"><div className="brand auth-brand"><img src="mark.svg" alt=""/><span>FLIXIO<span className="brand-dot">.</span></span></div><span className="landing-status"><span className="live-dot"/> STAGING PREVIEW</span></header>
  <main className="landing-layout">
   <section className="landing-intro"><span className="landing-badge"><Sparkles size={15}/> THE CREATOR CHALLENGE</span><h1>Make it.<br/><span>Premiere it.</span></h1><p>Create a short film with AI or your own footage, then let the community vote on the best work.</p><div className="landing-cta"><button className="primary" onClick={onDemo}>Explore local design preview <ArrowUpRight size={19}/></button></div><div className="landing-features"><div><Clapperboard/><strong>Premiere</strong><span>One brief. Original films. Real ballots.</span></div><div><MessageCircle/><strong>Connect</strong><span>Private messaging is planned.</span></div><div><ShieldCheck/><strong>Moderated feed</strong><span>Verified member accounts.</span></div></div></section>
   <RegistrationPanel client={client} session={session} onSession={setSession} callback={callback} onFinishRecovery={()=>setRecovering(false)}/>
  </main><footer className="landing-footer">FLIXIO · IKM Software <span>Zimbabwe first. Built for the world.</span></footer>
 </div>
 return <div className="live-workspace"><header className="topbar live-topbar"><div className="brand live-logo"><img src="mark.svg" alt="FLIXIO"/><span>FLIXIO<span className="brand-dot">.</span></span></div><span className="live-pill"><span className="live-dot"/> Connected staging</span><button className="outline" onClick={logout}><LogOut size={16}/> Sign out</button></header><div className={"live-grid "+(view==='unfold'?'live-unfold-grid':'')}><aside className="panel live-nav"><span className="eyebrow">YOUR SPACE</span><button className={"nav-item "+(view==='unfold'?'current':'')} onClick={()=>setView('unfold')}><Clapperboard size={21}/> Unfold</button><button className={"nav-item "+(view==='feed'?'current':'')} onClick={()=>setView('feed')}><Home size={21}/> Feed</button><button className={"nav-item "+(view==='sparks'?'current':'')} onClick={()=>setView('sparks')}><Sparkles size={21}/> Sparks</button><button className="nav-item" onClick={()=>{void logout().then(onDemo)}}><Compass size={21}/> Local design preview</button><div className="live-account"><UserRound size={21}/><span>Verified creator account</span></div><p className="fine">Moderated text and video posts, plus the Premiere pilot. Private messaging, follows and payments are still in development.</p></aside><main className="main">{view==='feed'&&<section className="section-intro"><span className="eyebrow">LIVE SUPABASE STAGING</span><h1>Your feed<span>.</span></h1><p>Real posts, verified creators and moderated publication.</p></section>}{error&&<div className="error" role="alert">{error}</div>}{access==='checking'&&<div className="panel empty"><RefreshCw size={24}/><p>Checking access…</p></div>}{access==='denied'&&<div className="panel feature-preview"><ShieldCheck size={28}/><h2>Private preview</h2><p>This account does not currently have member access. Contact the administrator if you believe this is a mistake.</p><button className="outline" onClick={()=>void loadFeed()}>Retry access</button></div>}{access==='allowed'&&<div className="live-refresh-row"><span>Private member workspace · reviewed content</span><button className="outline" disabled={busy} onClick={()=>void loadFeed()}><RefreshCw size={15}/> Refresh</button></div>}{access==='allowed'&&view==='unfold'&&<Unfold live premiereLive={{client,uid:session.user.id}} stories={stories} progress={storyProgress} setProgress={(id,path)=>setStoryProgress(s=>({...s,[id]:[...new Set([...(s[id]||[]),path])]}))} busy={busy} onCreate={publishStory} onDelete={id=>void remove(id)} onOpenFeed={()=>setView('feed')}/>}
 {access==='allowed'&&view==='sparks' &&<SparkSpace live entries={sparkEntries} busy={busy} onSubmit={publishSpark} onDelete={id=>void remove(id)}/>} {access==='allowed'&&view==='feed'&&<><SparkTeaser onOpen={()=>setView('sparks')}/><section className="panel composer"><textarea aria-label="Write a staging post" placeholder="Share something with the preview community…" maxLength={2000} rows={3} value={draft} disabled={!!videoRequestId||busy} onChange={e=>setDraft(e.target.value)}/><VideoDraftPreview control={video} disabled={busy}/>{video.draft&&<label className="post-video-consent"><input type="checkbox" checked={videoConsent} disabled={busy} onChange={e=>setVideoConsent(e.target.checked)}/>I have permission to share this video and its audio.</label>}{video.draft&&<p className="fine">8 MB max · up to 30 seconds · three active video posts per member.</p>}{videoRequestId&&<p className="fine">{reserved?'Pending post reserved. Retry the upload; no duplicate post will be created.':'Reservation in progress. Retry this draft safely, or refresh to find any reserved post.'}</p>}<div className="composer-foot"><VideoPicker control={video} disabled={busy||!!videoRequestId}/><select aria-label="Staging post topic" value={topic} disabled={!!videoRequestId||busy} onChange={e=>setTopic(e.target.value)}>{categories.map(x=><option key={x}>{x}</option>)}</select><span className="count">{draft.length}/2000</span><button className="primary" disabled={busy||video.checking||(!draft.trim()&&!video.draft)||(!!video.draft&&!videoConsent)} onClick={()=>void publish()}>{reserved?'Retry upload':videoRequestId?'Retry submission':'Submit'}<Send size={16}/></button></div></section>{notice&&<div className="live-notice" role="status"><Check size={17}/>{notice}</div>}<div className="topic-scroll">{['All',...categories].map(x=><button className={'chip '+(filter===x?'selected':'')} key={x} aria-pressed={filter===x} onClick={()=>setFilter(x)}>{x}</button>)}</div>{visible.length?visible.map(x=><article className="panel post" key={x.id}><div className="post-head"><span className="avatar lime">{x.author_id===session.user.id?'ME':'FC'}</span><div className="identity"><strong>{x.author_id===session.user.id?'Your post':'FLIXIO creator'}</strong><span>{new Date(x.created_at).toLocaleString()}</span></div><span className="tag">{x.topic}</span><span className="tag">{x.status}</span></div><p className="post-copy">{x.body}</p>{x.media_path&&<LivePostVideo entry={x} client={client} mine={x.author_id===session.user.id}/>} {x.author_id===session.user.id&&<div className="actions"><button aria-label="Delete your staging post" disabled={busy} onClick={()=>void remove(x.id)}><Trash2 size={17}/>Delete</button></div>}</article>):<section className="panel empty"><BookOpen size={28}/><h2>No posts yet</h2><p>Share the first post. Approved content will appear here for other members.</p></section>}</>}</main><aside className={"panel live-info "+(view==='unfold'?'unfold-hidden':'')}><span className="eyebrow">COMMUNITY SAFETY</span><ShieldCheck size={25}/><h2>Trust first.</h2><p>New posts stay pending until reviewed. This feed uses the actual staging database, not demo fixtures.</p></aside></div></div>
}
