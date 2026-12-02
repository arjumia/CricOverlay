import {getStore} from '@netlify/blobs';
import {makeHandler} from '../../server/core.mjs';
export default async (request,context)=>{
  try {return await makeHandler({store:getStore({name:'cricoverlay-v1',consistency:'strong'})})(request,context);}
  catch(e){console.error('CricOverlay function initialization failed:',e.name);return new Response(JSON.stringify({error:'Server storage initialization failed. Check Netlify function logs.'}),{status:503,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});}
};
