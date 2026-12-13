// Android historical samples bridge. Native capture is additive; regular PointerEvents remain the fallback.
type PenSample={clientX:number;clientY:number;pressure:number;timeStamp:number;pointerType:string};
let strokeStart=0;
export function beginCreativePen(e:PointerEvent){if(e.pointerType==="pen")strokeStart=e.timeStamp;}
export function creativePenEvents(e:PointerEvent):PenSample[]{
 let list:PenSample[]=[];
 try{list=Array.from(e.getCoalescedEvents?.()||[]);}catch{}
 if(e.pointerType!=="pen")return list.length?list:[e];
 try{
  const native=(window as any).DrawingPen;
  const rows=native?JSON.parse(native.take(e.clientX,e.clientY,window.devicePixelRatio||1,e.timeStamp-strokeStart)):[];
  if(Array.isArray(rows)&&rows.length){
   const out:PenSample[]=rows.filter((v:any)=>Array.isArray(v)&&v.length===4&&v.every(Number.isFinite)).map((v:number[])=>({clientX:v[0],clientY:v[1],pressure:v[2],timeStamp:e.timeStamp+v[3],pointerType:"pen"}));
   if(out.length){const last=out[out.length-1];if(Math.hypot(last.clientX-e.clientX,last.clientY-e.clientY)<=3){last.clientX=e.clientX;last.clientY=e.clientY;return out;}}
  }
 }catch{}
 // Some WebView versions omit the dispatch event from coalesced samples.
 if(!list.length)return [e];
 const last=list[list.length-1];
 if(last.clientX!==e.clientX||last.clientY!==e.clientY||last.pressure!==e.pressure)list.push(e);
 return list;
}
