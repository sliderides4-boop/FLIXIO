import {lazy,Suspense,useEffect,useState} from 'react'
import type {ReactNode} from 'react'
import {linkedOriginal} from './unfold'
const LiveWorkspace=lazy(()=>import('./live'))
export type Config={supabase_url:string;publishable_key:string;closed_preview:true}
function verifiedConfig(value:unknown):value is Config {
 if(!value||typeof value!=='object')return false
 const c=value as Partial<Config>
 try{const u=new URL(c.supabase_url||'');return u.protocol==='https:'&&/^[a-z0-9]+\.supabase\.co$/.test(u.hostname)&&!u.username&&!u.password&&!u.port&&u.pathname==='/'&&!u.search&&!u.hash&&typeof c.publishable_key==='string'&&c.publishable_key.startsWith('sb_publishable_')&&c.closed_preview===true}catch{return false}
}
export function ConnectedWorkspace({demo}:{demo:(onSwitch:()=>void,label:string)=>ReactNode}){
 const offline=window.location.protocol==='file:'
 const [config,setConfig]=useState<Config|null|undefined>(undefined),[mode,setMode]=useState<'live'|'demo'>(()=>offline||linkedOriginal()?'demo':'live'),[attempt,setAttempt]=useState(0)
 useEffect(()=>{if(offline||mode!=='live')return;let active=true;const c=new AbortController();const timeout=setTimeout(()=>{c.abort();if(active)setConfig(null)},8000);fetch('/api/public-config',{signal:c.signal,cache:'no-store'}).then(async r=>r.ok?r.json():null).then(v=>{if(active)setConfig(verifiedConfig(v)?v:null)}).catch(()=>{if(active)setConfig(null)}).finally(()=>clearTimeout(timeout));return()=>{active=false;clearTimeout(timeout);c.abort()}},[attempt,offline,mode])
 if(offline)return <>{demo(()=>{},'')}</>
 if(mode==='demo')return <>{demo(()=>{setMode('live');if(config===null){setConfig(undefined);setAttempt(a=>a+1)}},config===null?'Retry connected staging':'Return to connected staging')}</>
 if(config===undefined)return <div className="connect-loading" role="status"><img src="mark.svg" alt="FLIXIO"/><span>Opening FLIXIO…</span></div>
 if(!config)return <div className="connect-loading"><img src="mark.svg" alt="FLIXIO"/><h2>Choose your experience.</h2><p>Connected staging is unavailable. Retry or explore the on-device demo.</p><button className="primary" onClick={()=>{setConfig(undefined);setAttempt(a=>a+1)}}>Retry connection</button><button className="outline" onClick={()=>setMode('demo')}>Explore local design preview</button></div>

 return <Suspense fallback={<div className="connect-loading" role="status">Opening staging…</div>}><LiveWorkspace config={config} onDemo={()=>setMode('demo')}/></Suspense>
}
