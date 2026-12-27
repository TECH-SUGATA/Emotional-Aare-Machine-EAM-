'use strict';

/* ─── Config ─── */
/* GitHub Pages talks to the Render backend; a self-hosted server serves both. */
const API_BASE = location.hostname.endsWith('github.io')
  ? 'https://emotional-aare-machine-eam-backend.onrender.com' : '';

/* ─── State ─── */
const S = {
  user:       JSON.parse(localStorage.getItem('eam_user')||'null'),
  sid:        localStorage.getItem('eam_sid')||genId(),
  emotion:    {dominant:'neutral',confidence:.5,emotions:{}},
  chatMsgs:   [],
    songs:      +localStorage.getItem('eam_songs')||0,
};
localStorage.setItem('eam_sid', S.sid);
function genId(){return Math.random().toString(36).slice(2)+Date.now().toString(36)}
let chatLang='auto', moodTagsBuilt=false;

/* ══════════════════════════════
   AURORA BG CANVAS
══════════════════════════════ */
const bgCvs=document.getElementById('bg-canvas'),bgCtx=bgCvs.getContext('2d');
let BW=0,BH=0;
const COLS=['rgba(0,229,255,','rgba(191,95,255,','rgba(255,45,120,','rgba(255,179,71,','rgba(0,245,160,'];
class Particle{
  constructor(){this.reset(true)}
  reset(init){this.x=Math.random()*BW;this.y=init?Math.random()*BH:BH+20;this.vx=(Math.random()-.5)*.4;this.vy=-(Math.random()*.8+.2);this.alpha=0;this.maxA=Math.random()*.5+.1;this.sz=Math.random()*2+.5;this.col=COLS[~~(Math.random()*COLS.length)];this.life=0;this.maxL=Math.random()*300+200}
  update(){this.x+=this.vx;this.y+=this.vy;this.life++;const t=this.life/this.maxL;this.alpha=t<.1?this.maxA*(t/.1):t>.7?this.maxA*(1-(t-.7)/.3):this.maxA;if(this.life>=this.maxL)this.reset(false)}
  draw(){bgCtx.beginPath();bgCtx.arc(this.x,this.y,this.sz,0,Math.PI*2);bgCtx.fillStyle=this.col+this.alpha+')';bgCtx.fill()}
}
const blobs=[{x:.15,y:.1,r:.35,c:'rgba(0,229,255,0.07)',vx:.0003,vy:.0002,ph:0},{x:.8,y:.85,r:.3,c:'rgba(191,95,255,0.06)',vx:-.0002,vy:-.0003,ph:1},{x:.5,y:.4,r:.25,c:'rgba(255,45,120,0.05)',vx:.0004,vy:-.0001,ph:2}];
let particles=[];
function resizeBg(){BW=bgCvs.width=window.innerWidth;BH=bgCvs.height=window.innerHeight;if(!particles.length)for(let i=0;i<80;i++)particles.push(new Particle())}
resizeBg();window.addEventListener('resize',resizeBg);
(function bgLoop(){
  bgCtx.clearRect(0,0,BW,BH);
  const t=Date.now()/1000;
  blobs.forEach(b=>{
    const bx=(b.x+Math.sin(t*b.vx*1000+b.ph)*.1)*BW,by=(b.y+Math.cos(t*b.vy*1000+b.ph)*.08)*BH,br=b.r*Math.max(BW,BH);
    const g=bgCtx.createRadialGradient(bx,by,0,bx,by,br);
    g.addColorStop(0,b.c);g.addColorStop(1,'rgba(0,0,0,0)');
    bgCtx.fillStyle=g;bgCtx.beginPath();bgCtx.arc(bx,by,br,0,Math.PI*2);bgCtx.fill();
  });
  particles.forEach(p=>{p.update();p.draw()});
  requestAnimationFrame(bgLoop);
})();

/* ══════════════════════════════
   GEMINI AI CHAT
══════════════════════════════ */
let chatBusy=false;
function addMsg(role,text){
  const body=document.getElementById('chat-body'),now=new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  const isAI=role==='ai'||role==='assistant';
  const d=document.createElement('div');
  d.className=`msg ${isAI?'ai':'user'}`;
  d.innerHTML=`${isAI?`<div class="msg-av"><span class="ms mf" style="font-size:14px;color:#000">auto_awesome</span></div>`:''}
    <div><div class="msg-bub">${esc(text).replace(/\n/g,'<br/>')}</div><div class="msg-time">${now}</div></div>
    ${!isAI?`<div class="msg-av" style="background:radial-gradient(135deg,var(--magenta),var(--violet))"><span class="ms mf" style="font-size:14px;color:#fff">person</span></div>`:''}`;
  body.appendChild(d);body.scrollTop=body.scrollHeight;
  return d;
}
function showTyping(){
  const body=document.getElementById('chat-body'),d=document.createElement('div');
  d.className='msg ai';d.id='typing-ind';
  d.innerHTML=`<div class="msg-av"><span class="ms mf" style="font-size:14px;color:#000">auto_awesome</span></div><div class="msg-bub"><div class="typing-indicator"><span></span><span></span><span></span></div></div>`;
  body.appendChild(d);body.scrollTop=body.scrollHeight;
}
function removeTyping(){document.getElementById('typing-ind')?.remove();}
async function sendChat(){
  const inp=document.getElementById('chat-input'),text=inp.value.trim();
  if(!text||chatBusy)return;
  inp.value='';autoResize(inp);chatBusy=true;
  S.chatMsgs.push({role:'user',content:text});
  addMsg('user',text);showTyping();
  try{
    const r=await fetch(`${API_BASE}/api/chat`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:S.chatMsgs.map(m=>({role:m.role==='ai'?'assistant':m.role,content:m.content})),emotion:S.emotion,language:chatLang,stream:true})});
    if(!r.ok)throw new Error(`HTTP ${r.status}`);
    removeTyping();
    const body=document.getElementById('chat-body'),now=new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
    const aiDiv=document.createElement('div');aiDiv.className='msg ai';
    aiDiv.innerHTML=`<div class="msg-av"><span class="ms mf" style="font-size:14px;color:#000">auto_awesome</span></div><div><div class="msg-bub" id="stream-bub"></div><div class="msg-time">${now}</div></div>`;
    body.appendChild(aiDiv);
    const reader=r.body.getReader(),dec=new TextDecoder();let full='',buf='';
    while(true){
      const {done,value}=await reader.read();if(done)break;
      buf+=dec.decode(value,{stream:true});
      const lines=buf.split('\n');buf=lines.pop();
      for(const line of lines){
        if(line.startsWith('data: ')){const raw=line.slice(6).trim();if(raw==='[DONE]')break;try{const p=JSON.parse(raw);if(p.error)full=full||'Sorry, I could not reply just now. Please try again.';if(p.error){const b=document.getElementById('stream-bub');if(b)b.textContent=full;}if(p.text){full+=p.text;const b=document.getElementById('stream-bub');if(b){b.innerHTML=esc(full).replace(/\n/g,'<br/>');body.scrollTop=body.scrollHeight;}}}catch(e){}}
      }
    }
    document.getElementById('stream-bub')?.removeAttribute('id');
    S.chatMsgs.push({role:'ai',content:full});
  }catch(e){
    removeTyping();
    addMsg('ai',`Backend se connect nahi hua 😕\nError: ${e.message}`);
  }
  chatBusy=false;
}
function sendQuick(t){document.getElementById('chat-input').value=t;sendChat();}
function clearChat(){S.chatMsgs=[];document.getElementById('chat-body').innerHTML='';toast('Chat cleared');setTimeout(loadAISuggestion,300);}
function chatKeyDown(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendChat();}}
function autoResize(el){el.style.height='auto';el.style.height=Math.min(120,el.scrollHeight)+'px';}
async function loadAISuggestion(){
  if(S.emotion.dominant==='neutral'&&!S.scans)return;
  try{
    const r=await fetch(`${API_BASE}/api/chat/suggest`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({emotion:S.emotion})});
    if(r.ok){const d=await r.json();if(d.suggestion)addMsg('ai',d.suggestion);}
  }catch(e){
    addMsg('ai',`Namaste! 🙏 Main EAM hoon — Gemini AI se powered tumhara emotional music companion.\n\nTumhara mood: ${S.emotion.dominant||'neutral'}. Batao, kaisa feel ho raha hai aaj? 🎵`);
  }
}

/* ══════════════════════════════
   NAVIGATION
══════════════════════════════ */
const NAV_PAGES=['home','scan','insights','music','chat','journal','profile'];
function navigate(pageId){
  const cur=document.querySelector('.page.active'),next=document.getElementById('page-'+pageId);
  if(!next||cur===next)return;
  next.classList.remove('exit');
  if(cur){cur.classList.add('exit');cur.inert=true;setTimeout(()=>cur.classList.remove('active','exit'),480);}
  next.classList.add('active');next.inert=false;
  document.dispatchEvent(new CustomEvent('eam:page',{detail:{from:cur?.id.slice(5),to:pageId}}));
  // Bottom nav
  if(NAV_PAGES.includes(pageId)){
    document.getElementById('bottom-nav').classList.add('visible');
    document.querySelectorAll('.nav-item').forEach(n=>{n.classList.remove('active');n.removeAttribute('aria-current');});
    const ni=document.getElementById('ni-'+pageId);if(ni){ni.classList.add('active');ni.setAttribute('aria-current','page');}
  }else{document.getElementById('bottom-nav').classList.remove('visible');}
  // Stagger reset
  const sg=next.querySelector('.stg');
  if(sg)sg.querySelectorAll(':scope>*').forEach(el=>{el.style.animation='none';el.style.opacity='0';void el.offsetHeight;el.style.animation='';});
  // Page init
  if(pageId==='chat'){setText('chat-emo-pill',S.emotion.dominant?(S.emotion.dominant[0].toUpperCase()+S.emotion.dominant.slice(1)):'—');if(!document.getElementById('chat-body').children.length)setTimeout(loadAISuggestion,400);}
}

/* ── Utils ── */
function setText(id,v){const el=document.getElementById(id);if(el)el.textContent=v;}
function setBar(id,pct){const el=document.getElementById(id);if(el)el.style.width=Math.round(pct)+'%';}
function esc(s){if(!s)return'';return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function rip(e,btn){const r=document.createElement('span');r.className='ripple';const rect=btn.getBoundingClientRect(),sz=Math.max(rect.width,rect.height);r.style.cssText=`width:${sz}px;height:${sz}px;left:${e.clientX-rect.left-sz/2}px;top:${e.clientY-rect.top-sz/2}px`;btn.appendChild(r);setTimeout(()=>r.remove(),540);}
let toastT;
function toast(msg){const el=document.getElementById('toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('show'),2800);}


/* Keep the older screens in step with the saved language settings. */
function applyAppLanguages(s){
  chatLang=s.chatLang;
  const sel=document.getElementById('chat-lang-sel');if(sel)sel.value=s.chatLang;
}

/* The mood saved on the scan screen drives music, chat and journal. */
function setMood(m,confidence){S.emotion={dominant:m,confidence:confidence??1,emotions:{}};}
