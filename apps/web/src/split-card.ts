// All art is drawn locally. The export deliberately contains no names, choices,
// ending numbers, source text, invite tokens or database identifiers.
export async function downloadSplitCard(title:string,relation:'same'|'late'|'early'){
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350
 const context=canvas.getContext('2d');if(!context)throw new Error('Image export unavailable');const ctx=context
 await document.fonts.ready
 const ink='#0b0d10',lime='#d8fa7a',lavender='#c3a6fb',white='#f4f5f7',muted='#a4aab6'
 ctx.fillStyle=ink;ctx.fillRect(0,0,1080,1350)
 const glow=ctx.createRadialGradient(835,310,20,835,310,710);glow.addColorStop(0,'#29223c');glow.addColorStop(1,ink);ctx.fillStyle=glow;ctx.fillRect(0,0,1080,1350)
 function text(value:string,x:number,y:number,size:number,color:string,weight=600,align:CanvasTextAlign='left'){
  ctx.font=`${weight} ${size}px "Space Grotesk", "DM Sans", sans-serif`;ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(value,x,y)
 }
 function wrap(value:string,x:number,y:number,size:number,color:string,maxWidth:number,maxLines:number,weight=600){
  ctx.font=`${weight} ${size}px "Space Grotesk", "DM Sans", sans-serif`
  const words=value.split(/\s+/),lines:string[]=[];let line=''
  for (const word of words){const candidate=line?line+' '+word:word;if(ctx.measureText(candidate).width>maxWidth&&line){lines.push(line);line=word}else line=candidate}
  if(line)lines.push(line)
  lines.slice(0,maxLines).forEach((l,i)=>{while(ctx.measureText(l).width>maxWidth&&l.length>2)l=l.slice(0,-2)+'…';text(l,x,y+i*size*1.12,size,color,weight)})
  return Math.min(lines.length,maxLines)
 }
 text('FLIXIO.',70,98,48,lime,750);text('SPLIT / RESULT CARD',1010,92,24,muted,650,'right')
 ctx.strokeStyle='#393f4a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(70,128);ctx.lineTo(1010,128);ctx.stroke()
 text('TWO PLAYERS. ONE STORY.',70,202,24,lavender,700)
 const phrase=relation==='same'?'Same wavelength.':relation==='late'?'Same start. Different endings.':'Two minds. Two endings.'
 wrap(phrase,70,304,84,white,940,2,700)
 // The visual shows only agreement/divergence, never the actual route.
 const root=[540,560],left=relation==='early'?[315,758]:[540,758],right=relation==='early'?[765,758]:left
 const end1=relation==='same'?[540,965]:[315,965],end2=relation==='same'?end1:[765,965]
 function path(points:number[][],color:string,offset:number){ctx.strokeStyle=color;ctx.lineWidth=12;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(points[0][0]+offset,points[0][1]);for(const p of points.slice(1))ctx.lineTo(p[0]+offset,p[1]);ctx.stroke()}
 path([root,left,end1],lavender,-9);path([root,right,end2],lime,9)
 for(const [p,c,offset] of [[left,lavender,-9],[right,lime,9],[end1,lavender,-9],[end2,lime,9],[root,white,0]] as [number[],string,number][]){ctx.beginPath();ctx.arc(p[0]+offset,p[1],17,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()}
 text(relation==='same'?'SAME START · SAME ENDING':relation==='late'?'SAME START · DIFFERENT ENDINGS':'DIFFERENT STARTS · DIFFERENT ENDINGS',540,1042,27,muted,650,'center')
 ctx.strokeStyle='#393f4a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(70,1090);ctx.lineTo(1010,1090);ctx.stroke()
 wrap(title,70,1162,38,white,940,2,650)
 text('Would you make the same choices?',70,1270,31,lime,640)
 const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'))
 if(!blob)throw new Error('Image export unavailable')
 const url=URL.createObjectURL(blob);const anchor=document.createElement('a');anchor.href=url;anchor.download='FLIXIO-Split-result.png';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
}

// Group card has no participant identities, route tokens or spoiler text.
export async function downloadCrewCard(title:string,size:number,counts:number[]){
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350
 const context=canvas.getContext('2d');if(!context)throw new Error('Image export unavailable');const ctx=context
 await document.fonts.ready
 const ink='#0b0d10',lime='#d8fa7a',violet='#c3a6fb',white='#f4f5f7',muted='#a4aab6'
 const glow=ctx.createLinearGradient(0,0,1080,1350);glow.addColorStop(0,'#212632');glow.addColorStop(.5,ink);glow.addColorStop(1,'#211d32');ctx.fillStyle=glow;ctx.fillRect(0,0,1080,1350)
 function text(v:string,x:number,y:number,size:number,color:string,weight=650,align:CanvasTextAlign='left'){ctx.font=`${weight} ${size}px "Space Grotesk", sans-serif`;ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(v,x,y)}
 text('FLIXIO.',68,96,48,lime,750);text('CREW / RESULT CARD',1010,90,24,muted,650,'right')
 ctx.strokeStyle='#393f4a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(68,128);ctx.lineTo(1010,128);ctx.stroke()
 text(size+' PLAYERS. ONE STORY.',68,235,28,violet,700)
 text(counts.length===1?'One shared ending.':counts.length+' different endings.',68,348,74,white,700)
 text('Every choice changed the group reveal.',68,425,32,muted)
 const sorted=[...counts].sort((a,b)=>b-a)
 const colors=[violet,lime,'#9bdedb','#f6bf9f']
 sorted.forEach((n,i)=>{
  const y=540+i*120
  ctx.fillStyle='#222630';ctx.beginPath();ctx.roundRect(68,y,940,82,18);ctx.fill()
  ctx.fillStyle=colors[i];ctx.beginPath();ctx.roundRect(68,y,940*n/size,82,18);ctx.fill()
  text(String(n)+' / '+size,90,y+54,30,'#101216',700)
 })
 ctx.strokeStyle='#393f4a';ctx.beginPath();ctx.moveTo(68,1090);ctx.lineTo(1010,1090);ctx.stroke()
 ctx.font='650 38px "Space Grotesk",sans-serif';let safeTitle=title;while(ctx.measureText(safeTitle).width>940&&safeTitle.length>2)safeTitle=safeTitle.slice(0,-2)+'…'
 text(safeTitle,68,1160,38,white);text('How would your crew choose?',68,1265,32,lime)
 const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw new Error('Image export unavailable')
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='FLIXIO-Crew-result.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
