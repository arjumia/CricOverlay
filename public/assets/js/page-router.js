function renderPage(){
 const hash=location.hash;
 const pages={'#privacy-policy':'privacy-page','#contact':'contact-page','#about':'about-page','#pricing':'pricing-page','#themes':'themes-page','#create-tournament':'create-tournament-page','#tournament-list':'tournament-list-page','#match-setup':'match-setup-page','#live-match':'live-match-page'};
 const active=pages[hash]||'homepage-content';
 const ids=['homepage-content',...Object.values(pages)];
 const changed=ids.some(id=>document.getElementById(id).hidden!==(id!==active));
 ids.forEach(id=>{document.getElementById(id).hidden=id!==active});
 document.getElementById('site-footer').hidden=['themes-page','create-tournament-page','tournament-list-page','match-setup-page','live-match-page'].includes(active);
 document.querySelectorAll('a[href="#privacy-policy"],a[href="#contact"],a[href="#about"],a[href="#pricing"],a[href="#themes"],a[href="#tournament-list"]').forEach(a=>{if(a.getAttribute('href')===hash)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 document.title=({'#privacy-policy':'Privacy Policy — CricOverlay','#contact':'Contact — CricOverlay','#about':'About — CricOverlay','#pricing':'Pricing — CricOverlay','#themes':'Themes — CricOverlay','#create-tournament':'Create Tournament — CricOverlay','#tournament-list':'Tournament List — CricOverlay','#match-setup':'Create Match — CricOverlay','#live-match':'Live Scoring — CricOverlay'})[hash]||'CricOverlay — Live Cricket Scoring Overlay App';
 if(active!=='homepage-content'&&changed)window.scrollTo({top:0,behavior:'instant'});
 else if(changed&&hash){const target=document.getElementById(hash.slice(1));if(target)requestAnimationFrame(()=>target.scrollIntoView());}
}
// Re-selecting the current page from its footer returns to the page top.
document.querySelectorAll('a[href="#about"],a[href="#pricing"]').forEach(a=>a.addEventListener('click',()=>{if(location.hash===a.getAttribute('href'))window.scrollTo({top:0,behavior:'instant'});}));
document.getElementById('contact-form').addEventListener('submit',e=>{
 e.preventDefault();const f=new FormData(e.currentTarget);
 const message=['CricOverlay Contact Inquiry','Name: '+f.get('name'),'Email: '+f.get('email'),'Phone: '+(f.get('phone')||'Not provided'),'Category: '+f.get('category'),'Subject / Order ID: '+f.get('subject'),'Message: '+f.get('message')].join('\n');
 window.open('https://wa.me/8801792838223?text='+encodeURIComponent(message),'_blank','noopener,noreferrer');
});
window.addEventListener('hashchange',renderPage);renderPage();

(async()=>{const A=CricApp,form=document.getElementById('contact-form'),b=document.getElementById('support-send'),status=document.getElementById('support-status'),history=document.getElementById('support-history');await A.ready;async function refresh(){if(!A.user)return;try{const d=await A.call('support-list');history.replaceChildren();for(const t of d.tickets.reverse()){const div=document.createElement('div');div.style.cssText='padding:10px;border:1px solid #dce4ee;border-radius:8px';const h=document.createElement('strong');h.textContent=t.subject+' · '+t.status;const p=document.createElement('p');p.textContent=t.reply?'Admin reply: '+t.reply:'Awaiting admin reply';div.append(h,p);history.append(div)}}catch(e){status.textContent=e.message}}b.onclick=async()=>{if(!A.user){A.openLogin();return}if(!form.reportValidity())return;const f=new FormData(form);b.disabled=true;try{await A.call('support-create',{subject:f.get('subject'),message:f.get('message'),category:f.get('category')});status.textContent='Support ticket submitted.';await refresh()}catch(e){status.textContent=e.message}finally{b.disabled=false}};window.addEventListener('hashchange',()=>{if(location.hash==='#contact')refresh()});if(location.hash==='#contact')refresh()})();
