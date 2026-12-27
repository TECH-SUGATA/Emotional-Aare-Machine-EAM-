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
  lang:       'hindi',
  tracks:     [],
  allTracks:  [],
  curIdx:     0,
  playing:    false,
  shuffle:    false,
  repeat:     false,
  chatMsgs:   [],
  journal:    JSON.parse(localStorage.getItem('eam_journal')||'[]'),
  scans:      +localStorage.getItem('eam_scans')||0,
  songs:      +localStorage.getItem('eam_songs')||0,
  liked:      new Set(JSON.parse(localStorage.getItem('eam_liked')||'[]')),
  cameraOn:   false,
  faceLoaded: false,
  ytPlayer:   null,
  ytReady:    false,
};
localStorage.setItem('eam_sid', S.sid);
function genId(){return Math.random().toString(36).slice(2)+Date.now().toString(36)}
let chatLang='auto', musicLangFilter='all', moodTagsBuilt=false, moodGridBuilt=false;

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
   FACE-API EMOTION DETECTION
══════════════════════════════ */
const MODELS_URL='https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.13/model';
let detLoop=null,vidEl,canEl;

async function loadFaceModels(){
  setProgress(10,'Loading face detection…');
  try{
    await faceapi.nets.tinyFaceDetector.loadFromUri(MODELS_URL);
    setProgress(60,'Loading expression model…');
    await faceapi.nets.faceExpressionNet.loadFromUri(MODELS_URL);
    setProgress(95,'Almost ready…');S.faceLoaded=true;
    await sleep(500);setProgress(100,'EAM Mirror ready! ✓');
    await sleep(400);document.getElementById('model-overlay').classList.add('hidden');
  }catch(e){
    S.faceLoaded=false;setProgress(100,'Starting in demo mode…');
    await sleep(700);document.getElementById('model-overlay').classList.add('hidden');
  }
}
function setProgress(p,l){
  const b=document.getElementById('model-prog'),lb=document.getElementById('model-lbl');
  if(b)b.style.width=p+'%';if(lb)lb.textContent=l;
}
function sleep(ms){return new Promise(r=>setTimeout(r,ms))}

async function toggleCamera(){S.cameraOn?stopCam():await startCam()}
async function startCam(){
  try{
    const stream=await navigator.mediaDevices.getUserMedia({video:{width:240,height:240,facingMode:'user'}});
    vidEl=document.getElementById('scan-video');canEl=document.getElementById('scan-canvas');
    vidEl.srcObject=stream;await vidEl.play();
    S.cameraOn=true;
    document.getElementById('scan-orb-fallback').style.display='none';
    const btn=document.getElementById('cam-toggle-btn');
    if(btn){btn.innerHTML='<span class="ms">videocam_off</span>Stop Camera';btn.classList.add('on');}
    setText('scan-status','Camera Active');
    if(S.faceLoaded)startDetLoop();else{toast('Camera on — tap Analyze for demo');setText('scan-status','Demo mode');}
  }catch(e){toast('Camera denied — demo mode active');document.getElementById('scan-orb-fallback').style.display='flex';runDemo();}
}
function stopCam(){
  vidEl?.srcObject?.getTracks().forEach(t=>t.stop());
  if(vidEl)vidEl.srcObject=null;
  S.cameraOn=false;if(detLoop){clearInterval(detLoop);detLoop=null;}
  const btn=document.getElementById('cam-toggle-btn');
  if(btn){btn.innerHTML='<span class="ms">videocam</span>Start Camera';btn.classList.remove('on');}
  document.getElementById('scan-orb-fallback').style.display='flex';
}
function startDetLoop(){
  if(detLoop)clearInterval(detLoop);
  detLoop=setInterval(async()=>{
    if(!vidEl||vidEl.readyState!==4)return;
    try{const r=await faceapi.detectSingleFace(vidEl,new faceapi.TinyFaceDetectorOptions({scoreThreshold:.3})).withFaceExpressions();if(r)onDetection(r);else setText('scan-status','No face — move closer');}catch(e){}
  },900);
}
function onDetection(r){
  const exp=r.expressions,dom=Object.entries(exp).sort((a,b)=>b[1]-a[1])[0];
  S.emotion={dominant:dom[0],confidence:dom[1],emotions:exp};
  updateEmotionUI(exp,dom[0],dom[1]);
  setText('scan-status','Face detected ✓');
  S.scans++;localStorage.setItem('eam_scans',S.scans);
}
function updateEmotionUI(exp,dom,conf){
  const pct=Math.round(conf*100);
  const emap={happy:{n:'😊 Joy & Elation',c:'var(--cyan)'},sad:{n:'😢 Sadness',c:'#60a5fa'},angry:{n:'😠 Anger',c:'var(--magenta)'},fearful:{n:'😨 Fear',c:'var(--violet)'},disgusted:{n:'🤢 Disgust',c:'#84cc16'},surprised:{n:'😲 Surprise',c:'var(--amber)'},neutral:{n:'😐 Neutral',c:'var(--text2)'}};
  const info=emap[dom]||emap.neutral;
  setText('ec-name',info.n);
  setText('scan-emotion-name',info.n.split(' ').slice(1).join(' ')||dom);
  setText('scan-tagline',`Confidence: ${pct}%`);
  setText('ec-pct',pct+'%');setBar('ec-bar',pct);
  ['sad','angry','fearful','surprised'].forEach((e,i)=>{const v=Math.round((exp[e]||0)*100);setText(`em${i+1}`,v+'%');setBar(`eb${i+1}`,v);});
  setText('ec-meta',`Confidence: ${pct}% · ${new Date().toLocaleTimeString()}`);
  setText('chat-emo-pill',dom[0].toUpperCase()+dom.slice(1));
}
function analyzeEmotion(){
  if(!S.cameraOn){toast('Start camera first!');return;}
  if(!S.faceLoaded){runDemo();toast('Demo analysis ✓');return;}
  if(vidEl&&vidEl.readyState===4){faceapi.detectSingleFace(vidEl,new faceapi.TinyFaceDetectorOptions({scoreThreshold:.3})).withFaceExpressions().then(r=>{if(r){onDetection(r);toast('Emotion captured! ✓');}else toast('No face detected');});}
}
function runDemo(){
  const demos=[
    {dom:'happy',exp:{happy:.82,sad:.02,angry:.01,fearful:.01,disgusted:.01,surprised:.08,neutral:.05}},
    {dom:'sad',exp:{happy:.05,sad:.74,angry:.08,fearful:.06,disgusted:.02,surprised:.02,neutral:.03}},
    {dom:'neutral',exp:{happy:.15,sad:.08,angry:.05,fearful:.05,disgusted:.02,surprised:.05,neutral:.60}},
    {dom:'surprised',exp:{happy:.12,sad:.04,angry:.06,fearful:.08,disgusted:.01,surprised:.65,neutral:.04}},
  ];
  const d=demos[~~(Math.random()*demos.length)];
  S.emotion={dominant:d.dom,confidence:d.exp[d.dom],emotions:d.exp};
  updateEmotionUI(d.exp,d.dom,d.exp[d.dom]);
  setText('scan-status','Demo mode');
}

/* ══════════════════════════════
   YOUTUBE PLAYER
══════════════════════════════ */
window.onYouTubeIframeAPIReady=function(){
  S.ytPlayer=new YT.Player('yt-player-iframe',{
    height:'180',width:'320',
    playerVars:{autoplay:0,controls:0,modestbranding:1,rel:0,origin:location.origin},
    events:{
      onReady:()=>{S.ytReady=true},
      onStateChange:(e)=>{
        if(e.data===YT.PlayerState.PLAYING){S.playing=true;updatePlayBtn(true);startProgPoll();}
        else if(e.data===YT.PlayerState.PAUSED){S.playing=false;updatePlayBtn(false);}
        else if(e.data===YT.PlayerState.ENDED){S.playing=false;updatePlayBtn(false);stopProgPoll();nextT();}
      },
    },
  });
};
function initYT(){
  if(document.getElementById('yt-api-scr'))return;
  document.getElementById('yt-iframe-container').innerHTML='<div id="yt-player-iframe"></div>';
  const s=document.createElement('script');s.id='yt-api-scr';s.src='https://www.youtube.com/iframe_api';document.head.appendChild(s);
}
function playVideo(id){
  if(!S.ytReady||!S.ytPlayer){setTimeout(()=>playVideo(id),600);return;}
  S.ytPlayer.loadVideoById(id);S.ytPlayer.playVideo();
  S.playing=true;updatePlayBtn(true);
}
function togglePlay(){
  if(!S.ytPlayer||!S.ytReady)return;
  if(S.playing){S.ytPlayer.pauseVideo();S.playing=false;updatePlayBtn(false);}
  else{S.ytPlayer.playVideo();S.playing=true;updatePlayBtn(true);}
}
function updatePlayBtn(p){const b=document.getElementById('playbtn');if(b)b.querySelector('.ms').textContent=p?'pause':'play_arrow';}
let progInt=null;
function startProgPoll(){
  stopProgPoll();
  progInt=setInterval(()=>{
    if(!S.ytPlayer||!S.ytReady)return;
    try{const c=S.ytPlayer.getCurrentTime()||0,d=S.ytPlayer.getDuration()||0;if(d>0){setBar('pfill',(c/d)*100);setText('pcur',fmtT(~~c));setText('ptot',fmtT(~~d));}}catch(e){}
  },500);
}
function stopProgPoll(){if(progInt){clearInterval(progInt);progInt=null;}}
function seekPlayer(e){
  if(!S.ytPlayer||!S.ytReady)return;
  const r=document.getElementById('pbar').getBoundingClientRect();
  S.ytPlayer.seekTo((S.ytPlayer.getDuration()||0)*Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),true);
}
function toggleShuf(el){S.shuffle=!S.shuffle;el.classList.toggle('on',S.shuffle);toast(S.shuffle?'Shuffle on 🔀':'Shuffle off');}
function toggleRep(el){S.repeat=!S.repeat;el.classList.toggle('on',S.repeat);toast(S.repeat?'Repeat on 🔁':'Repeat off');}
function prevT(){if(!S.tracks.length)return;S.curIdx=(S.curIdx-1+S.tracks.length)%S.tracks.length;playCurrent();}
function nextT(){if(!S.tracks.length)return;if(S.repeat){playCurrent();return;}S.curIdx=S.shuffle?~~(Math.random()*S.tracks.length):(S.curIdx+1)%S.tracks.length;playCurrent();}
function playCurrent(){
  const t=S.tracks[S.curIdx];if(!t)return;
  updatePlayerUI(t);if(t.videoId)playVideo(t.videoId);
  renderTracks();S.songs++;localStorage.setItem('eam_songs',S.songs);
}
function updatePlayerUI(t){
  const title=t.title||t.ytTitle||'Unknown',artist=t.artist||'Unknown Artist';
  setText('p-title','');setText('p-artist','');
  setText('np-hero-title',title);
  setText('np-hero-sub',`${artist} · ${(S.emotion.dominant||'mood')[0].toUpperCase()+(S.emotion.dominant||'mood').slice(1)}`);
  setText('np-title',title);setText('np-artist',artist);
  const img=document.getElementById('np-art-img'),ph=document.getElementById('np-art-ph');
  if(t.thumbnail){if(img){img.src=t.thumbnail;img.style.display='block';}if(ph)ph.style.display='none';}
  else{if(img)img.style.display='none';if(ph)ph.style.display='';}
  setBar('pfill',0);setText('pcur','0:00');setText('ptot','0:00');
}
function fmtT(s){return`${~~(s/60)}:${String(s%60).padStart(2,'0')}`}

/* ══════════════════════════════
   MUSIC RECOMMENDATIONS
══════════════════════════════ */
async function loadMusic(emotion,language){
  const tlist=document.getElementById('tlist'),lbl=document.getElementById('tlist-lbl');
  if(tlist)tlist.innerHTML='<div class="ldr"><span class="ms ldr-spin">refresh</span>Finding your soundtrack…</div>';
  if(lbl)lbl.textContent='Loading…';
  const emap={happy:'happy',sad:'sad',angry:'angry',fearful:'anxious',surprised:'happy',disgusted:'angry',neutral:'neutral',calm:'calm'};
  const emo=emap[emotion]||'neutral';
  setText('music-mood-label',emotion[0].toUpperCase()+emotion.slice(1));
  try{
    const r=await fetch(`${API_BASE}/api/music/recommend?emotion=${emo}&language=${language}&max=14`);
    if(!r.ok)throw new Error(`HTTP ${r.status}`);
    const data=await r.json();
    S.allTracks=(data.tracks||[]).map(t=>({...t,videoId:t.videoId||t.id})).filter(t=>t.videoId);S.tracks=S.allTracks;
    if(lbl)lbl.textContent=`${data.languageLabel||language} · ${S.allTracks.length} tracks`;
    if(S.tracks.length){S.curIdx=0;updatePlayerUI(S.tracks[0]);}
    renderTracks();
  }catch(e){
    console.error('[Music]',e.message);
    if(tlist)tlist.innerHTML='<div class="ldr" style="color:var(--magenta)"><span class="ms" style="font-size:28px;display:block;margin-bottom:8px">cloud_off</span>Backend offline<br/><span style="font-size:11px">Run: cd backend &amp;&amp; npm start</span></div>';
    if(lbl)lbl.textContent='Connection error';
  }
}
function renderTracks(filter){
  const el=document.getElementById('tlist');if(!el)return;
  let tracks=S.allTracks;
  if(filter&&filter!=='all')tracks=S.allTracks.filter(t=>(t.language||'').toLowerCase()===filter.toLowerCase());
  if(!tracks.length){el.innerHTML='<div class="ldr"><span class="ms mf" style="font-size:24px;display:block;animation:none">music_off</span>No tracks found</div>';return;}
  const cur=S.tracks[S.curIdx];
  el.innerHTML=tracks.map((t,i)=>`
    <div class="track-item${cur?.videoId===t.videoId?' active':''}" onclick="selectTrack('${esc(t.videoId||'')}')">
      <div class="track-num">${cur?.videoId===t.videoId
        ?'<span class="ms mf" style="color:var(--cyan);font-size:17px">graphic_eq</span>'
        :(i+1)}</div>
      <div class="track-art">${t.thumbnail
        ?`<img src="${t.thumbnail}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover;border-radius:10px"/>`
        :`<div class="track-art-bg" style="background:rgba(0,229,255,.12)">🎵</div>`}</div>
      <div class="track-info">
        <div class="track-title">${esc(t.title||t.ytTitle||'Unknown')}</div>
        <div class="track-artist">${esc(t.artist||'Unknown')}</div>
      </div>
      <div class="track-dur" style="font-size:9px;color:var(--text3)">${t.language||''}</div>
      <div class="track-like${S.liked.has(t.videoId)?' liked':''}" onclick="event.stopPropagation();likeTrack('${esc(t.videoId||'')}')">
        <span class="ms${S.liked.has(t.videoId)?' mf':''}">favorite</span>
      </div>
    </div>`).join('');
}
function selectTrack(vid){
  const idx=S.allTracks.findIndex(t=>t.videoId===vid);if(idx===-1)return;
  S.tracks=S.allTracks;S.curIdx=idx;playCurrent();
}
function filterLang(el,lang){
  musicLangFilter=lang;
  document.querySelectorAll('#music-lang-chips .mood-chip').forEach(c=>c.classList.remove('active'));
  el.classList.add('active');renderTracks(lang==='all'?null:lang);
}
function refreshTracks(){toast('Refreshing…');loadMusic(S.emotion.dominant||'happy',S.lang);}
function likeTrack(id){
  S.liked.has(id)?S.liked.delete(id):S.liked.add(id);
  localStorage.setItem('eam_liked',JSON.stringify([...S.liked]));
  toast(S.liked.has(id)?'Added to favourites ❤️':'Removed from favourites');
  renderTracks(musicLangFilter==='all'?null:musicLangFilter);
}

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
const NAV_PAGES=['scanner','music','chat','journal','profile'];
function navigate(pageId){
  const cur=document.querySelector('.page.active'),next=document.getElementById('page-'+pageId);
  if(!next||cur===next)return;
  cur.classList.add('exit');setTimeout(()=>cur.classList.remove('active','exit'),480);
  next.classList.add('active');
  // Bottom nav
  if(NAV_PAGES.includes(pageId)){
    document.getElementById('bottom-nav').classList.add('visible');
    document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
    const ni=document.getElementById('ni-'+pageId);if(ni)ni.classList.add('active');
  }else{document.getElementById('bottom-nav').classList.remove('visible');}
  // Stagger reset
  const sg=next.querySelector('.stg');
  if(sg)sg.querySelectorAll(':scope>*').forEach(el=>{el.style.animation='none';el.style.opacity='0';void el.offsetHeight;el.style.animation='';});
  // Page init
  if(pageId==='music'){initYT();loadMusic(S.emotion.dominant||'happy',S.lang);}
  if(pageId==='chat'){setText('chat-emo-pill',S.emotion.dominant?(S.emotion.dominant[0].toUpperCase()+S.emotion.dominant.slice(1)):'—');if(!document.getElementById('chat-body').children.length)setTimeout(loadAISuggestion,400);}
  if(pageId==='profile')initProfile();
  if(pageId==='journal')initJournal();
}

/* ── AUTH ── */
function handleLogin(){
  const e=document.getElementById('login-email').value.trim(),p=document.getElementById('login-pw').value;
  if(!e){toast('Enter your email');return;}if(!p){toast('Enter your password');return;}
  const name=e.split('@')[0].replace(/[._]/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
  S.user={name,email:e};localStorage.setItem('eam_user',JSON.stringify(S.user));
  toast('Welcome back! 🎵');setTimeout(()=>navigate('onboard'),800);
}
function handleSignup(){
  const n=document.getElementById('su-name').value.trim(),e=document.getElementById('su-email').value.trim(),p=document.getElementById('su-pw').value;
  if(!n){toast('Enter your name');return;}if(!e){toast('Enter your email');return;}if(p.length<6){toast('Password must be 6+ chars');return;}
  S.user={name:n,email:e};localStorage.setItem('eam_user',JSON.stringify(S.user));
  toast('Account created! ✨');setTimeout(()=>navigate('onboard'),800);
}
function togglePw(id,btn){const i=document.getElementById(id),show=i.type==='password';i.type=show?'text':'password';btn.querySelector('.ms').textContent=show?'visibility_off':'visibility';}
function updateStrength(v){
  const bars=document.querySelectorAll('#strength-bar span');bars.forEach(b=>b.className='');
  if(!v)return;let s=0;if(v.length>=8)s++;if(/[A-Z]/.test(v))s++;if(/[0-9]/.test(v))s++;if(/[^A-Za-z0-9]/.test(v))s++;
  const cl=s<=1?'sw':s<=2?'sm_':'ss';for(let i=0;i<s&&i<4;i++)bars[i].className=cl;
}
function signOut(){toast('Signing out… 👋');S.user=null;localStorage.removeItem('eam_user');setTimeout(()=>navigate('splash'),1200);}

/* ── ONBOARD ── */
let obSlide=0;
const obTrack=document.getElementById('onboard-slides');
let obStartX=0;
obTrack.addEventListener('touchstart',e=>{obStartX=e.touches[0].clientX},{passive:true});
obTrack.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-obStartX;if(Math.abs(dx)>50){dx<0?goSlide(Math.min(obSlide+1,2)):goSlide(Math.max(obSlide-1,0));}});
function goSlide(n){
  obSlide=n;obTrack.style.transform=`translateX(-${n*100/3}%)`;
  document.querySelectorAll('.dot').forEach((d,i)=>d.classList.toggle('active',i===n));
  const btn=document.getElementById('onboard-btn');
  if(btn)btn.innerHTML=n===2?'<span class="ms mf">auto_awesome</span>Start Scanning<span class="ms">arrow_forward</span>':'Continue<span class="ms">arrow_forward</span>';
}
function onboardNext(){obSlide<2?goSlide(obSlide+1):navigate('scanner');}

/* ── LANG ── */
function setLang(el,lang){
  S.lang=lang;
  document.querySelectorAll('.lang-chip').forEach(c=>c.classList.remove('active'));
  el.classList.add('active');toast(`Music language: ${lang}`);
}

/* ── JOURNAL ── */
const jTags=[{l:'😊 Joyful',c:'#00e5ff'},{l:'😌 Calm',c:'#00f5a0'},{l:'⚡ Energised',c:'#ffb347'},{l:'🔮 Focused',c:'#bf5fff'},{l:'💫 Inspired',c:'#ff2d78'},{l:'😔 Melancholic',c:'#64748b'},{l:'😤 Frustrated',c:'#ef4444'},{l:'🥰 Grateful',c:'#f97316'}];
let selTags=[];
function initJournal(){
  setText('journal-date','Today · '+new Date().toLocaleDateString('en-IN',{weekday:'long',year:'numeric',month:'long',day:'numeric'}));
  buildMoodTags();renderJournalEntries();
}
function buildMoodTags(){
  const el=document.getElementById('mood-tags');if(!el||moodTagsBuilt)return;moodTagsBuilt=true;
  el.innerHTML='<span style="font-size:11px;color:var(--text2);align-self:center;font-family:var(--font-d);font-weight:600">Tag:</span>';
  jTags.forEach(({l,c})=>{
    const d=document.createElement('div');
    d.style.cssText=`display:inline-flex;align-items:center;padding:5px 12px;border-radius:99px;font-family:var(--font-d);font-size:11px;font-weight:700;cursor:pointer;border:1px solid;color:${c};border-color:${c}40;background:${c}15;transition:all .18s;margin-top:4px`;
    d.textContent=l;
    d.onclick=function(){const a=this.dataset.a==='1';this.dataset.a=a?'':'1';this.style.background=a?`${c}15`:`${c}33`;if(a)selTags=selTags.filter(x=>x!==l);else selTags.push(l);};
    el.appendChild(d);
  });
}
function saveJournalEntry(){
  const text=document.getElementById('journal-text')?.value.trim();
  if(!text){toast('Write something first!');return;}
  S.journal.unshift({id:Date.now(),date:new Date().toISOString(),text,tags:[...selTags],emotion:S.emotion.dominant,confidence:S.emotion.confidence});
  localStorage.setItem('eam_journal',JSON.stringify(S.journal.slice(0,100)));
  document.getElementById('journal-text').value='';selTags=[];
  document.querySelectorAll('#mood-tags [data-a="1"]').forEach(el=>{el.dataset.a='';const c=el.style.color;el.style.background=`${c}15`;});
  renderJournalEntries();toast('Entry saved ✓');
}
function renderJournalEntries(){
  const el=document.getElementById('journal-entries');if(!el)return;
  const entries=S.journal.slice(0,10);
  if(!entries.length){el.innerHTML='<div style="text-align:center;padding:24px;color:var(--text3);font-size:13px">No entries yet — write your first! ✍️</div>';return;}
  const ec={happy:'#ffb347',sad:'#60a5fa',angry:'#ff2d78',fearful:'#bf5fff',neutral:'#8892aa',disgusted:'#84cc16',surprised:'#ffb347'};
  el.innerHTML=entries.map(e=>{
    const d=new Date(e.date),ds=d.toLocaleDateString('en-IN',{weekday:'short',month:'short',day:'numeric'});
    const c=ec[e.emotion]||'#8892aa';
    return`<div class="journal-entry"><div class="je-top"><span class="je-date">${ds}</span><span class="je-mood" style="--jm-bg:${c}18;--jm-c:${c}">${(e.emotion||'neutral')[0].toUpperCase()+(e.emotion||'neutral').slice(1)} ${~~((e.confidence||.5)*100)}%</span></div><p class="je-text">${esc(e.text)}</p></div>`;
  }).join('');
}

/* ── PROFILE ── */
const mc=['#00e5ff','#ff2d78','#bf5fff','#ffb347','#00f5a0','#ff4444','#22c55e','#d946ef'];
const mn=['Joy','Love','Calm','Energy','Peace','Stress','Growth','Inspired'];
function initProfile(){
  if(S.user){setText('prof-name',S.user.name||'Guest');setText('prof-handle',S.user.email||'@eam.mirror');setText('av-initials',(S.user.name||'G')[0].toUpperCase());setText('prof-so-sub',`See you next time, ${S.user.name?.split(' ')[0]||'friend'}`);}
  setText('stat-scans',S.scans);setText('stat-songs',S.songs);
  setText('stat-mood',S.emotion.dominant?(S.emotion.dominant[0].toUpperCase()+S.emotion.dominant.slice(1)):'—');
  setText('stat-ai',S.faceLoaded?'Live':'Demo');
  if(!moodGridBuilt){moodGridBuilt=true;const g=document.getElementById('mood-g');if(g){g.innerHTML='';for(let i=0;i<28;i++){const ci=~~(Math.random()*mc.length),d=document.createElement('div');d.className='md';d.style.cssText=`background:${mc[ci]}bb;box-shadow:0 0 10px ${mc[ci]}44`;const dt=new Date(Date.now()-(27-i)*86400000);d.title=`${dt.toLocaleDateString('en-IN',{month:'short',day:'numeric'})}: ${mn[ci]}`;d.onclick=()=>toast(`${dt.toLocaleDateString('en-IN',{weekday:'short',month:'short',day:'numeric'})}: ${mn[ci]}`);g.appendChild(d);}}}
}
async function checkAPI(){
  const el=document.getElementById('api-status');if(el)el.textContent='Checking…';
  try{
    const r=await fetch(`${API_BASE}/api/health`,{signal:AbortSignal.timeout(4000)});
    const d=await r.json();
    if(el)el.textContent=`Gemini:${d.env.gemini?'✓':'✗'} · YouTube:${d.env.youtube?'✓':'✗'} · Running ✓`;
    toast(`Backend OK · Gemini:${d.env.gemini?'✓':'✗'} · YouTube:${d.env.youtube?'✓':'✗'}`);
  }catch(e){
    if(el)el.textContent='Backend offline — run npm start';
    toast('Backend offline! Run: cd backend && npm start');
  }
}
function exportData(){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify({journal:S.journal,scans:S.scans,songs:S.songs,exportedAt:new Date().toISOString()},null,2)],{type:'application/json'}));
  a.download=`eam-mirror-${Date.now()}.json`;a.click();toast('Data exported!');
}

/* ── THEME ── */
const THEMES={nebula:{bg:'#04060f',cyan:'#00e5ff',violet:'#bf5fff',magenta:'#ff2d78'},solar:{bg:'#0f0600',cyan:'#ffb347',violet:'#f97316',magenta:'#ef4444'},forest:{bg:'#010a06',cyan:'#00f5a0',violet:'#00d4aa',magenta:'#22c55e'},rose:{bg:'#08010a',cyan:'#ff2d78',violet:'#bf5fff',magenta:'#fb923c'},mono:{bg:'#070708',cyan:'#e2e8f0',violet:'#94a3b8',magenta:'#64748b'}};
function setTheme(name,el){
  const T=THEMES[name];
  const s=document.documentElement.style;
  s.setProperty('--bg',T.bg);s.setProperty('--cyan',T.cyan);s.setProperty('--violet',T.violet);s.setProperty('--magenta',T.magenta);
  document.querySelectorAll('.tsw').forEach(t=>t.classList.remove('on'));
  el.classList.add('on');toast(`Theme: ${name} ✓`);
}
function openC(){document.getElementById('cdrawer').classList.add('show');document.getElementById('cov').classList.add('show');}
function closeC(){document.getElementById('cdrawer').classList.remove('show');document.getElementById('cov').classList.remove('show');}
(()=>{const dw=document.getElementById('cdrawer');let sy=0,dy=0,dr=false;dw.addEventListener('touchstart',e=>{sy=e.touches[0].clientY;dy=0;dr=true},{passive:true});dw.addEventListener('touchmove',e=>{if(!dr)return;dy=Math.max(0,e.touches[0].clientY-sy);dw.style.transform=`translateY(${dy}px)`;},{passive:true});dw.addEventListener('touchend',()=>{dr=false;if(dy>90){closeC();dw.style.transform='';}else dw.style.transform='';dy=0;});})();

/* ── Utils ── */
function setText(id,v){const el=document.getElementById(id);if(el)el.textContent=v;}
function setBar(id,pct){const el=document.getElementById(id);if(el)el.style.width=Math.round(pct)+'%';}
function esc(s){if(!s)return'';return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function rip(e,btn){const r=document.createElement('span');r.className='ripple';const rect=btn.getBoundingClientRect(),sz=Math.max(rect.width,rect.height);r.style.cssText=`width:${sz}px;height:${sz}px;left:${e.clientX-rect.left-sz/2}px;top:${e.clientY-rect.top-sz/2}px`;btn.appendChild(r);setTimeout(()=>r.remove(),540);}
let toastT;
function toast(msg){const el=document.getElementById('toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('show'),2800);}

/* ── INIT ── */
(async function init(){
  document.getElementById('page-splash').classList.add('active');
  if(S.user)setTimeout(()=>navigate('scanner'),100);
  try{await loadFaceModels();}catch(e){document.getElementById('model-overlay').classList.add('hidden');}
})();
