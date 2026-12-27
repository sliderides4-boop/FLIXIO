import {lazy,Suspense,useEffect,useState} from 'react'
import type {ReactNode} from 'react'
import {ArrowUpRight} from 'lucide-react'
const LiveWorkspace=lazy(()=>import('./live'))
export type Config={supabase_url:string;publishable_key:string;closed_preview:true}
function verifiedConfig(value:unknown):value is Config {
 if(!value||typeof value!=='object')return false
 const c=value as Partial<Config>
 try{const u=new URL(c.supabase_url||'');return u.protocol==='https:'&&/^[a-z0-9]+\.supabase\.co$/.test(u.hostname)&&!u.username&&!u.password&&!u.port&&u.pathname==='/'&&!u.search&&!u.hash&&typeof c.publishable_key==='string'&&c.publishable_key.startsWith('sb_publishable_')&&c.closed_preview===true}catch{return false}
}
export function ConnectedWorkspace({demo}:{demo:ReactNode}){
 const [config,setConfig]=useState<Config|null|undefined>(undefined),[mode,setMode]=useState<'live'|'demo'>('live')
 useEffect(()=>{let active=true;const c=new AbortController();const timeout=setTimeout(()=>{c.abort();if(active)setConfig(null)},4000);fetch('/api/public-config',{signal:c.signal,cache:'no-store'}).then(async r=>r.ok?r.json():null).then(v=>{if(active)setConfig(verifiedConfig(v)?v:null)}).catch(()=>{if(active)setConfig(null)}).finally(()=>clearTimeout(timeout));return()=>{active=false;clearTimeout(timeout);c.abort()}},[])
 if(config===undefined)return <div className="connect-loading" role="status"><img src="mark.svg" alt="FLIXIO"/><span>Opening FLIXIO…</span></div>
 if(!config)return <>{demo}</>
 if(mode==='demo')return <><button className="live-switch" onClick={()=>setMode('live')}>Return to connected staging <ArrowUpRight size={16}/></button>{demo}</>
 return <Suspense fallback={<div className="connect-loading" role="status">Opening staging…</div>}><LiveWorkspace config={config} onDemo={()=>setMode('demo')}/></Suspense>
}
