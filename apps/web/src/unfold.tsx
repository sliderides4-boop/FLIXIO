import {useEffect,useRef,useState} from 'react'
import {downloadSplitCard} from './split-card'
import {CrewGame} from './crew'
import {Premiere,PremiereTeaser} from './premiere'
import type {SupabaseClient} from '@supabase/supabase-js'
import {pathCodes,inviteTokens,tokenPath,isPath,parseCrewLink} from './split-protocol'
import type {PathCode,CrewInvite} from './split-protocol'
import {ArrowLeft,ArrowRight,ArrowUpRight,Check,CirclePlay,Clapperboard,Clock,GitBranch,Plus,RotateCcw,Share2,Trash2,Waypoints,UsersRound,LockKeyhole,Split,Compass,Copy,Download,MessageCircle} from 'lucide-react'
export type Story={id:string;title:string;topic:string;beats:string[];mine?:boolean;status?:'pending'|'approved'|'rejected';sample?:boolean;image?:string}
export type StoryInput={title:string;topic:string;beats:string[]}
const genres=['Culture','Travel','Music','Design','Technology']
export const originals:Story[]=[
 {id:'after-hours',title:'The last bus',topic:'Culture',sample:true,image:'images/13408426.jpg',beats:["Harare, just after sunset. Your phone has 2% battery when a stranger hands you a sealed envelope. ‘Open it at the station.’ Your bus is leaving. What do you do?","Follow the clue","Catch the bus","At the station, the envelope contains a sketch of a mural and a note: ‘Find the artist before midnight.’ A cafe nearby is still open.","Ask at the cafe","Follow the mural","The barista recognises the sketch. You meet a young artist who invites you to help paint a community wall. A mystery becomes a new collaboration.","You find the mural at a small gallery. Behind it is a guestbook full of stories. You add your own and leave the next clue.","On the bus, you hear someone humming the melody drawn on the envelope. They notice it in your hand.","Ask about the melody","Keep the envelope","The stranger turns out to be a musician launching a secret acoustic show. You arrive as the first guest.","You get home safely and photograph the sketch. Tomorrow you can share it with a friend and start a different adventure."]},
 {id:'one-take',title:'One take only',topic:'Music',sample:true,image:'images/12575726.jpg',beats:["A producer gives you sixty seconds in a tiny studio. Your best friend says play the polished beat. You have a raw idea nobody has heard.","Use the polished beat","Play the raw idea","The track sounds clean, but the producer wants an unexpected twist.","Change the rhythm","Bring in a voice","The new rhythm brings the room to life. You turn a familiar beat into something recognisably yours.","Your friend's voice becomes the hook. Two creators make a better track together.","The room goes quiet. The producer hears potential and asks what you need to finish it.","Ask for feedback","Invite a collaborator","You leave with specific notes and a plan for a stronger second take.","A musician joins the session. The unfinished idea becomes a duet you never expected."]},
 {id:'hidden-route',title:'Beyond the mist',topic:'Travel',sample:true,image:'images/757142.jpg',beats:["At Victoria Falls, you have an afternoon to tell one story. Everyone shoots the same iconic view. You want a different angle.","Find a local story","Follow the water safely","A guide tells you about the people who care for the landscape. You have time for one interview.","Ask about traditions","Ask about conservation","Your story becomes an account of living culture, told with permission and the guide's perspective.","You make a short piece showing how visitors can care for the place.","From the public viewpoint, the light changes. Two possible shots emerge.","Shoot the mist","Capture the sound","You catch a fleeting rainbow. The result is a quiet visual story about noticing small moments.","You record a soundscape from the safe public path, turning the noise into a new creative piece."]},
 {id:'last-slot',title:'The last slot',topic:'Design',sample:true,beats:["You and your friend made a one-minute film for a rooftop screening. The host has one slot left. The file on your phone is polished, but the best moment is in a rough second cut. They need your answer now.","Show the cut we finished together","Ask for a minute to try the rough cut","Your friend nods. Then they ask if the film can play without an introduction. The host offers you the mic anyway. You know people may miss how much of it was your friend's idea.","Let the film introduce itself","Ask your friend to take the mic","The room goes quiet halfway through. Afterward someone stops your friend to ask how they made the final shot. The work spoke first.","Your friend says one sentence about the shot you nearly deleted. When it plays, the room notices it. Afterward they ask you to help make a longer version.","The host can hold the slot for a minute. Your friend loves the rough cut too, but says one shot of their face is too personal for the crowd. There is time for only one change.","Cut the shot and keep the slot","Give up the slot and finish it together","You replace the shot with a view of an empty chair. The audience reads something in the silence you hadn't planned. Your friend says the new shot feels more like your film.","You pass on the slot. On the stairs your friend sketches a different ending on the back of the program. Another guest asks when they can watch the next cut."]}
]
const labels=['Opening scene','First choice A','First choice B','Scene if A','Choice A1','Choice A2','Ending A1','Ending A2','Scene if B','Choice B1','Choice B2','Ending B1','Ending B2']
const short=new Set([1,2,4,5,9,10])
export function linkedOriginal(){const id=new URLSearchParams(window.location.search).get('drop');return originals.some(x=>x.id===id)?id:null}
type PlayMode='solo'|'duo'|'remote'
type HomeMode=PlayMode|'crew'
function linkedCrew(){return linkedOriginal()?parseCrewLink(window.location.hash):null}
function linkedDuo():PathCode|null{
 const url=new URL(window.location.href)
 if(!linkedOriginal())return null
 const params=new URLSearchParams(url.hash.slice(1));if(params.has('crew')||params.has('crewresult'))return null
 const token=params.get('duo')
 return tokenPath(token)
}
function originalLink(id:string,path:PathCode){
 const url=new URL(window.location.href);url.search='';url.hash='';url.searchParams.set('drop',id)
 // Fragment stays client-side. A token is an outcome indicator, not a login or secret.
 url.hash=new URLSearchParams({duo:inviteTokens[pathCodes.indexOf(path)]}).toString()
 return url.href
}
function linkedResult():[PathCode,PathCode]|null{
 if(!linkedOriginal())return null
 const params=new URLSearchParams(window.location.hash.slice(1))
 if(params.has('duo')||params.has('crew')||params.has('crewresult'))return null
 const pieces=(params.get('result')||'').split('.')
 if(pieces.length!==2)return null
 const a=tokenPath(pieces[0]),b=tokenPath(pieces[1])
 return a&&b?[a,b]:null
}
function resultLink(id:string,a:PathCode,b:PathCode){
 const url=new URL(originalLink(id,a))
 url.hash=new URLSearchParams({result:inviteTokens[pathCodes.indexOf(a)]+'.'+inviteTokens[pathCodes.indexOf(b)]}).toString()
 return url.href
}
type Relation='same'|'late'|'early'
const relation=(a:PathCode,b:PathCode):Relation=>a===b?'same':a[0]===b[0]?'late':'early'
const comparisonTitle=(a:PathCode,b:PathCode)=>a===b?'Same wavelength.':'Two minds. Two endings.'
const comparisonText=(a:PathCode,b:PathCode)=>a===b?'You both made the same choices.':a[0]===b[0]?'You took the same first step, then chose different endings.':'Your paths diverged at the first choice.'
function outcome(story:Story,path:PathCode){return story.beats[(path[0]==='0'?6:11)+Number(path[1])]}
function routeText(story:Story,path:PathCode){return story.beats[1+Number(path[0])]+' → '+story.beats[(path[0]==='0'?4:9)+Number(path[1])]}
const hosted=()=>window.location.protocol==='https:'||window.location.protocol==='http:'
const phases=[[0,1,2],[3,4,5,6,7],[8,9,10,11,12]]
const blank=()=>Array.from({length:13},()=> '')
export function validStory(beats:unknown):beats is string[]{return Array.isArray(beats)&&beats.length===13&&beats.every((v,i)=>typeof v==='string'&&v.trim().length>0&&v.length<=(short.has(i)?52:280))}
function EndingMap({paths,active}:{paths:string[];active:PathCode}){
 return <div className="ending-map"><div><strong>Ending collection</strong><span>{paths.length} / 4 discovered</span></div><div className="ending-slots">{pathCodes.map((p,i)=><span key={p} className={(paths.includes(p)?'found ':'')+(p===active?'current':'')} aria-label={`Ending ${i+1}: ${paths.includes(p)?'discovered':'not discovered'}`}>{paths.includes(p)?<Check size={15}/>:<LockKeyhole size={13}/>}<b>0{i+1}</b></span>)}</div></div>
}
function SplitReveal({story,a,b,remote=false,receipt=false}:{story:Story;a:PathCode;b:PathCode;remote?:boolean;receipt?:boolean}){
 const [cardStatus,setCardStatus]=useState(''),[busy,setBusy]=useState(false)
 async function saveCard(){if(busy)return;setBusy(true);try{await downloadSplitCard(story.title,relation(a,b));setCardStatus('Your spoiler-free result card is ready.')}catch{setCardStatus('Image export unavailable. You can still share the text result.')}finally{setBusy(false)}}
 return <section className="split-reveal" aria-label="Split results">
  <div className="split-result-head"><div className="split-reveal-mark"><Split size={24}/></div><span className="unfold-kicker">SPLIT REVEAL · {story.title}</span><h3 tabIndex={-1} data-player-focus>{comparisonTitle(a,b)}</h3><p>{comparisonText(a,b)}</p></div>
  <div className="split-path-summary"><span><GitBranch size={15}/> {a[0]===b[0]?'Same first choice':'Different first choices'}</span><span><Split size={15}/> {a===b?'Same ending':'Different endings'}</span></div>
  <div className="split-result-grid">{([a,b] as PathCode[]).map((r,i)=><div className={'split-result '+(i===1?'your-result':'')} key={i}><span>{receipt?i===0?'FIRST ROUTE':'SECOND ROUTE':i===0?remote?'FRIEND’S ROUTE':'PLAYER 1':remote?'YOUR ROUTE':'PLAYER 2'}</span><strong>Ending 0{pathCodes.indexOf(r)+1}</strong><small>{routeText(story,r)}</small><p>{outcome(story,r)}</p></div>)}</div>
  <div className="split-card-export"><div><strong>Keep the comparison.</strong><small>A shareable image, without revealing either ending.</small></div><button className="outline" disabled={busy} onClick={()=>void saveCard()}><Download size={17}/> {busy?'Preparing…':'Save result card'}</button></div>
  {cardStatus&&<p role="status" className="split-disclaimer">{cardStatus}</p>}
  <p className="split-disclaimer">This compares story choices, not personalities. {(remote||receipt)&&'Anyone with this link can view its encoded routes; it does not verify a player’s identity.'}</p>
 </section>
}
function ReturnResult({story,a,b}:{story:Story;a:PathCode;b:PathCode}){
 const [message,setMessage]=useState(()=>a===b?'We chose the same ending! What made you pick your route?':'We found different endings! Which choice made the difference?'),[status,setStatus]=useState(''),[fallback,setFallback]=useState(false)
 const link=resultLink(story.id,a,b)
 const payload=()=>message.trim()+' '+link
 async function copy(){try{await navigator.clipboard.writeText(payload());setStatus('Result copied. Paste it into your chat.');setFallback(false)}catch{setStatus('Copy the message and link below.');setFallback(true)}}
 async function share(){try{await navigator.share({title:'FLIXIO Split result',text:message.trim(),url:link})}catch(error){if(!(error instanceof DOMException&&error.name==='AbortError'))await copy()}}
 return <section className="split-return" aria-label="Send result back"><div className="split-return-title"><div className="split-reveal-mark"><MessageCircle size={21}/></div><div><span className="unfold-kicker">CLOSE THE LOOP</span><h3>Send result back.</h3><p>Share a spoiler-free reply. Your friend can open the comparison without replaying.</p></div></div><label>Your message<textarea value={message} onChange={e=>setMessage(e.target.value)} maxLength={240} rows={2}/></label><div className="split-share-actions">{typeof navigator.share==='function'&&<button className="primary" onClick={()=>void share()}><Share2 size={16}/> Share result</button>}<button className="outline" onClick={()=>void copy()}><Copy size={16}/> Copy result link</button></div>{status&&<p role="status">{status}</p>}{fallback&&<textarea aria-label="Copyable result message" readOnly rows={4} value={payload()} onFocus={e=>e.currentTarget.select()}/>}<small>Nothing is sent automatically. The link contains only the fictional episode and two outcome indicators, not your name.</small></section>
}
function ResultReceipt({story,paths,onBack,onPlay}:{story:Story;paths:[PathCode,PathCode];onBack:()=>void;onPlay:()=>void}){
 const [revealed,setRevealed]=useState(false),sectionRef=useRef<HTMLElement>(null)
 useEffect(()=>{window.scrollTo({top:0,behavior:'instant'});sectionRef.current?.querySelector<HTMLElement>('[data-player-focus]')?.focus({preventScroll:true})},[revealed])
 return <section ref={sectionRef} className="unfold-player" aria-label="Shared Split result"><div className="unfold-player-top"><button className="unfold-plain" onClick={onBack}><ArrowLeft size={18}/> All drops</button><span><MessageCircle size={15}/> RESULT RECEIVED</span></div>
 {revealed?<SplitReveal story={story} a={paths[0]} b={paths[1]} receipt/>:<div className="split-handoff receipt-gate"><div className="split-orbit"><Split size={32}/></div><span className="unfold-kicker">{story.title} · SHARED COMPARISON</span><h2 tabIndex={-1} data-player-focus>A Split result is here.</h2><p>Two routes are ready to compare. Reveal them when you’re ready for the story spoilers.</p><button className="primary" onClick={()=>setRevealed(true)}>Reveal shared result <ArrowRight size={18}/></button><small>Anyone with this link can see the comparison. No account is required.</small></div>}
 <div className="ending-actions"><button className="outline" onClick={onPlay}><CirclePlay size={18}/> Play the story</button></div></section>
}
export function StoryPlayer({story,onBack,onFinish,mode='solo',friendPath=null,discovered=[],onDuo}:{story:Story;onBack:()=>void;onFinish:(id:string,path:string)=>void;mode?:PlayMode;friendPath?:PathCode|null;discovered?:string[];onDuo?:()=>void}){
 const [route,setRoute]=useState<number[]>([]),[firstPath,setFirstPath]=useState<PathCode|null>(null),[handoff,setHandoff]=useState(false),[challenge,setChallenge]=useState(''),[copyFallback,setCopyFallback]=useState(''),[copied,setCopied]=useState(false)
 const first=route[0],second=route[1],branch=first===0?3:8,done=route.length===2&&!handoff
 const scene=route.length===0?0:route.length===1?branch:branch+3+second
 const options=route.length===0?[1,2]:[branch+1,branch+2]
 const code=done&&isPath(route.join(''))?route.join('') as PathCode:null
 const other=mode==='remote'?friendPath:firstPath
 const comparing=mode!=='solo'&&done&&other&&code
 const stage=mode==='duo'?firstPath?'PLAYER 2':'PLAYER 1':mode==='remote'?'YOUR TURN':'SOLO PLAY'
 const focusRef=useRef<HTMLElement>(null)
 const allFound=[...new Set([...discovered,...(code?[code]:[])])].filter(isPath)
 useEffect(()=>{window.scrollTo({top:0,behavior:'instant'});focusRef.current?.querySelector<HTMLElement>('[data-player-focus]')?.focus({preventScroll:true})},[handoff,done,scene])
 function reset(){setRoute([]);setFirstPath(null);setHandoff(false);setChallenge('');setCopyFallback('');setCopied(false)}
 async function copyChallenge(){
  if(!code||!story.sample||!hosted())return
  const link=originalLink(story.id,code),message=`We both get two choices. Will we find the same ending? Play my FLIXIO Split: ${link}`
  try{await navigator.clipboard.writeText(message);setChallenge('Split link copied. Send it to a friend.');setCopyFallback('')}
  catch{setChallenge('Copy the link below and send it to a friend.');setCopyFallback(link)}
 }
 async function shareChallenge(){
  if(!code||!story.sample||!hosted()||!navigator.share)return
  try{await navigator.share({title:'FLIXIO Split',text:'Will we find the same ending? Play my Split.',url:originalLink(story.id,code)})}
  catch(error){if(!(error instanceof DOMException&&error.name==='AbortError'))await copyChallenge()}
 }
 function pick(n:number){
  const next=[...route,n];setRoute(next)
  if(next.length!==2)return
  const result=next.join('') as PathCode
  onFinish(story.id,result)
  if(mode==='duo'&&!firstPath){setFirstPath(result);setHandoff(true)}
 }
 if(handoff)return <section ref={focusRef} className="unfold-player" aria-label="Split pass and play"><div className="unfold-player-top"><button className="unfold-plain" onClick={onBack}><ArrowLeft size={18}/> All drops</button><span><UsersRound size={16}/> SPLIT · 1 OF 2</span></div><div className="split-handoff"><div className="split-orbit"><LockKeyhole size={31}/></div><span className="unfold-kicker">FIRST ROUTE SEALED</span><h2 tabIndex={-1} data-player-focus>Pass the screen.</h2><p>Player 1 has made their choices. Now let Player 2 discover the story without knowing the first route.</p><button className="primary" onClick={()=>{setRoute([]);setHandoff(false)}}>Player 2, start <ArrowRight size={18}/></button><small>No outcome is shown until both players finish.</small></div></section>
 return <section ref={focusRef} className="unfold-player" aria-label="Interactive story player">
  <div className="unfold-player-top"><button className="unfold-plain" onClick={onBack}><ArrowLeft size={18}/> All drops</button><span><GitBranch size={15}/> {done?'ENDING UNLOCKED':`SCENE ${route.length+1} OF 2`}</span></div>
  <div className="play-mode"><span><span className="status-dot"/>{stage}</span>{mode==='remote'?<span><LockKeyhole size={13}/> Friend's route hidden until reveal</span>:mode==='duo'?<span><UsersRound size={14}/> Pass & play</span>:<span>Make it yours</span>}</div>
  <div className="unfold-progress" aria-label={`${route.length} of 2 decisions`}>{[0,1].map(i=><i className={i<route.length?'filled':i===route.length?'active':''} key={i}/>)}</div>
  {!comparing&&<div className={'unfold-scene '+(story.image?'with-image':'')+' scene-phase-'+route.length} style={story.image?{backgroundImage:`linear-gradient(0deg,#101014 1%,#101014e8 40%,#10101444),url("${story.image}")`}:undefined}>
   <div className="scene-top"><span className="unfold-tag">{story.topic} · {story.sample?'Fictional original':'Creator drop'}</span><span className="scene-number">0{route.length+1}</span></div>
   <div className="scene-text" key={scene} aria-live="polite"><p className="unfold-kicker">{done?'YOUR OUTCOME':route.length?'THE STORY CHANGES':'YOU ARE THE MAIN CHARACTER'}</p><h2 tabIndex={-1} data-player-focus>{done?'Your story ends here.':story.title}</h2><p>{story.beats[scene]}</p></div>
  </div>}
  {done&&code?<>{!comparing&&<div className="unfold-ending"><div><Check size={19}/><span><strong>Your route</strong><small>{routeText(story,code)}</small></span></div></div>}
   {comparing&&<SplitReveal story={story} a={other} b={code} remote={mode==='remote'}/>}
   {comparing&&mode==='remote'&&story.sample&&hosted()&&<ReturnResult story={story} a={other} b={code}/>}
   <EndingMap paths={allFound} active={code}/>
   <div className="ending-actions"><button className="primary" onClick={reset}><RotateCcw size={17}/> {mode==='duo'?'Play another Split':'Try another ending'}</button>{mode==='solo'&&onDuo&&<button className="outline" onClick={onDuo}><UsersRound size={18}/> Play together</button>}<button className="outline" onClick={async()=>{try{await navigator.clipboard.writeText(`I played “${story.title}” on FLIXIO. My route: ${routeText(story,code)}.`);setCopied(true)}catch{setCopied(false);setChallenge('Clipboard unavailable. You can select and copy your route above.')}}}><Share2 size={16}/>{copied?'Route copied':'Copy my route'}</button></div>
  </>:<div className="unfold-choices"><div className="choice-prompt"><p>WHAT DO YOU DO?</p><span>Choose one · no wrong answer</span></div>{options.map((i,n)=><button key={i} onClick={()=>pick(n)}><span className="choice-letter">{n===0?'A':'B'}</span><strong>{story.beats[i]}</strong><ArrowRight size={18}/></button>)}</div>}
  {story.sample&&done&&hosted()&&<div className="unfold-challenge"><div><span className="unfold-kicker"><UsersRound size={14}/> CHALLENGE A FRIEND</span><h3>Will you make the same choices?</h3><p>Send a Split invite. Your route stays hidden in the player until your friend finishes. No account required.</p></div><div className="split-share-actions">{typeof navigator.share==='function'&&<button className="primary" onClick={()=>void shareChallenge()}><Share2 size={17}/> Share invite</button>}<button className="outline" onClick={()=>void copyChallenge()}><Copy size={17}/> Copy challenge</button></div>{challenge&&<p role="status">{challenge}</p>}{copyFallback&&<input aria-label="Shareable challenge link" readOnly value={copyFallback} onFocus={e=>e.currentTarget.select()}/>}</div>}
  <footer className="unfold-player-footer"><Waypoints size={17}/> Two choices. Four possible endings. Your decisions change what you see.</footer>
 </section>
}
function StoryEditor({onCancel,onSave,busy,live}:{onCancel:()=>void;onSave:(s:StoryInput)=>Promise<boolean>|boolean;busy:boolean;live:boolean}){
 const [title,setTitle]=useState(''),[topic,setTopic]=useState('Culture'),[beats,setBeats]=useState(blank),[phase,setPhase]=useState(0),[preview,setPreview]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState('')
 const valid=title.trim().length>0&&title.length<=80&&validStory(beats)
 const phaseOk=title.trim().length>0&&phases[phase].every(i=>beats[i].trim().length>0)
 async function save(){if(!valid||saving||busy)return;setSaving(true);setError('');try{if(!await onSave({title:title.trim(),topic,beats:beats.map(x=>x.trim())}))setError('Could not save this drop. Your work is still here.')}catch{setError('Could not save this drop. Your work is still here.')}finally{setSaving(false)}}
 if(preview)return <StoryPlayer story={{id:'draft',title,topic,beats}} onBack={()=>setPreview(false)} onFinish={()=>{}}/>
 return <section className="unfold-editor">
  <button className="unfold-plain" onClick={onCancel}><ArrowLeft size={18}/> Back to drops</button>
  <header><span className="unfold-kicker">CREATOR MODE</span><h1>Make a drop<span>.</span></h1><p>Build a two-decision episode. Your audience gets to choose their own ending.</p></header>
  <div className="editor-steps" aria-label="Creation progress">{['Opening','Path A','Path B'].map((s,i)=><button key={s} className={phase===i?'active':''} aria-pressed={phase===i} onClick={()=>setPhase(i)}><span>0{i+1}</span>{s}</button>)}</div>
  <div className="editor-panel panel">{phase===0&&<div className="story-meta"><label>Title<input aria-label="Story title" value={title} onChange={e=>setTitle(e.target.value)} maxLength={80} placeholder="A title that makes people curious"/></label><label>Genre<select aria-label="Story genre" value={topic} onChange={e=>setTopic(e.target.value)}>{genres.map(g=><option key={g}>{g}</option>)}</select></label></div>}
  {phase!==0&&<p className="editor-context"><GitBranch size={18}/> This path begins when the player chooses <strong>{beats[phase]||'an opening option'}.</strong></p>}
  {phases[phase].map(i=><label key={i}>{labels[i]}<span className="field-count">{beats[i].length}/{short.has(i)?52:280}</span>{short.has(i)?<input value={beats[i]} aria-label={labels[i]} onChange={e=>setBeats(b=>b.map((v,j)=>j===i?e.target.value:v))} maxLength={52} placeholder="A clear action"/>:<textarea value={beats[i]} aria-label={labels[i]} onChange={e=>setBeats(b=>b.map((v,j)=>j===i?e.target.value:v))} maxLength={280} rows={3} placeholder={i===0?'Set the scene and put your audience in it.':'What happens on this path?'}/>}</label>)}
  </div>{error&&<p className="error" role="alert">{error}</p>}
  <div className="editor-actions">{phase>0&&<button className="outline" onClick={()=>setPhase(p=>p-1)}><ArrowLeft size={16}/> Previous</button>}{phase<2?<button className="primary" disabled={!phaseOk} onClick={()=>setPhase(p=>p+1)}>Next path <ArrowRight size={17}/></button>:<><button className="outline" disabled={!valid} onClick={()=>setPreview(true)}><CirclePlay size={17}/> Test play</button><button className="primary" disabled={!valid||saving||busy} onClick={()=>void save()}>{saving?'Saving…':live?'Submit for review':'Save local drop'} <ArrowUpRight size={17}/></button></>}</div>
  <p className="unfold-note">{live?'New drops are private to you until approved. Every branch is reviewed.':'This is private device-local creation. Nothing is published to the community.'}</p>
 </section>
}
export function Unfold({stories,onCreate,onDelete,busy=false,live=false,onOpenFeed,progress,setProgress,premiereLive}:{stories:Story[];premiereLive?:{client:SupabaseClient;uid:string};onCreate:(s:StoryInput)=>Promise<boolean>|boolean;onDelete?:(id:string)=>void;busy?:boolean;live?:boolean;onOpenFeed:()=>void;progress:Record<string,string[]>;setProgress:(id:string,path:string)=>void}){
 const [selected,setSelected]=useState<string|null>(linkedOriginal),[mode,setMode]=useState<HomeMode>(()=>linkedCrew()?'crew':linkedDuo()?'remote':'solo'),[crew,setCrew]=useState<CrewInvite|null>(linkedCrew),[crewStory,setCrewStory]=useState('after-hours'),[friendPath,setFriendPath]=useState<PathCode|null>(linkedDuo),[receipt,setReceipt]=useState(linkedResult),[round,setRound]=useState(0),[editing,setEditing]=useState(false),[filter,setFilter]=useState('All'),[notice,setNotice]=useState('')
 const [premiere,setPremiere]=useState(false)
 const catalog=[...originals,...stories.filter(x=>validStory(x.beats))]
 const story=catalog.find(x=>x.id===selected)
 useEffect(()=>{window.scrollTo({top:0,behavior:'instant'})},[selected,editing])
 // Pasting a new fragment link for the same built-in episode does not reload
 // the document. Reinitialize the round instead of leaving the old reveal open.
 useEffect(()=>{
  const syncLink=()=>{
   const id=linkedOriginal();if(!id||window.location.hash==='#main')return
   const incoming=linkedDuo(),crewIncoming=linkedCrew()
   setSelected(id);setCrew(crewIncoming);setMode(crewIncoming?'crew':incoming?'remote':'solo');setFriendPath(incoming);setReceipt(linkedResult());setEditing(false);setPremiere(false);setRound(r=>r+1)
  }
  window.addEventListener('hashchange',syncLink)
  return ()=>window.removeEventListener('hashchange',syncLink)
 },[])
 function play(id:string,nextMode:HomeMode='solo'){setSelected(id);setMode(nextMode);setCrew(null);setFriendPath(null);setReceipt(null);if(linkedOriginal()){const u=new URL(window.location.href);u.searchParams.delete('drop');u.hash='';window.history.replaceState(null,'',u)};setRound(r=>r+1)}
 function exit(){setSelected(null);setMode('solo');setCrew(null);setFriendPath(null);setReceipt(null);if(linkedOriginal()){const u=new URL(window.location.href);u.searchParams.delete('drop');u.hash='';window.history.replaceState(null,'',u)}}
 if(premiere)return <Premiere live={premiereLive} onBack={()=>setPremiere(false)}/>
 if(story&&mode==='crew')return <CrewGame key={story.id+round} story={story} initial={crew} onBack={exit} onRestart={()=>play(story.id,'crew')} onFinish={setProgress}/>
 if(story&&receipt&&story.sample)return <ResultReceipt key={story.id+round} story={story} paths={receipt} onBack={exit} onPlay={()=>play(story.id)}/>
 if(story)return <StoryPlayer key={story.id+round} story={story} mode={mode==='crew'?'solo':mode} friendPath={friendPath} discovered={progress[story.id]||[]} onDuo={()=>play(story.id,'duo')} onBack={exit} onFinish={setProgress}/>
 if(editing)return <StoryEditor busy={busy} live={live} onCancel={()=>setEditing(false)} onSave={async value=>{const ok=await onCreate(value);if(ok){setEditing(false);setNotice(live?'Submitted. Your drop awaits review.':'Your drop is saved on this device.')}return ok}}/>
 const featured=originals[0],shown=catalog.filter(s=>(filter!=='All'||s.id!==featured.id)&&(filter==='All'||s.topic===filter)),count=catalog.filter(s=>progress[s.id]?.length).length
 return <div className="unfold-home">
  <div className="unfold-heading"><div><span className="unfold-kicker"><span className="unfold-dot"/> FLIXIO / CREATOR CULTURE</span><h1>Make it<span>.</span><br/>Premiere it.</h1><p>Create original films, discover new creators, and have a say in what stands out.</p></div><button className="outline unfold-create-top" onClick={()=>setEditing(true)}><Plus size={18}/> Make a drop</button></div>
  <PremiereTeaser onOpen={()=>setPremiere(true)}/>
  <div className="unfold-feature"><div className="unfold-feature-art" style={{backgroundImage:`linear-gradient(90deg,#14191dcc 0%,#101419c9 28%,#10141922 95%),linear-gradient(0deg,#0b0c0f 0%,transparent 60%),url("${featured.image}")`}}/><div className="feature-content"><div className="feature-label"><span className="unfold-tag"><Clapperboard size={14}/> FLIXIO ORIGINAL</span><span>Fictional episode</span></div><div className="feature-bottom"><span className="unfold-kicker">MYSTERY / CULTURE</span><h2>{featured.title}</h2><p>2% battery. A mysterious envelope. One choice changes your night.</p><div className="feature-meta"><span><Clock size={14}/> 1 min</span><span><GitBranch size={14}/> {progress[featured.id]?.length?progress[featured.id].length+' / 4 endings found':'4 endings'}</span></div><div className="feature-actions"><button className="primary" onClick={()=>play(featured.id,'duo')}><UsersRound size={19}/> Play together <ArrowRight size={16}/></button><button className="split-hero-action" onClick={()=>play(featured.id)}><CirclePlay size={18}/> Play now</button></div></div></div><span className="feature-index">01 / {String(originals.length).padStart(2,'0')}</span></div>
  <section className="crew-home"><div className="crew-home-art" aria-hidden="true"><span>01</span><span>02</span><span>03</span><span>04</span><Split size={25}/></div><div><span className="unfold-kicker">OTHER PLAY MODES · STORY SPLIT</span><h2>Try a branching story.</h2><p>Three or four friends, hidden routes, one group reveal. {hosted()?'Pass the screen or relay links across phones.':'Pass this device to each player.'}</p></div><div className="crew-home-actions"><select aria-label="Crew episode" value={catalog.some(s=>s.id===crewStory)?crewStory:featured.id} onChange={e=>setCrewStory(e.target.value)}>{catalog.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select><button className="primary" onClick={()=>play(catalog.some(s=>s.id===crewStory)?crewStory:featured.id,'crew')}><UsersRound size={18}/> Start Crew <ArrowRight size={16}/></button></div></section>
  <div className="unfold-strip"><div><strong>Your ending collection</strong><span>Find the unexpected.</span></div><div className="unfold-metric"><span><Compass size={19}/></span><div><b>{count} played</b><small>{live?'This session':'On this device'}</small></div></div></div>
  <div className="unfold-section-head"><div><span className="unfold-kicker">THE DROP LIBRARY</span><h2>What will you choose?</h2></div><span>{catalog.length} episodes</span></div>
  <div className="unfold-filters" aria-label="Filter interactive stories">{['All',...genres].map(g=><button key={g} aria-pressed={filter===g} onClick={()=>setFilter(g)} className={filter===g?'active':''}>{g}</button>)}</div>
  {notice&&<p className="unfold-note" role="status">{notice}</p>}
  <div className="unfold-cards">{shown.map((s,i)=><article className="unfold-card" key={s.id}><button className={'unfold-card-art card-art-'+i%3+(s.id==='last-slot'?' last-slot-art':'')} onClick={()=>play(s.id)} aria-label={'Play '+s.title} style={s.image?{backgroundImage:`linear-gradient(0deg,#10141988,transparent),url("${s.image}")`}:undefined}><span className="unfold-tag">{s.sample?'ORIGINAL':s.status?s.status.toUpperCase():'YOUR DROP'}</span>{s.id==='last-slot'&&<span className="slot-poster" aria-hidden="true"><Clapperboard size={28}/><b>01:00</b><small>ONE SLOT LEFT</small></span>}<span className="unfold-card-play"><CirclePlay size={26}/></span></button><div className="unfold-card-copy"><div><span>{s.topic} · 4 endings</span><h3>{s.title}</h3><small>{progress[s.id]?.length?progress[s.id].length+' of 4 endings discovered':'Ready to play'}</small><div className="mini-endings" aria-hidden="true">{pathCodes.map(p=><i className={progress[s.id]?.includes(p)?'found':''} key={p}/>)}</div></div>{s.mine&&onDelete?<button className="icon-button" aria-label={'Delete '+s.title} onClick={()=>onDelete(s.id)}><Trash2 size={17}/></button>:<button className="icon-button" aria-label={'Play together: '+s.title} title='Play together' onClick={()=>play(s.id,'duo')}><UsersRound size={18}/></button>}</div></article>)}</div>
  {!shown.length&&<p className="unfold-note">No other drops in this genre yet. You can make one.</p>}
  <div className="unfold-creator"><div className="unfold-creator-icon"><Clapperboard size={25}/></div><div><h3>Turn your audience into the main character.</h3><p>No camera, editing suite or expensive video hosting needed.</p></div><button className="outline" onClick={()=>setEditing(true)}>Create <Plus size={16}/></button></div>
  <button className="unfold-plain" onClick={onOpenFeed}>Explore the community feed <ArrowUpRight size={16}/></button>
 </div>
}
