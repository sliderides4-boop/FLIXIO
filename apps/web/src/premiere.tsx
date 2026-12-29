import {useCallback,useEffect,useRef,useState} from 'react'
import type {SupabaseClient} from '@supabase/supabase-js'
import {ArrowLeft,ArrowRight,ArrowUpRight,Check,Clapperboard,Copy,Film,Play,ShieldCheck,Sparkles,Trophy,Upload,Vote} from 'lucide-react'
const BUCKET='flixio-premiere',MAX=8*1024*1024
type Mode='ai'|'original'
type Entry={id:string;author_id:string;title:string;creation_mode:Mode;status:'pending'|'approved'|'rejected';vote_count:number;media_path:string;created_at:string;src?:string;poster?:string;sample?:boolean}
type Live={client:SupabaseClient;uid:string}
type ChallengeId='zim-2040'|'impossible-shot'|'silent-story'
type Challenge={id:ChallengeId;title:string;label:string;brief:string;prompt:string;art:string;clips:[string,string]}
const promptTail=' Original fictional scene, cinematic composition, controlled camera movement, 9:16, 5–10 seconds, silent video. Avoid logos, real-person lookalikes and copyrighted music.'
const challenges:Challenge[]=[
 {id:'zim-2040',title:'Zimbabwe 2040',label:'Future / worldbuilding',brief:'Imagine a Zimbabwe of the future in a 1–15 second film. Begin somewhere recognisable, then show one extraordinary future detail.',prompt:'Create a cinematic vertical video imagining Zimbabwe in 2040. Open in a recognisable Zimbabwean setting, introduce one surprising future detail and end on a memorable image.'+promptTail,art:'images/13408426.jpg',clips:['city','water']},
 {id:'impossible-shot',title:'The Impossible Shot',label:'Surreal / visual effects',brief:'Make a 1–15 second film in which something impossible happens in an ordinary setting. Make the illusion feel real, not just spectacular. AI or practical effects.',prompt:'Create one photorealistic cinematic shot in an ordinary public setting where an impossible but harmless event happens: gravity gently reverses for one object, while everything else stays grounded. Build suspense with an understated camera move and one clear reveal.'+promptTail,art:'images/757142.jpg',clips:['water','studio']},
 {id:'silent-story',title:'No Words Needed',label:'Visual storytelling',brief:'Tell a complete emotional story in 1–15 seconds, using only the image. No spoken words or on-screen text. Focus on the final visual moment.',prompt:'Create a silent vertical micro-film with a clear beginning, turning point and final visual payoff. Set it in a familiar everyday place; a small gesture changes the meaning of the scene. Convey emotion with composition and motion, not dialogue or text.'+promptTail,art:'images/12575726.jpg',clips:['studio','city']}
]
const sampleClips:Record<string,{title:string;src:string;poster:string}>={
 city:{title:'City after light',src:'videos/city-study.webm',poster:'images/premiere-city.jpg'},
 water:{title:'The water remembers',src:'videos/water-study.webm',poster:'images/premiere-water.jpg'},
 studio:{title:'Light in the studio',src:'videos/studio-study.webm',poster:'images/premiere-studio.jpg'}
}
const samplesFor=(challenge:Challenge):Entry[]=>challenge.clips.map((key,i)=>({id:challenge.id+'-'+key,author_id:'demo-'+i,creation_mode:'original',status:'approved',vote_count:0,media_path:'',created_at:'',sample:true,...sampleClips[key]}))
const displaySize=(n:number)=>(n/1024/1024).toFixed(1)+' MB'
async function inspectVideo(file:File){
 if(!['video/mp4','video/webm'].includes(file.type)||file.size<1||file.size>MAX)throw Error('Choose an MP4 or WebM file up to 8 MB.')
 const url=URL.createObjectURL(file)
 try{
  const probe=document.createElement('video');probe.preload='metadata'
  await new Promise<void>((resolve,reject)=>{const timer=window.setTimeout(()=>reject(Error('Could not read this video. Try a standard MP4 or WebM.')),8000);probe.onloadedmetadata=()=>{clearTimeout(timer);resolve()};probe.onerror=()=>{clearTimeout(timer);reject(Error('This video could not be played.'))};probe.src=url})
  if(!Number.isFinite(probe.duration)||probe.duration<1||probe.duration>15.1||!probe.videoWidth||!probe.videoHeight)throw Error('Use a playable video between 1 and 15 seconds.')
  return url
 }catch(e){URL.revokeObjectURL(url);throw e}
}
function VideoTile({entry,live,loading,onWatch,onVote,selected,canVote,showCounts}:{entry:Entry;live?:Live;loading:boolean;onWatch:()=>void;onVote:()=>void;selected:boolean;canVote:boolean;showCounts:boolean}){
 return <article className="premiere-entry">
  <div className="premiere-video">{entry.src?<video aria-label={entry.title+' video'} src={entry.src} poster={entry.poster} playsInline controls preload="metadata"/>:<div className="premiere-video-placeholder"><Film size={35}/><button className="outline" disabled={loading} onClick={onWatch}><Play size={16}/> {loading?'Opening…':'Watch video'}</button></div>}<span className="premiere-video-tag">{entry.sample?'MOTION TEST':entry.creation_mode==='ai'?'AI · CREATOR DECLARED':'ORIGINAL VIDEO'}</span></div>
  <div className="premiere-entry-copy"><div><span className="unfold-kicker">{entry.sample?'DEMO CLIP':entry.author_id===live?.uid||entry.author_id==='local'?'YOUR ENTRY':'CREATOR SUBMISSION'}</span><h3>{entry.title}</h3></div>{showCounts&&<span className="premiere-total">{entry.vote_count} {entry.vote_count===1?'vote':'votes'}</span>}</div>
  <button className={selected?'primary':'outline'} disabled={!canVote||selected} onClick={onVote}>{selected?<Check size={17}/>:<Vote size={17}/>} {selected?'Your vote':entry.author_id===live?.uid||entry.author_id==='local'?'Your video':'Vote for this'}</button>
 </article>
}
function PremiereRound({live,challenge,active}:{live?:Live;challenge:Challenge;active:boolean}){
 const [view,setView]=useState<'watch'|'create'>('watch'),[entries,setEntries]=useState<Entry[]>(live?[]:samplesFor(challenge)),[ballot,setBallot]=useState<string|null>(null),[candidate,setCandidate]=useState<string|null>(null),[mode,setMode]=useState<Mode>('ai'),[prompt,setPrompt]=useState(challenge.prompt),[title,setTitle]=useState(''),[consent,setConsent]=useState(false),[file,setFile]=useState<File|null>(null),[preview,setPreview]=useState(''),[busy,setBusy]=useState(false),[checking,setChecking]=useState(false),[watching,setWatching]=useState<string|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[ready,setReady]=useState(!live)
 const ref=useRef<HTMLElement>(null),blob=useRef(''),version=useRef(0)
 const me=live?.uid||'local',own=entries.find(e=>e.author_id===me),approved=entries.filter(e=>e.status==='approved'),canVote=approved.length>=2&&!ballot&&!busy&&ready
 useEffect(()=>{if(active){ref.current?.querySelector<HTMLElement>('[data-premiere-focus]')?.focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'})}else{ref.current?.querySelectorAll('video').forEach(v=>v.pause())}},[view,active])
 useEffect(()=>()=>{if(blob.current)URL.revokeObjectURL(blob.current);version.current++},[])
 const load=useCallback(async()=>{
  if(!live)return
  setError('')
  try{const [e,v]=await Promise.all([live.client.from('flixio_video_entries').select('id,author_id,title,creation_mode,status,vote_count,media_path,created_at').eq('challenge_id',challenge.id).order('created_at',{ascending:true}).limit(100),live.client.from('flixio_video_votes').select('entry_id').eq('challenge_id',challenge.id).maybeSingle()])
  if(e.error||v.error){setReady(false);setError('The Premiere pilot is not available yet. Retry after the database migration is approved.');return}
  setEntries(e.data as Entry[])
  setBallot(v.data?.entry_id||null);setReady(true)}catch{setReady(false);setError('Could not load Premiere. Retry the connection.')}
 },[live?.client,live?.uid,challenge.id])
 useEffect(()=>{if(active)void load()},[load,active])
 async function watch(entry:Entry){if(!live||watching)return;setWatching(entry.id);setError('');try{const {data,error}=await live.client.storage.from(BUCKET).createSignedUrl(entry.media_path,300);if(error||!data?.signedUrl)throw Error();setEntries(xs=>xs.map(x=>x.id===entry.id?{...x,src:data.signedUrl}:x))}catch{setError('Video is unavailable. It may not have been uploaded yet.')}finally{setWatching(null)}}
 async function copyPrompt(){try{await navigator.clipboard.writeText(prompt);setNotice('Prompt copied. Paste it into your chosen AI video tool.')}catch{ref.current?.querySelector<HTMLTextAreaElement>('#premiere-prompt-'+challenge.id)?.select();setNotice('Select and copy the prompt manually. No generation was started.')}}
 async function chooseFile(f:File|undefined){
  const id=++version.current;if(blob.current){URL.revokeObjectURL(blob.current);blob.current=''}setFile(null);setPreview('');setError('');setChecking(false);if(!f)return
  setChecking(true)
  try{const url=await inspectVideo(f);if(id!==version.current){URL.revokeObjectURL(url);return}blob.current=url;setFile(f);setPreview(url)}catch(e){if(id===version.current)setError(e instanceof Error?e.message:'Invalid video.')}finally{if(id===version.current)setChecking(false)}
 }
 async function submit(){
  if(!file||!consent||busy||(!own&&!title.trim())||!ready)return
  setBusy(true);setError('');setNotice('')
  try{
   if(live){
    let entry=own
    if(entry&&entry.status!=='pending')throw Error('Your entry has already been reviewed.')
    if(!entry){
     const {data,error}=await live.client.from('flixio_video_entries').insert({author_id:me,challenge_id:challenge.id,title:title.trim(),creation_mode:mode}).select().single()
     if(error||!data)throw Error('Could not reserve your entry. Refresh to check if it was reserved.')
     entry=data as Entry
     setEntries(xs=>[...xs,entry!])
    }
    const result=await live.client.storage.from(BUCKET).upload(entry.media_path,file,{contentType:file.type,upsert:false,cacheControl:'60'})
    if(result.error)throw Error('Upload failed or a video already exists. Refresh and watch your pending entry before retrying.')
    setNotice('Video uploaded. Your entry is private until an operator approves it.')
    await load()
   }else{
    if(own)throw Error('The local demo allows one creator entry.')
    const clip:Entry={id:'local-entry',author_id:me,title:title.trim(),creation_mode:mode,status:'approved',vote_count:0,media_path:'',created_at:new Date().toISOString(),src:preview}
    // Transfer the selected blob URL to the local gallery (revoke on unmount).
    setEntries(xs=>[...xs,clip]);setNotice('Added to this device’s preview. No video or vote was uploaded.')
   }
   setFile(null);setPreview('');setConsent(false);setView('watch')
  }catch(e){setError(e instanceof Error?e.message:'Submission failed.')}finally{setBusy(false)}
 }
 async function vote(){
  if(!candidate||!canVote||candidate===own?.id)return
  const id=candidate;setBusy(true);setError('')
  try{
   if(live){const {error}=await live.client.from('flixio_video_votes').insert({voter_id:me,challenge_id:challenge.id,entry_id:id});if(error){await load();throw Error('The ballot was not accepted. You may already have voted; check the refreshed result.')}await load()}
   else{setEntries(xs=>xs.map(x=>x.id===id?{...x,vote_count:x.vote_count+1}:x));setBallot(id)}
   setCandidate(null);setNotice(live?'Ballot recorded.':'Test vote recorded on this device only.')
  }catch(e){setCandidate(null);setError(e instanceof Error?e.message:'Vote could not be recorded.')}finally{setBusy(false)}
 }
 const leader=approved.reduce((n,e)=>Math.max(n,e.vote_count),0),leaders=approved.filter(e=>leader>0&&e.vote_count===leader)
 return <section className="unfold-player premiere" ref={ref} aria-label="FLIXIO Premiere">
  <header className="premiere-header"><span className="unfold-kicker"><span className="unfold-dot"/> OPEN CREATIVE PILOT</span><h2 tabIndex={-1} data-premiere-focus>{challenge.title}<span>.</span></h2><p>{challenge.brief}</p><p className="premiere-brief-note">AI or original footage. One entry and one ballot per challenge.</p><div className="premiere-meta"><span><Film size={15}/> 9:16 recommended</span><span><ShieldCheck size={15}/> {live?'Reviewed entries':'Local test only'}</span><span><Vote size={15}/> One ballot</span></div></header>
  <div className="premiere-tabs"><button className={view==='watch'?'active':''} aria-pressed={view==='watch'} onClick={()=>{setView('watch');setError('')}}><Play size={16}/> Watch &amp; vote</button><button className={view==='create'?'active':''} aria-pressed={view==='create'} onClick={()=>{setView('create');setError('')}} disabled={busy}><Sparkles size={16}/> Create a film</button></div>
  {error&&<p className="premiere-error" role="alert">{error}</p>}{notice&&<p role="status" className="premiere-notice"><Check size={15}/>{notice}</p>}
  {!ready&&live?<div className="panel empty"><p>Waiting for the connected Premiere workspace.</p><button className="outline" onClick={()=>void load()}>Retry</button></div>:view==='watch'?<>
   {live&&<div className="premiere-row"><span>{approved.length} approved {approved.length===1?'film':'films'}</span><button className="outline" onClick={()=>void load()}>Refresh</button></div>}
   {!live&&<p className="premiere-disclaimer">Two illustrative silent motion studies, not AI-generated films or actual community submissions. Try a local vote or upload your own film.</p>}
   {ballot&&<div className="premiere-standing"><Trophy size={21}/><div><strong>{leaders.length===1?'Current leader: '+leaders[0].title:leaders.length>1?'Current leaders are tied.':'No current leader.'}</strong><small>{live?'Real ballots from approved accounts. Voting is still open.':'Local test result, not a community ranking.'}</small></div></div>}
   <div className="premiere-grid">{approved.map(entry=><VideoTile key={entry.id} entry={entry} live={live} loading={watching===entry.id} onWatch={()=>void watch(entry)} onVote={()=>setCandidate(entry.id)} selected={ballot===entry.id} canVote={canVote&&entry.author_id!==me} showCounts={!!ballot}/>)}</div>
   {approved.length<2&&<div className="panel empty"><Film size={26}/><h3>Waiting for films.</h3><p>Voting opens when at least two films have been approved.</p></div>}
   {candidate&&!ballot&&<div className="premiere-confirm"><div><strong>Vote for {approved.find(e=>e.id===candidate)?.title}?</strong><p>One ballot per challenge. You cannot change it.</p></div><button className="outline" disabled={busy} onClick={()=>setCandidate(null)}>Cancel</button><button className="primary" disabled={busy} onClick={()=>void vote()}>{busy?'Recording…':'Confirm ballot'}</button></div>}
   {own&&live&&own.status!=='approved'&&<div className="premiere-own"><strong>Your film · {own.status}</strong><p>{own.title}</p>{own.status==='pending'&&<><button className="outline" disabled={watching===own.id} onClick={()=>void watch(own)}>Check uploaded video</button>{own.src&&<video controls playsInline preload="metadata" src={own.src}/>}<button className="outline" onClick={()=>setView('create')}>Resume upload</button></>}</div>}
   <button className="primary crew-start" onClick={()=>setView('create')}><Sparkles size={17}/> Enter the challenge <ArrowRight size={17}/></button>
  </>:<div className="premiere-studio">
   <div className="premiere-row"><h3>{own&&live?'Resume your entry':'Your creative process'}</h3><span>One film per creator</span></div>
   {own&&(!live||own.status!=='pending')?<div className="panel empty"><p>Your entry is already recorded. Return to the films.</p><button className="outline" onClick={()=>setView('watch')}>View films</button></div>:<>
   {!own&&<div className="premiere-methods"><button className={mode==='ai'?'active':''} aria-pressed={mode==='ai'} onClick={()=>setMode('ai')}><Sparkles size={21}/><strong>Make with AI</strong><small>Use your own generator</small></button><button className={mode==='original'?'active':''} aria-pressed={mode==='original'} onClick={()=>setMode('original')}><Film size={21}/><strong>Make it yourself</strong><small>Film or edit on your device</small></button></div>}
   {!own&&mode==='ai'&&<section className="premiere-prompt"><span className="unfold-kicker">AI DIRECTOR BRIEF</span><h3>Direct your own video.</h3><p>Edit this starting prompt or write your own. FLIXIO does not call a generator or buy credits.</p><label htmlFor={"premiere-prompt-"+challenge.id}>Video prompt</label><textarea id={"premiere-prompt-"+challenge.id} value={prompt} onChange={e=>setPrompt(e.target.value)} rows={5} maxLength={1500}/><div className="premiere-actions"><button className="outline" disabled={!prompt.trim()} onClick={()=>void copyPrompt()}><Copy size={17}/> Copy prompt</button><a className="outline" href="https://app.pixverse.ai/" target="_blank" rel="noopener noreferrer">Open PixVerse <ArrowUpRight size={16}/></a></div><small>PixVerse is for users aged 18+. Its free output is for non-commercial use. Check your generator’s credits and display rights before uploading; use any permitted AI generator. Download the resulting MP4, then upload below.</small></section>}
   {!own&&<label className="premiere-field">Film title<input value={title} maxLength={80} onChange={e=>setTitle(e.target.value)} placeholder="Give your film a title"/></label>}
   {own&&<p className="premiere-disclaimer">Reserved film: {own.title}. Only upload if no video has been uploaded; replacement requires operator review.</p>}
   <label className="premiere-upload"><Upload size={25}/><strong>{checking?'Checking video…':file?file.name:'Choose video from device'}</strong><small>MP4 or WebM · 1–15 seconds · maximum 8 MB</small><input type="file" aria-label="Choose video from device" accept="video/mp4,video/webm" disabled={busy} onChange={e=>void chooseFile(e.target.files?.[0])}/></label>
   {preview&&<div className="premiere-file-preview"><video src={preview} controls playsInline preload="metadata" aria-label="Your video preview"/><small>{file&&displaySize(file.size)}</small></div>}
   <label className="premiere-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I have permission to use this footage, audio and any likenesses, and have correctly identified how it was made.</label>
   <button className="primary crew-start" disabled={!file||checking||!consent||busy||(!own&&!title.trim())} onClick={()=>void submit()}>{busy?'Uploading…':live?'Submit for review':'Add to local preview'} <ArrowRight size={17}/></button>
   <small className="premiere-disclaimer">{live?'Your video is stored privately. It becomes available to approved members only after moderation. Playback uses short-lived access links.':'This offline demo keeps each challenge’s footage and ballots in memory until you leave Premiere or reload. Nothing is sent.'}</small></>}
  </div>}
 </section>
}
export function Premiere({live,onBack}:{live?:Live;onBack:()=>void}){
 const [active,setActive]=useState<ChallengeId>(challenges[0].id),[visited,setVisited]=useState<ChallengeId[]>([challenges[0].id])
 function selectChallenge(id:ChallengeId){setVisited(xs=>xs.includes(id)?xs:[...xs,id]);setActive(id)}
 return <section className="unfold-player premiere-shell" aria-label="Premiere challenges">
  <div className="unfold-player-top"><button className="unfold-plain" onClick={onBack}><ArrowLeft size={18}/> Back to home</button><span><Clapperboard size={17}/> PREMIERE</span></div>
  <div className="premiere-challenge-strip" role="group" aria-label="Creative challenges">{challenges.map((c,i)=><button key={c.id} className={active===c.id?'active':''} aria-pressed={active===c.id} aria-label={c.title+' challenge'} onClick={()=>selectChallenge(c.id)}><span className="premiere-challenge-photo" style={{backgroundImage:'url("'+c.art+'")'}} aria-hidden="true"/><span className="premiere-challenge-card-copy"><small>0{i+1} · {c.label}</small><strong>{c.title}</strong></span>{active===c.id&&<Check size={14}/>}</button>)}</div>
  {challenges.filter(c=>visited.includes(c.id)).map(c=><div key={c.id} hidden={c.id!==active}><PremiereRound live={live} challenge={c} active={c.id===active}/></div>)}
 </section>
}
export function PremiereTeaser({onOpen}:{onOpen:()=>void}){
 return <section className="premiere-teaser"><div className="premiere-teaser-copy"><span className="unfold-kicker"><span className="unfold-dot"/> THE FLIXIO PREMIERE</span><h2>Make the film.<br/><span>Win the room.</span></h2><p>Three creative challenges. AI or original video. Real people choose their favourites.</p><button className="primary" onClick={onOpen}><Clapperboard size={18}/> Enter Premiere <ArrowRight size={16}/></button></div><div className="premiere-teaser-art" aria-hidden="true"><div style={{backgroundImage:'url("images/13408426.jpg")'}}><span>01 / CITY</span></div><div style={{backgroundImage:'url("images/757142.jpg")'}}><span>02 / LAND</span></div><b><Vote size={17}/> YOU DECIDE</b></div></section>
}
