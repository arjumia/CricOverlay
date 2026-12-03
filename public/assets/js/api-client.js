// Netlify function endpoint: no PHP or rewrite dependency for new clients.
(()=>{
  const endpoint='/.netlify/functions/app';
  async function call(action,fields={}){
    let r;
    try {r=await fetch(endpoint,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({action,...fields,sessionScope:window.location?.pathname.endsWith('/admin.html')?'admin':'user'}),cache:'no-store'});}
    catch {throw Error('Cannot reach the CricOverlay server. Check your internet connection and Netlify deployment.');}
    const type=r.headers.get('content-type')||'';
    if(!type.toLowerCase().includes('application/json')){
      throw Error(`CricOverlay API unavailable (HTTP ${r.status}). Check that the Netlify app function is deployed and open /.netlify/functions/app?health=1.`);
    }
    let d;try {d=await r.json();} catch {throw Error('CricOverlay API returned invalid JSON. Check the Netlify function logs.');}
    if(!d||typeof d!=='object'||Array.isArray(d))throw Error('Invalid server response.');
    if(!r.ok)throw Error(typeof d.error==='string'?d.error:`Request failed (HTTP ${r.status}).`);
    if(action==='login'||action==='logout'||action==='admin-password'){
      const scope=window.location?.pathname.endsWith('/admin.html')?'admin':'user';
      try{localStorage.setItem('cric.auth.'+scope,String(Date.now()))}catch{}
    }
    return d;
  }
  window.addEventListener?.('storage',event=>{
    const scope=window.location.pathname.endsWith('/admin.html')?'admin':'user';
    if(event.key==='cric.auth.'+scope)window.location.reload();
  });
  window.addEventListener?.('pageshow',event=>{if(event.persisted)window.location.reload()});
  window.CricAPI={endpoint,call};
})();
