import {getStore} from '@netlify/blobs';
import {makeHandler} from '../../server/core.mjs';
const partSize=1024*1024;
export default async function media(req){
 const url=new URL(req.url),key=url.searchParams.get('key')||'';
 if(!/^[a-f0-9]{32}$/.test(key))return new Response(null,{status:400});
 const store=getStore({name:'cricoverlay-v1',consistency:'strong'}),prefix='media/'+key+'/';
 if(req.method==='POST'){
  if(req.headers.get('origin')!==url.origin)return new Response(null,{status:403});
  const session=await makeHandler({store})(new Request(url,{method:'POST',headers:{'Content-Type':'application/json',cookie:req.headers.get('cookie')||''},body:JSON.stringify({action:'session',sessionScope:'admin'})}));
  if((await session.json()).user?.role!=='admin')return new Response(null,{status:403});
  const part=Number(url.searchParams.get('part')),size=Number(url.searchParams.get('size')),type=req.headers.get('content-type');
  if(!['video/mp4','video/webm'].includes(type)||!Number.isSafeInteger(size)||size<1||size>512*partSize||!Number.isInteger(part)||part<0||part>=Math.ceil(size/partSize))return new Response(null,{status:400});
  const bytes=await req.arrayBuffer();
  if(bytes.byteLength!==Math.min(partSize,size-part*partSize))return new Response(null,{status:400});
  await store.set(prefix+part,bytes);
  if((part+1)*partSize>=size)await store.setJSON(prefix+'info',{size,type});
  return new Response(null,{status:204});
 }
 if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405});
 const state=await store.get('state',{type:'json'});
 if(!Object.values(state?.videos||{}).some(v=>v.published&&v.url===url.origin+url.pathname+'?key='+key))return new Response(null,{status:404});
 const info=await store.get(prefix+'info',{type:'json'});if(!info)return new Response(null,{status:404});
 const {size,type}=info,range=req.headers.get('range'),match=/^bytes=(\d*)-(\d*)$/.exec(range||'');
 let start=0,end=size-1;
 if(range){
  if(!match||(!match[1]&&!match[2]))return new Response(null,{status:416});
  start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
  end=match[1]&&match[2]?Math.min(end,Number(match[2])):end;
  if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
  end=Math.min(end,start+partSize-1);
 }
 const headers={'Content-Type':type,'Accept-Ranges':'bytes','Content-Length':String(end-start+1),'Cache-Control':'no-store'};
 if(range)headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
 let pos=start;
 const body=req.method==='HEAD'?null:new ReadableStream({async pull(controller){
  const index=Math.floor(pos/partSize),bytes=new Uint8Array(await store.get(prefix+index,{type:'arrayBuffer'}));
  const chunk=bytes.subarray(pos%partSize,Math.min(bytes.length,end-index*partSize+1));
  if(!chunk.length)throw Error('Video part unavailable');
  controller.enqueue(chunk);pos+=chunk.length;if(pos>end)controller.close();
 }});
 return new Response(body,{status:range?206:200,headers});
}
