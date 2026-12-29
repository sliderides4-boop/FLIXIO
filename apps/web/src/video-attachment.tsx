import {useEffect,useRef,useState} from 'react'
import {Film,X,Play} from 'lucide-react'
export const POST_VIDEO_BUCKET='flixio-post-videos'
export const POST_VIDEO_MAX=8*1024*1024
export const POST_VIDEO_SECONDS=30
export type VideoDraft={file:File;url:string;duration:number}
async function examine(file:File):Promise<VideoDraft>{
 if(!['video/mp4','video/webm'].includes(file.type)||file.size<1||file.size>POST_VIDEO_MAX)throw Error('Choose an MP4 or WebM video up to 8 MB.')
 const url=URL.createObjectURL(file),video=document.createElement('video');video.preload='metadata'
 try{
  await new Promise<void>((resolve,reject)=>{const timer=window.setTimeout(()=>reject(Error('Could not open this video. Try a standard MP4 or WebM.')),8000);video.onloadedmetadata=()=>{clearTimeout(timer);resolve()};video.onerror=()=>{clearTimeout(timer);reject(Error('This video could not be played.'))};video.src=url})
  if(!Number.isFinite(video.duration)||video.duration<1||video.duration>POST_VIDEO_SECONDS+.1||!video.videoWidth||!video.videoHeight)throw Error('Use a playable video between 1 and 30 seconds.')
  return {file,url,duration:video.duration}
 }catch(error){URL.revokeObjectURL(url);throw error}finally{video.removeAttribute('src');video.load()}
}
export function useVideoDraft(){
 const [draft,setDraft]=useState<VideoDraft|null>(null),[checking,setChecking]=useState(false),[error,setError]=useState('')
 const current=useRef<VideoDraft|null>(null),version=useRef(0)
 useEffect(()=>()=>{version.current++;if(current.current){URL.revokeObjectURL(current.current.url);current.current=null}},[])
 function clear(){version.current++;if(current.current)URL.revokeObjectURL(current.current.url);current.current=null;setDraft(null);setChecking(false);setError('')}
 function detach(){const value=current.current;version.current++;current.current=null;setDraft(null);setChecking(false);setError('');return value}
 async function choose(file?:File){
  if(!file)return false
  const id=++version.current;setChecking(true);setError('')
  try{const next=await examine(file);if(id!==version.current){URL.revokeObjectURL(next.url);return false}if(current.current)URL.revokeObjectURL(current.current.url);current.current=next;setDraft(next);return true}
  catch(e){if(id===version.current)setError(e instanceof Error?e.message:'Video could not be opened.');return false}
  finally{if(id===version.current)setChecking(false)}
 }
 return {draft,checking,error,choose,clear,detach}
}
export type VideoDraftControl=ReturnType<typeof useVideoDraft>
export function VideoPicker({control,disabled,onSelected,label='Add video'}:{control:VideoDraftControl;disabled?:boolean;onSelected?:()=>void;label?:string}){
 const input=useRef<HTMLInputElement>(null)
 return <><button type="button" className="media-button" aria-label={label} title="MP4 or WebM · up to 30 seconds and 8 MB" disabled={disabled||control.checking} onClick={()=>input.current?.click()}><Film size={19}/><span>{control.checking?'Opening…':'Video'}</span></button><input ref={input} type="file" hidden accept="video/mp4,video/webm" aria-label={label+' file'} onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';void control.choose(f).then(ok=>{if(ok)onSelected?.()})}}/></>
}
export function VideoDraftPreview({control,disabled}:{control:VideoDraftControl;disabled?:boolean}){
 return <>{control.error&&<p className="error" role="alert">{control.error}</p>}{control.draft&&<div className="post-video-draft"><video src={control.draft.url} aria-label="Selected video attachment" controls playsInline preload="metadata"/><div className="post-video-meta"><Film size={17}/><span><strong>{control.draft.file.name}</strong><small>{Math.round(control.draft.duration)}s · {(control.draft.file.size/1024/1024).toFixed(1)} MB</small></span><button className="icon-button" aria-label="Remove video attachment" disabled={disabled} onClick={control.clear}><X size={19}/></button></div></div>}</>
}
export function PostVideoPlayer({src,title='Post video',onWatch,busy,error}:{src?:string;title?:string;onWatch?:()=>void;busy?:boolean;error?:string}){
 return <section className="post-video" aria-label="Video attachment">{src?<video src={src} aria-label={title} controls playsInline preload="metadata"/>:<div className="post-video-empty"><Film size={26}/><button className="outline" disabled={busy} onClick={onWatch}><Play size={16}/> {busy?'Opening…':'Watch video'}</button></div>}{error&&<p className="error" role="alert">{error}</p>}</section>
}
