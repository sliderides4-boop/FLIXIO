export const pathCodes=['00','01','10','11'] as const
export type PathCode=typeof pathCodes[number]
export const inviteTokens=['amber','jade','indigo','coral'] as const
export function tokenPath(token:string|null):PathCode|null{
 const index=inviteTokens.indexOf(token as typeof inviteTokens[number])
 return index>=0?pathCodes[index]:null
}
export function isPath(value:string):value is PathCode{return pathCodes.includes(value as PathCode)}
export function isHosted(){return window.location.protocol==='https:'||window.location.protocol==='http:'}
export type CrewSize=3|4
export type CrewInvite={size:CrewSize;routes:PathCode[];complete:boolean}
// Public, untrusted outcome indicators, not authenticated votes or encrypted data.
export function parseCrewLink(hash:string):CrewInvite|null{
 const params=new URLSearchParams(hash.replace(/^#/,''))
 const entries=[...params.entries()]
 if(entries.length!==1)return null
 const [kind,value]=entries[0]
 if(kind!=='crew'&&kind!=='crewresult')return null
 const [sizeToken,...tokens]=value.split('.')
 if(sizeToken!=='3'&&sizeToken!=='4')return null
 const size=Number(sizeToken) as CrewSize,complete=kind==='crewresult'
 if(tokens.length<1||(complete?tokens.length!==size:tokens.length>=size))return null
 const routes=tokens.map(tokenPath)
 if(routes.some(x=>x===null))return null
 return {size,routes:routes as PathCode[],complete}
}
export function crewLink(id:string,size:CrewSize,routes:PathCode[]){
 const url=new URL(window.location.href);url.search='';url.hash='';url.searchParams.set('drop',id)
 url.hash=new URLSearchParams({[routes.length===size?'crewresult':'crew']:[String(size),...routes.map(p=>inviteTokens[pathCodes.indexOf(p)])].join('.')}).toString()
 return url.href
}
