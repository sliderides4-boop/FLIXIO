import {useEffect,useRef,useState} from 'react'
import type {CSSProperties} from 'react'
import {ArrowLeft,ArrowRight,Check,ChevronRight,Copy,Download,LockKeyhole,Share2,Split,UsersRound} from 'lucide-react'
import type {Story} from './unfold'
import {crewLink,isHosted,pathCodes} from './split-protocol'
import type {CrewInvite,CrewSize,PathCode} from './split-protocol'
import {downloadCrewCard} from './split-card'
type Stage='setup'|'play'|'handoff'|'pass'|'gate'|'reveal'
const colors=['#c3a6fb','#d8fa7a','#9bdedb','#f6bf9f']
const outcome=(story:Story,path:PathCode)=>story.beats[(path[0]==='0'?6:11)+Number(path[1])]
const choiceText=(story:Story,path:PathCode)=>story.beats[1+Number(path[0])]+' → '+story.beats[(path[0]==='0'?4:9)+Number(path[1])]
function CrewProgress({size,completed,active}:{size:CrewSize;completed:number;active:boolean}){
 return <div className="crew-progress" aria-label={`${completed} of ${size} routes collected`}>{Array.from({length:size},(_,i)=><div key={i} className={i<completed?'sealed':i===completed&&active?'active':''}><span>{i<completed?<Check size={16}/>:i+1}</span><small>P{i+1}</small></div>)}</div>
}
function CrewShare({story,size,routes}:{story:Story;size:CrewSize;routes:PathCode[]}){
 const [status,setStatus]=useState(''),[fallback,setFallback]=useState(false)
 const complete=routes.length===size,url=crewLink(story.id,size,routes)
 const text=complete?`Our FLIXIO Crew finished ${story.title}. Open the group reveal (spoilers inside).`:`Your turn: player ${routes.length+1} of ${size} in FLIXIO Crew — ${story.title}. Make two choices, then pass the link on.`
 async function copy(){try{await navigator.clipboard.writeText(text+' '+url);setFallback(false);setStatus(complete?'Group result copied. Paste it into your group chat.':'Next-turn link copied. Send it to the next player.')}catch{setFallback(true);setStatus('Select and copy the message and link below.')}}
 async function share(){try{await navigator.share({title:complete?'FLIXIO Crew reveal':'FLIXIO Crew turn',text,url})}catch(err){if(!(err instanceof DOMException&&err.name==='AbortError'))await copy()}}
 return <section className="crew-share" aria-label={complete?'Share crew reveal':'Pass crew turn'}>
  <div><span className="unfold-kicker">{complete?'RETURN TO YOUR CREW':'KEEP THE RELAY GOING'}</span><h3>{complete?'Send the final reveal.':`Send to player ${routes.length+1}.`}</h3><p>{complete?'Everyone can open the same comparison without replaying.':'Only the next player should use this link. Pass the newest link, not an older turn.'}</p></div>
  <div className="split-share-actions">{typeof navigator.share==='function'&&<button className="primary" onClick={()=>void share()}><Share2 size={17}/> {complete?'Share crew result':'Share next turn'}</button>}<button className="outline" onClick={()=>void copy()}><Copy size={17}/> {complete?'Copy crew reveal':'Copy next turn'}</button></div>
  {status&&<p role="status">{status}</p>}{fallback&&<textarea readOnly aria-label="Copyable crew message" rows={4} value={text+' '+url} onFocus={e=>e.currentTarget.select()}/>}
  <small>Nothing is sent automatically. Links carry fictional outcome indicators, not names or proof of identity. They can be forwarded or edited; no live room or vote verification.</small>
 </section>
}
function CrewPrediction({story,size,guess,onGuess,onReveal,relay}:{story:Story;size:CrewSize;guess:number|null;onGuess:(n:number|null)=>void;onReveal:()=>void;relay:boolean}){
 return <section className="crew-prediction" aria-label="Before the reveal">
  <div className="crew-sealed-orbit" aria-hidden="true">{Array.from({length:size},(_,i)=><span key={i} style={{'--seat':i} as CSSProperties}><LockKeyhole size={21}/></span>)}<Split size={26}/></div>
  <span className="unfold-kicker">{size} ROUTES COLLECTED · {story.title}</span>
  <h2 tabIndex={-1} data-player-focus>The Crew reveal is ready.</h2>
  <p>{relay?'Before opening the shared result, make your guess.':'Before you see the endings, make a guess together.'} How many different endings did your crew reach?</p>
  <div className="crew-guesses" role="group" aria-label="Optional prediction">{Array.from({length:size},(_,i)=>i+1).map(n=><button key={n} aria-pressed={guess===n} onClick={()=>onGuess(guess===n?null:n)}><strong>{n}</strong><small>{n===1?'ending':'endings'}</small></button>)}</div>
  <button className="primary crew-start" onClick={onReveal}>Reveal crew result <ArrowRight size={18}/></button>
  <small>{guess===null?'Prediction is optional.':'Guess locked when you reveal.'} The result contains story spoilers. {relay&&"Shared links are not verified votes."}</small>
 </section>
}
function CrewReveal({story,routes,guess}:{story:Story;routes:PathCode[];guess:number|null}){
 const [open,setOpen]=useState<string|null>(null),[status,setStatus]=useState(''),[busy,setBusy]=useState(false)
 const counts=pathCodes.map((p,i)=>({p,i,n:routes.filter(r=>r===p).length}))
 const distinct=counts.filter(x=>x.n>0),same=distinct.length===1,firstCount=new Set(routes.map(p=>p[0])).size
 async function save(){if(busy)return;setBusy(true);try{await downloadCrewCard(story.title,routes.length,distinct.map(x=>x.n));setStatus('Your spoiler-free crew card is ready.')}catch{setStatus('Image unavailable in this browser.')}finally{setBusy(false)}}
 return <section className="crew-reveal" aria-label="Crew results">
  <div className="split-result-head crew-result-title"><div className="split-reveal-mark"><Split size={25}/></div><span className="unfold-kicker">CREW REVEAL · {story.title}</span><h2 tabIndex={-1} data-player-focus>{same?'The whole crew agreed.':'One story. '+distinct.length+' endings.'}</h2><p>{same?'Everyone followed exactly the same route.':firstCount===1?'Everyone started together, then some chose another ending.':'The crew separated at the very first choice.'}</p></div>
  {guess!==null&&<div className="crew-prediction-result"><div><span className="unfold-kicker">YOUR GUESS</span><b>{guess}</b></div><span className="crew-versus">→</span><div><span className="unfold-kicker">ACTUAL ENDINGS</span><b>{distinct.length}</b></div><strong>{guess===distinct.length?'Spot on.':guess<distinct.length?'More divided than you thought.':'More in sync than you thought.'}</strong></div>}
  <div className="crew-map" aria-label="Story path map">
   <div className="crew-map-heading"><span className="unfold-kicker">THE SPLIT MAP</span><p>See exactly where your crew's choices diverged. Tap an explored ending to read it.</p></div>
   <div className="crew-map-root"><span><UsersRound size={17}/></span><strong>One story · {routes.length} players</strong></div>
   <div className="crew-map-fork" aria-hidden="true"/>
   <div className="crew-map-branches">{([0,1] as const).map(branch=>{
    const items=counts.slice(branch*2,branch*2+2),total=items.reduce((sum,x)=>sum+x.n,0)
    return <div className={'crew-map-branch'+(!total?' unchosen':'')} key={branch}>
     <div className="crew-map-choice"><span className="unfold-kicker">CHOICE {branch===0?'A':'B'} · {total}/{routes.length}</span><strong>{story.beats[1+branch]}</strong><div className="crew-map-seats" aria-label={total+' players'}>{routes.map((path,index)=>path[0]===String(branch)?<span key={index}>P{index+1}</span>:null)}</div></div>
     <div className="crew-map-stem" aria-hidden="true"/>
     <div className="crew-distribution" aria-label={'Endings after choice '+(branch===0?'A':'B')}>{items.map(({p,i,n})=><div className={'crew-outcome'+(!n?' unchosen':'')} key={p}>
      {n?<><button aria-label={'Ending 0'+(i+1)+' '+n+' '+(n===1?'route':'routes')} aria-expanded={open===p} onClick={()=>setOpen(open===p?null:p)}><div className="crew-outcome-label"><span className="crew-outcome-dot" style={{background:colors[i]}}/><strong>Ending 0{i+1}</strong><span>{n} {n===1?'route':'routes'}</span><ChevronRight size={18}/></div><span className="crew-second-choice">{story.beats[(branch===0?4:9)+Number(p[1])]}</span><div className="crew-bar"><i style={{width:(n/routes.length*100)+'%',background:colors[i]}}/></div><div className="crew-map-seats">{routes.map((path,index)=>path===p?<span key={index}>P{index+1}</span>:null)}</div></button>{open===p&&<div className="crew-outcome-detail"><strong>{choiceText(story,p)}</strong><p>{outcome(story,p)}</p></div>}</>:<div className="crew-map-unseen"><span>Ending 0{i+1}</span><small>Not explored</small><LockKeyhole size={14}/></div>}
     </div>)}</div>
    </div>
   })}</div>
  </div>
  <div className="crew-discussion"><span className="unfold-kicker">CHAT AFTER THE REVEAL</span><strong>{same?'What made everyone choose the same route?':firstCount===1?'You began together. What made you split at the second choice?':'Which first choice would you defend to your friends?'}</strong><p>There is no winning or losing route. Try the unexplored endings in your next round.</p></div>
  <div className="split-card-export"><div><strong>Keep your crew result.</strong><small>Save a card without spoiling the choices.</small></div><button className="outline" disabled={busy} onClick={()=>void save()}><Download size={17}/> {busy?'Preparing…':'Save crew card'}</button></div>{status&&<p role="status" className="split-disclaimer">{status}</p>}
 </section>
}
export function CrewGame({story,initial,onBack,onRestart,onFinish}:{story:Story;initial:CrewInvite|null;onBack:()=>void;onRestart:()=>void;onFinish:(id:string,path:string)=>void}){
 const [size,setSize]=useState<CrewSize>(initial?.size||3),[mode,setMode]=useState<'local'|'relay'>(initial?'relay':'local'),[stage,setStage]=useState<Stage>(initial?(initial.complete?'gate':'play'):'setup'),[routes,setRoutes]=useState<PathCode[]>(initial?.routes||[]),[route,setRoute]=useState<number[]>([])
 const [guess,setGuess]=useState<number|null>(null)
 const section=useRef<HTMLElement>(null)
 const online=story.sample&&isHosted()
 const scene=route.length===0?0:route[0]===0?3:8
 const options=route.length===0?[1,2]:[scene+1,scene+2]
 useEffect(()=>{window.scrollTo({top:0,behavior:'instant'});section.current?.querySelector<HTMLElement>('[data-player-focus]')?.focus({preventScroll:true})},[stage,route.length])
 function pick(n:number){
  if(stage!=='play')return
  const next=[...route,n]
  if(next.length===1){setRoute(next);return}
  const path=next.join('') as PathCode,newRoutes=[...routes,path]
  onFinish(story.id,path);setRoutes(newRoutes);setRoute([])
  setStage(newRoutes.length===size?'gate':mode==='relay'?'pass':'handoff')
 }
 return <section className="unfold-player crew-player" ref={section} aria-label="Split Crew">
  <div className="unfold-player-top"><button className="unfold-plain" onClick={onBack}><ArrowLeft size={18}/> All drops</button><span><UsersRound size={17}/> FLIXIO CREW</span></div>
  {stage==='setup'?<div className="crew-setup"><div className="crew-orbit" aria-hidden="true"><span>1</span><span>2</span><span>3</span><span>4</span><Split size={31}/></div><span className="unfold-kicker">GROUP PLAY · {story.title}</span><h2 tabIndex={-1} data-player-focus>Start a Crew.</h2><p>Each friend makes two choices. Nobody sees the routes until the last player finishes.</p><div className="crew-size" aria-label="Number of players">{([3,4] as CrewSize[]).map(n=><button key={n} className={size===n?'active':''} aria-pressed={size===n} onClick={()=>setSize(n)}><UsersRound size={18}/><strong>{n} players</strong>{size===n&&<Check size={16}/>}</button>)}</div>
  <div className="crew-modes"><button aria-pressed={mode==='local'} className={mode==='local'?'active':''} onClick={()=>setMode('local')}><LockKeyhole size={19}/><span><strong>One screen</strong><small>Pass the device in person. Works offline.</small></span></button>{online&&<button aria-pressed={mode==='relay'} className={mode==='relay'?'active':''} onClick={()=>setMode('relay')}><Share2 size={19}/><span><strong>Across phones</strong><small>One friend at a time, via shareable links.</small></span></button>}</div><button className="primary crew-start" onClick={()=>setStage('play')}>Player 1, start <ArrowRight size={17}/></button></div>:<>
   <CrewProgress size={size} completed={routes.length} active={stage==='play'}/>
   {stage==='play'&&<><div className="play-mode"><span><span className="status-dot"/> PLAYER {routes.length+1} OF {size}</span><span><LockKeyhole size={14}/> Earlier routes hidden</span></div><div className="unfold-progress" aria-label={`${route.length} of 2 decisions`}>{[0,1].map(i=><i key={i} className={i<route.length?'filled':i===route.length?'active':''}/>)}</div><div className="unfold-scene crew-scene" style={story.image?{backgroundImage:`linear-gradient(0deg,#101014 1%,#101014e8 40%,#10101444),url("${story.image}")`}:undefined}><div className="scene-top"><span className="unfold-tag">CREW · {story.topic}</span><span className="scene-number">0{route.length+1}</span></div><div className="scene-text" key={scene}><p className="unfold-kicker">{route.length?'THE STORY CHANGES':'MAKE YOUR OWN CHOICE'}</p><h2 tabIndex={-1} data-player-focus>{story.title}</h2><p>{story.beats[scene]}</p></div></div><div className="unfold-choices"><div className="choice-prompt"><p>WHAT DO YOU DO?</p><span>Two choices each</span></div>{options.map((i,n)=><button key={i} onClick={()=>pick(n)}><span className="choice-letter">{n===0?'A':'B'}</span><strong>{story.beats[i]}</strong><ArrowRight size={18}/></button>)}</div></>}
   {stage==='handoff'&&<div className="split-handoff"><div className="split-orbit"><LockKeyhole size={30}/></div><span className="unfold-kicker">{routes.length} OF {size} ROUTES COLLECTED</span><h2 tabIndex={-1} data-player-focus>Pass the screen.</h2><p>Player {routes.length}'s choices are hidden. Pass the device to player {routes.length+1}.</p><button className="primary" onClick={()=>setStage('play')}>Player {routes.length+1}, start <ArrowRight size={17}/></button><small>The endings stay hidden until the entire crew finishes.</small></div>}
   {stage==='pass'&&<div className="crew-pass"><div className="split-handoff"><div className="split-orbit"><LockKeyhole size={30}/></div><span className="unfold-kicker">{routes.length} OF {size} ROUTES COLLECTED</span><h2 tabIndex={-1} data-player-focus>Your turn is sealed.</h2><p>Send the next-turn link to one friend. The final player can return the completed reveal to the group.</p></div>{online&&<CrewShare story={story} size={size} routes={routes}/>}</div>}
   {stage==='gate'&&<CrewPrediction story={story} size={size} guess={guess} onGuess={setGuess} onReveal={()=>setStage('reveal')} relay={mode==='relay'}/>}
   {stage==='reveal'&&<><CrewReveal story={story} routes={routes} guess={guess}/>{online&&<CrewShare story={story} size={size} routes={routes}/>}<button className="primary crew-start" onClick={onRestart}><UsersRound size={18}/> Start another Crew</button></>}
  </>}
 </section>
}
