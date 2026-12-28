'use strict';
/* Background animation, screen navigation and toasts. Screens live in js/views. */

/* ── Aurora background ── */
(function aurora(){
  const cvs=document.getElementById('bg-canvas'),ctx=cvs.getContext('2d');
  const colours=['rgba(0,229,255,','rgba(191,95,255,','rgba(255,45,120,','rgba(255,179,71,','rgba(0,245,160,'];
  const blobs=[{x:.15,y:.1,r:.35,c:'rgba(0,229,255,0.07)',vx:.0003,vy:.0002,ph:0},{x:.8,y:.85,r:.3,c:'rgba(191,95,255,0.06)',vx:-.0002,vy:-.0003,ph:1},{x:.5,y:.4,r:.25,c:'rgba(255,45,120,0.05)',vx:.0004,vy:-.0001,ph:2}];
  let width=0,height=0;
  const resize=()=>{width=cvs.width=innerWidth;height=cvs.height=innerHeight;};
  resize();addEventListener('resize',resize);
  const spawn=(p,first)=>Object.assign(p,{x:Math.random()*width,y:first?Math.random()*height:height+20,vx:(Math.random()-.5)*.4,vy:-(Math.random()*.8+.2),max:Math.random()*.5+.1,size:Math.random()*2+.5,colour:colours[~~(Math.random()*colours.length)],life:0,span:Math.random()*300+200});
  const particles=Array.from({length:60},()=>spawn({},true));
  (function frame(){
    ctx.clearRect(0,0,width,height);
    const t=Date.now()/1000;
    for(const b of blobs){
      const x=(b.x+Math.sin(t*b.vx*1000+b.ph)*.1)*width,y=(b.y+Math.cos(t*b.vy*1000+b.ph)*.08)*height,r=b.r*Math.max(width,height);
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,b.c);g.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    }
    for(const p of particles){
      p.x+=p.vx;p.y+=p.vy;p.life++;
      const k=p.life/p.span,alpha=Math.max(0,k<.1?p.max*(k/.1):k>.7?p.max*(1-(k-.7)/.3):p.max);
      ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fillStyle=p.colour+alpha+')';ctx.fill();
      if(p.life>=p.span)spawn(p,false);
    }
    requestAnimationFrame(frame);
  })();
})();

/* ── Navigation ── */
const NAV_PAGES=['home','scan','insights','music','chat','journal','profile','calm','privacy','about','developer'];
function navigate(pageId){
  const cur=document.querySelector('.page.active'),next=document.getElementById('page-'+pageId);
  if(!next||cur===next)return;
  next.classList.remove('exit');
  if(cur){cur.classList.add('exit');cur.inert=true;setTimeout(()=>{if(cur.classList.contains('exit'))cur.classList.remove('active','exit');},480);}
  next.classList.add('active');next.inert=false;
  document.getElementById('bottom-nav').classList.toggle('visible',NAV_PAGES.includes(pageId));
  document.querySelectorAll('.nav-item').forEach(item=>{
    const on=item.id==='ni-'+pageId;
    item.classList.toggle('active',on);
    on?item.setAttribute('aria-current','page'):item.removeAttribute('aria-current');
  });
  document.dispatchEvent(new CustomEvent('eam:page',{detail:{from:cur?.id.slice(5),to:pageId}}));
}

/* ── Toast ── */
let toastTimer;
function toast(message){
  const el=document.getElementById('toast');
  el.textContent=message;el.classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2800);
}
