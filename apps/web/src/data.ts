import type {Story} from './unfold'
import type {SparkId} from './sparks'
export type Person = {id:string;name:string;handle:string;bio:string;initials:string;color:string}
export type Post = {id:string;author:string;body:string;topic:string;time:string;likes:number;image?:string;imageAlt?:string;videoUrl?:string;spark_id?:SparkId;parent_id?:string;comments:{id:string;author:string;text:string}[]}
export type State={stories?:Story[];storyProgress?:Record<string,string[]>;posts:Post[];following:string[];liked:string[];saved:string[];hidden:string[];blocked:string[];reports:{post:string;reason:string}[];profile:Person;theme:'dark'|'light'}
export const people:Person[]=[
 {id:'tari',name:'Tariro M.',handle:'tarimakes',bio:'Design, culture & creative living',initials:'TM',color:'pink'},
 {id:'musa',name:'Musa Dube',handle:'musaframes',bio:'Exploring Zimbabwe, one frame at a time',initials:'MD',color:'mint'},
 {id:'nyasha',name:'Nyasha K.',handle:'nyashasound',bio:'Sound, production and creative process',initials:'NK',color:'purple'},
 {id:'ruva',name:'Ruva Studio',handle:'ruvastudio',bio:'Independent makers & visual stories',initials:'RS',color:'orange'}
]
export const initialState:State={
 posts:[
 {id:'falls',author:'musa',body:'There is something about the sound of the falls that makes everything else go quiet. Zimbabwe, you never stop surprising me. 🌿',topic:'Travel',time:'2h ago',likes:248,image:'images/757142.jpg',imageAlt:'Mist and cascading water at Victoria Falls',comments:[{id:'c1',author:'tari',text:'This is such a beautiful perspective.'}]},
 {id:'studio',author:'nyasha',body:'The best part of making something is the little discoveries along the way. New ideas in the studio today. What are you working on?',topic:'Music',time:'4h ago',likes:142,image:'images/12575726.jpg',imageAlt:'Headphones and audio mixing console',comments:[]},
 {id:'city',author:'tari',body:'Finding inspiration in the small details of our cities. Harare after hours is a whole mood.',topic:'Culture',time:'6h ago',likes:96,image:'images/13408426.jpg',imageAlt:'City buildings on a street at dusk in Harare',comments:[]},
 {id:'build',author:'ruva',body:'A reminder for anyone building something from scratch: share the process, not just the polished result. Progress deserves an audience too.',topic:'Design',time:'8h ago',likes:73,comments:[]}
 ],following:['musa'],liked:[],saved:[],hidden:[],blocked:[],reports:[],theme:'dark',profile:{id:'me',name:'Demo Creator',handle:'demo',bio:'Making something worth sharing.',initials:'DC',color:'lime'}
}
export const topics=['All','Travel','Music','Culture','Design','Technology']
export const storageKey='flixio-demo-v1'
export function loadState():State {
 try {const raw=localStorage.getItem(storageKey); if(raw){const v=JSON.parse(raw);if(v&&['posts','following','liked','saved','hidden','blocked','reports'].every(k=>Array.isArray(v[k]))&&v.profile?.id==='me'&&['dark','light'].includes(v.theme))return {...v,posts:v.posts.filter((p:Post)=>!p.videoUrl)}}}catch{/* invalid or unavailable storage */}
 return structuredClone(initialState)
}
export function toggle(items:string[],value:string){return items.includes(value)?items.filter(x=>x!==value):[...items,value]}
