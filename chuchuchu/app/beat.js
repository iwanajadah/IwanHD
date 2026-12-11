const $=s=>document.querySelector(s),TAU=Math.PI*2,rand=(a,b)=>a+Math.random()*(b-a),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const easeOut=t=>1-Math.pow(1-t,3),back=t=>{t=clamp(t);const c=1.9;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2);};
const cv=$('#cv'),g=cv.getContext('2d');
let W,H,DPR,M;
function resize(){DPR=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;M=Math.min(W,H);cv.width=W*DPR;cv.height=H*DPR;g.setTransform(DPR,0,0,DPR,0,0);}
addEventListener('resize',resize);resize();
const store={get(k,d){try{const v=localStorage.getItem('chubeat-'+k);return v===null?d:JSON.parse(v);}catch(e){return d;}},set(k,v){try{localStorage.setItem('chubeat-'+k,JSON.stringify(v));}catch(e){}}};

/* =====================================================================
   SCENE TIMELINE: seconds into the song, matched to the original PV.
   Nudge a "t" value if a cut lands a little early or late.
   ===================================================================== */
const TL=[
  // measured against the original video's cuts
  {t:0,    type:'intro',   name:'INTRO'},
  {t:5,    type:'lyric',   name:'VERSE',      bg:'polka',  text:'ドキドキ止まらない'},
  {t:10,   type:'chant',   name:'CHU♡'},
  {t:16,   type:'title',   name:'CHU CHU CHU'},
  {t:29.5, type:'lyric',   name:'VERSE 2',    bg:'zigzag', text:'ねぇこっち向いて'},
  {t:44,   type:'glitch',  name:'CHU♡'},
  {t:55,   type:'shapes',  name:'BRIDGE',     text:'好きかも'},
  {t:70.5, type:'hearts',  name:'INTERLUDE'},
  {t:92,   type:'gingham', name:'…',          text:'私'},
  {t:99,   type:'frame',   name:'MEMORY'},
  {t:111,  type:'harle',   name:'CHU♡'},
  {t:116,  type:'lyric',   name:'LAST CHORUS',bg:'harle',  text:'もう止められない'},
  {t:119.5,type:'harle',   name:'CHU♡'},
  {t:137,  type:'lyric',   name:'OUTRO',      bg:'polka',  text:'大好き'},
  {t:139.5,type:'credits', name:'CREDITS'}
];
const CREDITS=[['Music','ガネメ'],['Vocal','TaSk'],['Original','U.N.オーエンは彼女なのか？'],['Web PV','Chu♡Beat']];

/* ================= SOURCE: the song's YouTube player ================= */
const VIDEO_ID='hJ78i-6uwGM';
let mode='yt',player=null,ytReady=false,playing=false,started=false,vol=.8;
let ytRaw=-1,ytBase=0,ytWall=0,demoElapsed=0,demoStartedAt=0;
function useDemoFallback(){
  if(mode==='demo')return;
  mode='demo';demoElapsed=ytBase;demoStartedAt=performance.now();
  $('#mon').classList.add('off');$('#go').disabled=false;$('#go').textContent='▶ PREVIEW WITHOUT SONG';
  if(started)setPlaying(true);
  showHint('The song could not play here. <a href="https://www.youtube.com/watch?v=hJ78i-6uwGM" target="_blank" rel="noopener noreferrer">Open it on YouTube ↗</a>. The wallet challenge still works.',0);
}
window.onYouTubeIframeAPIReady=()=>{
  player=new YT.Player('yt',{videoId:VIDEO_ID,playerVars:{playsinline:1,rel:0,modestbranding:1},events:{
    onReady:()=>{ytReady=true;player.setVolume(vol*100);$('#go').disabled=false;$('#go').textContent='▶ PLAY SONG';},
    onStateChange:e=>{if(mode==='yt')setPlaying(e.data===YT.PlayerState.PLAYING);},
    onError:e=>{window.lastYouTubeError=e.data;if([100,101,150].includes(e.data))useDemoFallback();}}});
};
(function(){const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.onerror=useDemoFallback;document.head.appendChild(s);
  setTimeout(()=>{if(!ytReady)useDemoFallback();},10000);})();
function songTime(){
  if(mode==='demo')return playing?demoElapsed+(performance.now()-demoStartedAt)/1000:demoElapsed;
  if(!ytReady)return 0;
  const t=player.getCurrentTime()||0,now=performance.now()/1000;
  if(t!==ytRaw){ytRaw=t;ytBase=t;ytWall=now;}
  return playing?ytBase+Math.min(.5,now-ytWall):ytBase;
}
function songDur(){return mode==='yt'&&ytReady?player.getDuration()||184:184;}
function setPlaying(p){playing=p;$('#pp').textContent=p?'❚❚':'▶';}
function begin(){
  if(mode==='yt'&&!ytReady)return;
  if(!started){started=true;$('#start').classList.add('hide');}
  if(mode==='demo'){demoStartedAt=performance.now();setPlaying(true);}else player.playVideo();
}
function toggle(){if(!started)return begin();
  if(mode==='demo'){if(playing){demoElapsed=songTime();setPlaying(false);}else{demoStartedAt=performance.now();setPlaying(true);}}
  else if(ytReady){playing?player.pauseVideo():player.playVideo();}}
let hintT=0;function showHint(h,ms){const el=$('#hint');el.innerHTML=h;el.classList.remove('hide');clearTimeout(hintT);if(ms)hintT=setTimeout(()=>el.classList.add('hide'),ms);}

/* ================= BEAT ================= */
let bpm=store.get('bpm',170),offset=store.get('offset',0),taps=[],lastB=-1;
const showBpm=()=>$('#bpm').textContent=bpm.toFixed(1).replace(/\.0$/,'')+' BPM';showBpm();
// SHIFT moves the whole animation (scenes + bounce) relative to the music
let shift=store.get('shift',0);
const vt=()=>songTime()+shift;
function tap(){const t=vt();if(!playing)return;$('#tap').classList.add('hit');setTimeout(()=>$('#tap').classList.remove('hit'),90);
  if(taps.length&&t-taps[taps.length-1]>2)taps=[];taps.push(t);if(taps.length>16)taps.shift();
  if(taps.length>=4){const n=taps.length-1;bpm=clamp(60/((taps[n]-taps[0])/n),60,240);showBpm();}
  const sp=60/bpm;offset=((t%sp)+sp)%sp;store.set('bpm',bpm);store.set('offset',offset);lastB=Math.floor((t-offset)/sp);onBeat();}
function nudge(d){shift=Math.round((shift+d)*10)/10;store.set('shift',shift);
  showHint('Animation '+(shift===0?'in default sync':(shift>0?'ahead of':'behind')+' the music by <b>'+Math.abs(shift).toFixed(1)+'s</b>'),1800);}
$('#tap').onclick=tap;$('#nl').onclick=()=>nudge(-.1);$('#nr').onclick=()=>nudge(.1);
/* ================= DRAWING KIT ================= */
const RED='#e8213a',DARK='#9e1030';
const stripeTile=(()=>{const c=document.createElement('canvas');c.width=c.height=40;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,40,40);
  x.strokeStyle=RED;x.lineWidth=15;[-40,0,40].forEach(k=>{x.beginPath();x.moveTo(k,40);x.lineTo(k+40,0);x.stroke();});return c;})();
const PAT=g.createPattern(stripeTile,'repeat');
const isLatin=s=>/^[\x00-\x7F♡]+$/.test(s);
function fontFor(s,size){return `${size}px ${isLatin(s)?'"Dela Gothic One"':'"Mochiy Pop One"'}`;}
// candy-stripe lettering with white outline + dark red drop shadow (the PV's signature type)
function stripeText(txt,x,y,size,align='center'){
  g.font=fontFor(txt,size);g.textAlign=align;g.textBaseline='middle';g.lineJoin='round';
  g.strokeStyle=DARK;g.fillStyle=DARK;g.lineWidth=size*.14;g.strokeText(txt,x+size*.05,y+size*.06);g.fillText(txt,x+size*.05,y+size*.06);
  g.strokeStyle='#fff';g.strokeText(txt,x,y);
  PAT.setTransform(new DOMMatrix().scaleSelf(size/170));g.fillStyle=PAT;g.fillText(txt,x,y);
  g.strokeStyle=RED;g.lineWidth=Math.max(1.5,size*.02);g.strokeText(txt,x,y);
}
function heartPath(x,y,s,keep){if(!keep)g.beginPath();for(let i=0;i<=36;i++){const t=i/36*TAU,hx=16*Math.pow(Math.sin(t),3),hy=-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t));
  i?g.lineTo(x+hx*s/17,y+hy*s/17):g.moveTo(x+hx*s/17,y+hy*s/17);}g.closePath();}
function outlineHeart(x,y,s,rot,col=RED,w=3,fill){g.save();g.translate(x,y);g.rotate(rot);heartPath(0,0,s);if(fill){g.fillStyle=fill;g.fill();}g.strokeStyle=col;g.lineWidth=w;g.stroke();g.restore();}
function heart3d(x,y,s,col,rot){g.save();g.translate(x,y);g.rotate(rot);heartPath(0,0,s);g.fillStyle=col;g.fill();
  const gr=g.createRadialGradient(-s*.4,-s*.4,0,0,0,s*1.2);gr.addColorStop(0,'rgba(255,255,255,.55)');gr.addColorStop(.5,'rgba(255,255,255,0)');gr.addColorStop(1,'rgba(0,0,0,.18)');
  g.fillStyle=gr;g.fill();g.restore();}
function star5(x,y,r,rot){g.beginPath();for(let i=0;i<10;i++){const a=rot+i*Math.PI/5-Math.PI/2,rr=i%2?r*.45:r;g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr);}g.closePath();}
function sparkle(x,y,s,rot){g.beginPath();for(let i=0;i<8;i++){const a=rot+i*Math.PI/4,r=i%2?s*.28:s;g.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);}g.closePath();}

/* easing + springs */
const easeInOut=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
function bounceOut(t){t=clamp(t);const n=7.5625,d=2.75;if(t<1/d)return n*t*t;if(t<2/d)return n*(t-=1.5/d)*t+.75;if(t<2.5/d)return n*(t-=2.25/d)*t+.9375;return n*(t-=2.625/d)*t+.984375;}
const wobble=a=>Math.exp(-a*7)*Math.sin(a*32);        // jelly wobble after an impact
let seedN=1;const srand=()=>((seedN=(seedN*16807)%2147483647)/2147483647);

// backgrounds
function polka(base,dot,sp,r,t){g.fillStyle=base;g.fillRect(0,0,W,H);g.fillStyle=dot;g.beginPath();const ox=((t*20)%sp+sp)%sp,oy=((t*12)%sp+sp)%sp;
  for(let j=-1,y=-sp+oy;y<H+sp;y+=sp/2,j++)for(let x=-sp+ox+(j%2?sp/2:0);x<W+sp;x+=sp){g.moveTo(x+r,y);g.arc(x,y,r,0,TAU);}g.fill();}
function heartsBg(t){g.fillStyle='#fff3f7';g.fillRect(0,0,W,H);const sp=52,o=((t*15)%sp+sp)%sp;g.fillStyle='#ffd0de';
  for(let j=0,y=-sp+o;y<H+sp;y+=sp,j++)for(let x=-sp+(j%2?sp/2:0)-o;x<W+sp;x+=sp){heartPath(x,y,8);g.fill();}}
function zigzag(t){g.fillStyle='#e7b0e6';g.fillRect(0,0,W,H);g.strokeStyle='#f4cff3';g.lineWidth=5;const o=((t*30)%24+24)%24;
  for(let y=-20;y<H+20;y+=22){g.beginPath();for(let x=-24-o;x<W+24;x+=12)g.lineTo(x,y+((x+o)/12&1?7:-7));g.stroke();}}
function harle(t){g.fillStyle='#fff';g.fillRect(0,0,W,H);const w=64,h=96,ox=((t*24)%w+w)%w,oy=((t*36)%h+h)%h;g.fillStyle='#f7aac4';g.beginPath();
  for(let j=-2;j*h/2<H+h;j++)for(let i=-2;i*w<W+w;i++){const x=i*w+(j&1?w/2:0)+ox,y=j*h/2+oy;g.moveTo(x,y-h/2);g.lineTo(x+w/2,y);g.lineTo(x,y+h/2);g.lineTo(x-w/2,y);}g.fill();}
function plaid(x0,y0,w,h,sp,t,base='#fde3ea',band='rgba(240,110,150,.32)'){g.fillStyle=base;g.fillRect(x0,y0,w,h);g.fillStyle=band;const o=((t*10)%(sp*2)+sp*2)%(sp*2);
  for(let x=x0-sp*2+o;x<x0+w;x+=sp*2)g.fillRect(x,y0,sp,h);for(let y=y0-sp*2+o;y<y0+h;y+=sp*2)g.fillRect(x0,y,w,sp);}
function ginghamCircle(x,y,r,t,a=.75){g.save();g.globalAlpha=a;g.beginPath();g.arc(x,y,r,0,TAU);g.clip();plaid(x-r,y-r,r*2,r*2,r/9,t,'#ffe9ef','rgba(244,120,160,.35)');g.restore();}
function grid3d(lt){g.fillStyle='#f5f4f7';g.fillRect(0,0,W,H);g.save();g.translate(W/2,H*.5);g.rotate(-.35+lt*.01);g.scale(1,.55);g.strokeStyle='#d9d7de';g.lineWidth=1.5;g.beginPath();
  const R=Math.hypot(W,H)*1.3,o=(lt*40)%48;for(let k=-R;k<=R;k+=48){g.moveTo(k+o,-R);g.lineTo(k+o,R);g.moveTo(-R,k+o);g.lineTo(R,k+o);}g.stroke();g.restore();
  const v=g.createRadialGradient(W/2,H/2,M*.3,W/2,H/2,Math.hypot(W,H)*.6);v.addColorStop(0,'rgba(255,255,255,0)');v.addColorStop(1,'rgba(200,190,210,.45)');g.fillStyle=v;g.fillRect(0,0,W,H);}
function heartRows(lt,rows){rows.forEach((r,ri)=>{const N=13;for(let i=0;i<N;i++){const u=(((i/N)+lt*.06*(ri%2?1:1.3))%1+1)%1;
  const x=lerp(-.15*W,1.15*W,u),y=H*r.y+u*H*.55-Math.sin(u*Math.PI)*H*.12+Math.sin(lt*4+i*.7+ri)*H*.015,
        s=(10+u*28)*(1+V.pulse*.22*(1-((i+ri)%2)*.5))*M/700;
  heart3d(x,y,s,r.c,Math.sin(lt*2+i)*.25);}});}
// speed lines bursting from centre, re-seeded every beat so they flicker in time
function speedLines(col,alpha,count=46){seedN=V.beats*97+11;const cx=W/2,cy=H/2,R=Math.hypot(W,H);g.save();g.fillStyle=col;g.globalAlpha=alpha*(.5+V.pulse*.5);
  for(let i=0;i<count;i++){const a=srand()*TAU,w=.004+srand()*.012,r0=M*(.32+srand()*.25);g.beginPath();
    g.moveTo(cx+Math.cos(a)*r0,cy+Math.sin(a)*r0);g.lineTo(cx+Math.cos(a-w)*R,cy+Math.sin(a-w)*R);g.lineTo(cx+Math.cos(a+w)*R,cy+Math.sin(a+w)*R);g.fill();}g.restore();}

// cute props (original simple drawings)
function lollipop(x,y,s,rot){g.save();g.translate(x,y);g.rotate(rot);g.fillStyle='#e9d3b0';g.fillRect(-s*.05,s*.3,s*.1,s*1.1);
  heartPath(0,0,s*.55);g.fillStyle='#fff';g.fill();g.save();g.clip();g.strokeStyle='#f0496b';g.lineWidth=s*.09;for(let k=0;k<4;k++){g.beginPath();g.arc(0,0,s*(.12+k*.15),V.now*3,V.now*3+TAU*.8);g.stroke();}g.restore();
  heartPath(0,0,s*.55);g.strokeStyle=DARK;g.lineWidth=2;g.stroke();g.fillStyle='#ffc94d';[-1,1].forEach(d=>{g.beginPath();g.moveTo(0,s*.62);g.lineTo(d*s*.3,s*.48);g.lineTo(d*s*.3,s*.78);g.closePath();g.fill();});g.restore();}
function cake(x,y,s,rot){g.save();g.translate(x,y);g.rotate(rot);g.fillStyle='#fff7ea';g.beginPath();g.moveTo(-s*.6,-s*.1);g.lineTo(s*.6,-s*.25);g.lineTo(s*.6,s*.35);g.lineTo(-s*.6,s*.45);g.closePath();g.fill();
  g.strokeStyle='#f2a2b6';g.lineWidth=s*.08;[.08,.25].forEach(f=>{g.beginPath();g.moveTo(-s*.6,s*f+s*.03);g.lineTo(s*.6,s*f-s*.1);g.stroke();});
  g.fillStyle='#fff';g.beginPath();g.ellipse(0,-s*.2,s*.62,s*.12,-.12,0,TAU);g.fill();g.fillStyle='#e8213a';g.beginPath();g.arc(s*.05,-s*.38-V.pulse*s*.12,s*.17,0,TAU);g.fill();
  g.fillStyle='#55b14a';g.beginPath();g.ellipse(s*.05,-s*.55-V.pulse*s*.12,s*.1,s*.04,0,0,TAU);g.fill();g.restore();}
function bear(x,y,s,rot){g.save();g.translate(x,y);g.rotate(rot);g.fillStyle='#a9744f';[[-.38,-.38],[.38,-.38]].forEach(([a,b])=>{g.beginPath();g.arc(s*a,s*b,s*.18,0,TAU);g.fill();});
  g.beginPath();g.arc(0,0,s*.45,0,TAU);g.fill();g.beginPath();g.ellipse(0,s*.62,s*.38,s*.32,0,0,TAU);g.fill();
  g.fillStyle='#e8c6a3';g.beginPath();g.ellipse(0,s*.12,s*.18,s*.13,0,0,TAU);g.fill();g.fillStyle='#2b1a12';
  const blink=(V.now%3.2)<.12;[-.16,.16].forEach(a=>{g.beginPath();blink?g.ellipse(s*a,-s*.06,s*.05,s*.012,0,0,TAU):g.arc(s*a,-s*.06,s*.045,0,TAU);g.fill();});
  g.beginPath();g.arc(0,s*.07,s*.05,0,TAU);g.fill();g.fillStyle=RED;[-1,1].forEach(d=>{g.beginPath();g.moveTo(0,s*.38);g.lineTo(d*s*.25,s*.28);g.lineTo(d*s*.25,s*.5);g.closePath();g.fill();});g.restore();}
function lipstick(x,y,s,rot){g.save();g.translate(x,y);g.rotate(rot);g.fillStyle='#3a2a25';g.fillRect(-s*.16,0,s*.32,s*.6);g.fillStyle='#d9b45a';g.fillRect(-s*.13,-s*.22,s*.26,s*.24);
  g.fillStyle='#b0122e';g.beginPath();g.moveTo(-s*.11,-s*.22);g.lineTo(s*.11,-s*.22);g.lineTo(s*.11,-s*.5);g.lineTo(-s*.11,-s*.36);g.closePath();g.fill();g.restore();}

/* ================= MOTION STATE ================= */
const V={pulse:0,flash:0,glitch:0,beats:0,pops:[],scene:-1,now:0,lastBeatAt:0};
const CAM={kick:0,kv:0,tilt:0,tv:0,sx:0,sxv:0};   // spring-driven camera hits
let parts=[];
let calm=store.get('calm',matchMedia('(prefers-reduced-motion: reduce)').matches);$('#calm').checked=calm;
const CONF=[RED,'#ffffff','#ffd43b','#ff8fb1','#8b5cf6','#51cf66','#3b82f6'];
function confetti(x,y,n,power=1,spread=TAU,dir=-Math.PI/2){if(calm)n=n/3|0;
  for(let i=0;i<n;i++){const a=dir+(Math.random()-.5)*spread,sp=rand(250,700)*power;
    parts.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,rot:rand(0,TAU),vr:rand(-9,9),flip:rand(0,TAU),vf:rand(4,12),s:rand(6,14)*M/700,
      c:CONF[Math.random()*CONF.length|0],k:['heart','rect','star','rect'][Math.random()*4|0],life:rand(1.6,2.6)});}
  if(parts.length>450)parts.splice(0,parts.length-450);}
function stepParts(dt){parts=parts.filter(p=>(p.life-=dt)>0&&p.y<H+60);
  for(const p of parts){p.vx*=Math.pow(.35,dt);p.vy=p.vy*Math.pow(.35,dt)+(p.k==='rect'?520:700)*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;p.flip+=p.vf*dt;}}
function drawParts(){for(const p of parts){g.save();g.globalAlpha=Math.min(1,p.life*1.5);g.translate(p.x,p.y);g.rotate(p.rot);g.scale(Math.cos(p.flip),1);g.fillStyle=p.c;
  if(p.k==='heart'){heartPath(0,0,p.s);g.fill();}else if(p.k==='star'){sparkle(0,0,p.s,0);g.fill();}else g.fillRect(-p.s*.6,-p.s*.3,p.s*1.2,p.s*.6);
  if(p.c==='#ffffff'){g.strokeStyle='#f3a';g.lineWidth=1;g.stroke();}g.restore();}}

function onBeat(){V.pulse=1;V.beats++;V.lastBeatAt=V.now;const S=TL[V.scene];
  if(!calm){CAM.kv+=2.4;CAM.tv+=(V.beats%2?1:-1)*.55;}
  if(!S)return;
  if(S.type==='chant'||S.type==='glitch'||S.type==='harle'){const p={txt:'CHU♡',x:rand(.15,.85),y:rand(.22,.78),s:rand(.12,.24),r:rand(-.25,.25),dir:Math.random()<.5?-1:1,born:V.now};
    V.pops.push(p);if(V.pops.length>12)V.pops.shift();confetti(p.x*W,p.y*H,12,.6);}
  if(S.type==='harle'&&!calm)CAM.sxv+=(V.beats%2?1:-1)*900;
  if(S.type==='glitch'||S.type==='gingham')V.glitch=1;
  if(S.type==='title'&&V.beats%4===0)confetti(W*rand(.3,.7),H*.15,16,.7,1.2,Math.PI/2);}

function drawPops(blur){for(const p of V.pops){const a=V.now-p.born,fade=clamp(2.6-a);if(fade<=0)continue;
  const sc=back(a/.28),spin=(1-easeOut(clamp(a/.4)))*1.6*p.dir,wb=wobble(a);
  g.save();g.globalAlpha=fade;g.translate(p.x*W,p.y*H);g.rotate(p.r+spin);g.scale(sc*(1+wb*.18),sc*(1-wb*.18));
  if(blur){for(let k=4;k>0;k--){g.globalAlpha=fade*.12;stripeText(p.txt,-k*M*.035*p.dir,0,p.s*M);}g.globalAlpha=fade;}
  stripeText(p.txt,0,0,p.s*M);g.restore();}}

/* ================= SCENES ================= */
// each scene returns nothing; camera is applied around it in frame()
const CAMS={
  intro:  lt=>({z:1.06+lt*.03,r:Math.sin(lt*1.3)*.03}),
  lyric:  lt=>({z:1.08,r:0}),
  chant:  lt=>({z:1.12+Math.sin(lt*2.2)*.03,r:Math.sin(lt*.9)*.035,x:Math.sin(lt*1.7)*12}),
  title:  lt=>({z:1.18-easeOut(clamp(lt/1.2))*.1+lt*.004,r:-.02+Math.sin(lt*.6)*.01}),
  glitch: lt=>({z:1.16+Math.sin(lt*5)*.01,r:-.05+Math.sin(lt*3)*.015}),
  shapes: lt=>({z:1.1+Math.sin(lt*.5)*.04,r:Math.sin(lt*.4)*.02,x:Math.sin(lt*.35)*40}),
  hearts: lt=>({z:1.1+lt*.012,r:Math.sin(lt*.25)*.06}),
  gingham:lt=>({z:1.12+lt*.02,r:.02}),
  frame:  lt=>({z:1.04+lt*.025,r:0,y:Math.sin(lt*.5)*10}),
  harle:  lt=>({z:1.14+Math.sin(lt*1.1)*.03,r:Math.sin(lt*1.3)*.035}),
  credits:lt=>({z:1.08+lt*.004,r:Math.sin(lt*.2)*.03})};

function sceneIntro(lt){const gr=g.createRadialGradient(W/2,H/2,0,W/2,H/2,Math.hypot(W,H)*.6);gr.addColorStop(0,'#ffd0e6');gr.addColorStop(.6,'#f5a8cf');gr.addColorStop(1,'#f9b08a');
  g.fillStyle=gr;g.fillRect(0,0,W,H);
  // concentric shock rings on every beat
  const ba=V.now-V.lastBeatAt;for(let k=0;k<2;k++){const r=M*(.2+(ba+k*.18)*1.6);g.strokeStyle=`rgba(255,255,255,${clamp(.6-(ba+k*.18))})`;g.lineWidth=6;g.beginPath();g.arc(W/2,H/2,r,0,TAU);g.stroke();}
  g.save();g.translate(W/2,H/2);g.rotate(lt*.5);g.strokeStyle='rgba(255,255,255,.6)';g.lineCap='round';
  for(let i=0;i<36;i++){const a=i/36*TAU,r0=M*(.42+V.pulse*.04+(i%2)*.03),len=M*(.05+(i%3)*.03)*(1+V.pulse*.6);g.lineWidth=i%2?3:5;g.beginPath();g.moveTo(Math.cos(a)*r0,Math.sin(a)*r0);g.lineTo(Math.cos(a)*(r0+len),Math.sin(a)*(r0+len));g.stroke();}g.restore();
  const grow=back(clamp(lt/1.4)),r=M*(.1+grow*.3)*(1+V.pulse*.08+wobble(ba)*.05);
  star5(W/2,H/2,r,(1-easeOut(clamp(lt/1.6)))*-6+lt*.4);g.fillStyle='#a6e36f';g.fill();g.strokeStyle='#fff';g.lineWidth=8;g.lineJoin='round';g.stroke();
  for(let i=0;i<8;i++){const a=i/8*TAU+lt*.8,rr=M*(.52+Math.sin(lt*2+i)*.04);outlineHeart(W/2+Math.cos(a)*rr*1.3,H/2+Math.sin(a)*rr*.75,M*.045*(1+V.pulse*.3),a,'#fff',3);}
  if(lt>2){const txt='Chu♡Chu♡Chu',size=M*.12;g.font=fontFor(txt,size);const chars=[...txt],ws=chars.map(c=>g.measureText(c).width),tw=ws.reduce((a,b)=>a+b,0);let x=W/2-tw/2;
    chars.forEach((c,i)=>{const a=clamp((lt-2-i*.05)/.45);if(a<=0){x+=ws[i];return;}const y=H/2-(1-bounceOut(a))*H*.6,wb=wobble(Math.max(0,lt-2.3-i*.05));
      g.save();g.translate(x+ws[i]/2,y+Math.sin(lt*6+i)*size*.04*V.pulse);g.rotate((1-a)*(i%2?.8:-.8));g.scale(1+wb*.12,1-wb*.12);stripeText(c,0,0,size);g.restore();x+=ws[i];});}}

function sceneLyric(lt,S,dur){
  const chars=[...S.text],size=H*.42;g.font=fontFor(S.text,size);
  const ws=chars.map(c=>g.measureText(c).width*.98),tw=ws.reduce((a,b)=>a+b,0),p=clamp(lt/(dur-.4)),cx=lerp(-W*.15,tw+W*.05,easeOut(p)*.85+p*.15);
  // parallax: background scrolls slower than the lettering
  const par=cx*.012;
  if(S.bg==='zigzag')zigzag(lt+par);else if(S.bg==='harle')harle(lt+par);else polka('#ffb8cc','#fff',38,6,lt+par);
  const wrap=v=>((v%(W*1.6))+W*1.6)%(W*1.6)-W*.3;
  ginghamCircle(wrap(W*.18-cx*.35),H*.3,M*.22,lt);ginghamCircle(wrap(W*.95-cx*.35),H*.72+Math.cos(lt*.4)*30,M*.28,lt,.6);
  for(let i=0;i<6;i++)outlineHeart(wrap(W*(i*.29)-cx*(.5+i*.08)),H*(.15+(i%3)*.32)+Math.sin(lt*1.4+i)*20,M*(.05+(i%2)*.04)*(1+V.pulse*.25),Math.sin(lt+i)*.3);
  g.save();g.translate(W/2,H*.53);g.rotate(-.07+Math.sin(lt*.7)*.025);g.transform(1,0,-.16+Math.sin(lt*.5)*.04,1,0,0);g.translate(-cx,0);
  let x=0;chars.forEach((c,i)=>{const mid=x+ws[i]/2,a=clamp((cx+W*.42-mid)/(W*.22));
    if(a>0){const land=Math.max(0,(cx+W*.42-mid)/(W*.22)-1)*.25,wb=wobble(land),bob=(V.beats%chars.length===i?V.pulse:0);
      g.save();g.translate(mid,(i%2?1:-1)*size*.04-(1-bounceOut(a))*size*1.2-bob*size*.06);g.rotate((1-easeOut(a))*(i%2?.9:-.9));
      g.scale(back(a)*(1+wb*.12+bob*.05),back(a)*(1-wb*.12-bob*.04));stripeText(c,0,0,size);g.restore();}x+=ws[i];});
  g.restore();
  // sparkles trailing the newest letter
  for(let i=0;i<5;i++){const t=(lt*1.5+i*.2)%1;g.fillStyle=`rgba(255,255,255,${1-t})`;sparkle(W*(.72+i*.04)+t*40,H*(.3+i*.09)-t*60,M*.025*(1-t),t*4);g.fill();}}

function sceneChant(lt){polka('#ffb8cc','#fff',38,6,lt*2.5);speedLines('#ffffff',.35);
  ginghamCircle(W*.75+Math.sin(lt)*30,H*.3,M*.3*(1+V.pulse*.06),lt);ginghamCircle(W*.2,H*.78+Math.cos(lt)*30,M*.22*(1+V.pulse*.06),lt,.6);
  for(let i=0;i<4;i++)outlineHeart(W*(.1+i*.27),H*(.2+(i%2)*.55),M*.07*(1+V.pulse*.3),Math.sin(lt*2+i)*.3+V.pulse*.3*(i%2?1:-1),RED,4,'rgba(255,255,255,.5)');
  if(playing&&(!V.pops.length||V.now-V.pops[V.pops.length-1].born>.7))onBeat();drawPops(false);}

function sceneTitle(lt){heartsBg(lt);speedLines('rgba(255,180,205,1)',.25,30);
  for(let i=0;i<9;i++)outlineHeart(W*((i*.137+.05)%1),H*((i*.29+.1)%1)+Math.sin(lt*1.5+i)*12,M*(.06+(i%3)*.03)*(1+V.pulse*.2),Math.sin(lt+i)*.4,RED,2.5,'rgba(255,255,255,.5)');
  [[-.12,-.24],[0,0],[.12,.24]].forEach(([dx,dy],i)=>{const t0=i*.28,a=clamp((lt-t0)/.55);if(a<=0)return;
    const drop=(1-bounceOut(a))*H*.9,land=Math.max(0,lt-t0-.4),wb=wobble(land),hit=V.beats%3===i?V.pulse:0;
    g.save();g.translate(W/2+dx*Math.min(W,H*1.6),H/2+dy*H-drop);g.rotate(Math.sin(lt*1.2+i)*.03);
    g.scale((1+wb*.2+hit*.14),(1-wb*.2-hit*.1));stripeText('CHU',0,0,H*.21);g.restore();
    if(Math.abs(lt-t0-.36)<.02)confetti(W/2+dx*Math.min(W,H*1.6),H/2+dy*H+H*.08,10,.5);});
  const ent=k=>back(clamp((lt-.7-k*.15)/.5)),hop=k=>(V.beats%4===k?V.pulse:0)*M*.05;
  [[lipstick,.12,.28,.28,-.5],[cake,.86,.26,.22,.05],[lollipop,.13,.7,.25,-.15],[bear,.86,.66,.22,.1]].forEach(([fn,x,y,s,r],k)=>{const e=ent(k);if(e<=0)return;
    const side=x<.5?-1:1;fn(W*x+side*(1-e)*W*.4,H*y+Math.sin(lt*3+k)*8-hop(k),M*s*(1+(V.beats%4===k?V.pulse*.1:0)),r+Math.sin(lt*2.4+k)*.12+(1-e)*side*1.5);});}

function sceneGlitch(lt){polka('#fde7f0','#f9c7da',40,7,lt*3);
  g.lineWidth=M*.05;[['rgba(130,210,140,.55)',.2,.3,.25],['rgba(170,140,250,.5)',.7,.45,.3]].forEach(([c,x,y,r],i)=>{g.strokeStyle=c;g.beginPath();g.arc(W*x+Math.sin(lt+i)*40,H*y,M*r*(1+V.pulse*.12),0,TAU);g.stroke();});
  g.save();g.translate(W/2,H/2);g.rotate(-.42);const size=M*.16*(1+V.pulse*.06);
  for(let r=-2;r<=2;r++){const off=((lt*(r%2?260:-260))%(size*3.2));for(let k=-4;k<=4;k++){const x=k*size*3.2+off,y=r*size*1.25;
    if(!calm){g.globalAlpha=.6;g.font=fontFor('CHU♡',size);g.textAlign='center';g.textBaseline='middle';g.fillStyle='#00d5ff';g.fillText('CHU♡',x-6-V.glitch*14,y);g.fillStyle='#ff2fa0';g.fillText('CHU♡',x+6+V.glitch*14,y);g.globalAlpha=1;}
    stripeText('CHU♡',x,y,size);}}g.restore();drawPops(false);
  if(!calm){g.fillStyle='rgba(255,255,255,.08)';for(let y=(lt*60)%6;y<H;y+=6)g.fillRect(0,y,W,2);}}

function sceneShapes(lt,S){polka('#ffffff','#bfe0ff',34,7,lt);
  const sh=[['tri','#9be36a',.62,.3],['dia','#ffe066',.82,.62],['tri','#ffb3d0',.3,.75],['dia','#9be36a',.45,.18],['cir','#ffb3d0',.9,.2],['dia','#bfa6ff',.15,.3]];
  sh.forEach(([k,c,x,y],i)=>{const e=back(clamp((lt-i*.12)/.5));if(e<=0)return;const hit=V.beats%sh.length===i?V.pulse:0;
    g.save();g.translate(W*x+Math.sin(lt*.9+i)*30,H*y+Math.cos(lt*1.1+i)*20);g.rotate(lt*(i%2?.6:-.5)+hit*.6);const r=M*.13*e*(1+hit*.3);g.strokeStyle=c;g.lineWidth=M*.022;g.lineJoin='round';g.beginPath();
    if(k==='tri')for(let j=0;j<3;j++)g.lineTo(Math.cos(j/3*TAU-Math.PI/2)*r,Math.sin(j/3*TAU-Math.PI/2)*r);else if(k==='dia'){g.moveTo(0,-r);g.lineTo(r*.75,0);g.lineTo(0,r);g.lineTo(-r*.75,0);}else g.arc(0,0,r,0,TAU);
    g.closePath();g.stroke();g.restore();});
  g.strokeStyle='rgba(232,33,58,.75)';g.lineWidth=M*.012;g.lineCap='round';for(let i=0;i<3;i++){const a=easeOut(clamp((lt-i*.25)/.35));g.beginPath();g.moveTo(W*.08,H*(.25+i*.07));g.lineTo(W*(.08+a*.4),H*(.18+i*.07));g.stroke();}
  const chars=[...S.text],size=M*.24;chars.forEach((c,i)=>{const t0=.5+i*1.2,a=clamp((lt-t0)/.5);if(a<=0)return;const wb=wobble(Math.max(0,lt-t0-.35)),hit=V.beats%chars.length===i?V.pulse:0;
    g.save();g.translate(W*.12+i*size*1.05,H*.62-(1-bounceOut(a))*H*.7-hit*size*.08);g.rotate(-.1+(1-a)*1.2);g.scale(1+wb*.18+hit*.06,1-wb*.18-hit*.05);stripeText(c,0,0,size);g.restore();
    if(Math.abs(lt-t0-.36)<.02)confetti(W*.12+i*size*1.05,H*.7,14,.6);});}

const ROWS=[{c:'#3b5bdb',y:-.25},{c:'#e8354e',y:-.05},{c:'#ffd43b',y:.15},{c:'#8b5cf6',y:.35},{c:'#51cf66',y:.55}];
function sceneHearts(lt){grid3d(lt);heartRows(lt,ROWS);
  // a big heart flies past the camera every few seconds
  const cyc=lt%3.2,k=Math.floor(lt/3.2);if(cyc<1.1){const p=cyc/1.1,s=M*(.05+Math.pow(p,3)*1.6);g.save();g.globalAlpha=clamp((1-p)*2.5);
    heart3d(W*(.5+Math.sin(k*2.3)*.2)+(p*p)*W*.3*(k%2?1:-1),H*(.5+Math.cos(k*1.7)*.15),s,ROWS[k%5].c,Math.sin(k)*.4+p*.8);g.restore();}}

function sceneGingham(lt,S){plaid(0,0,W,H,M*.06,lt*2);
  g.fillStyle='rgba(255,255,255,.75)';const by=((lt*.35)%1.4-.2)*H;g.fillRect(0,by,W,H*.08);g.fillRect(0,by+H*.12,W,H*.02);
  const e=back(clamp(lt/.6));g.save();g.translate(W*.14,H*.24);g.scale(e,e);g.rotate((1-e)*2);g.fillStyle='rgba(255,255,255,.85)';g.beginPath();g.arc(0,0,M*.13*(1+V.pulse*.1),0,TAU);g.fill();
  stripeText(S.text,0,0,M*.13*(1+V.pulse*.12));g.restore();
  for(let i=0;i<5;i++){const t=(lt*.4+i*.2)%1;outlineHeart(W*(.3+i*.15),H*(1.05-t*1.2),M*.05,t*3,'#fff',4);}}

function sceneFrame(lt){const gr=g.createRadialGradient(W/2,H*.3,0,W/2,H/2,Math.hypot(W,H)*.6);gr.addColorStop(0,'#55525b');gr.addColorStop(1,'#141317');g.fillStyle=gr;g.fillRect(0,0,W,H);
  // light shafts + floating dust
  g.save();g.globalAlpha=.07+Math.sin(lt*1.3)*.02;g.fillStyle='#fff';for(let i=0;i<4;i++){const x=W*(.2+i*.2)+Math.sin(lt*.4+i)*40;g.beginPath();g.moveTo(x-30,0);g.lineTo(x+30,0);g.lineTo(x+160,H);g.lineTo(x+40,H);g.fill();}g.restore();
  seedN=7;for(let i=0;i<40;i++){const x=(srand()*W+lt*(10+srand()*20))%W,y=(srand()*H-lt*(8+srand()*14)%H+H)%H;g.fillStyle=`rgba(255,255,255,${.2+srand()*.4})`;g.fillRect(x,y,2,2);}
  // frame swings in on a spring like a hanging picture
  const swing=Math.exp(-lt*.9)*Math.sin(lt*4.5)*.35,drop=(1-bounceOut(clamp(lt/.9)))*H;
  const fh=H*.62*(1+lt*.012),fw=fh*.72;g.save();g.translate(W/2,H/2-drop);g.rotate(-.14+swing+Math.sin(lt*.6)*.03);g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=30;g.shadowOffsetY=14;
  const fr=g.createLinearGradient(-fw/2,-fh/2,fw/2,fh/2);fr.addColorStop(0,'#eee');fr.addColorStop(.5,'#8d8d96');fr.addColorStop(1,'#d8d8de');g.fillStyle=fr;g.fillRect(-fw/2-14,-fh/2-14,fw+28,fh+28);g.shadowColor='transparent';
  g.save();g.beginPath();g.rect(-fw/2,-fh/2,fw,fh);g.clip();g.translate(-fw/2,-fh/2);const sW=W,sH=H;W=fw;H=fh;harle(lt);heart3d(fw/2,fh*.45,fh*.2*(1+V.pulse*.14),RED,Math.sin(lt)*.1);stripeText('CHU♡',fw/2,fh*.82,fh*.12);W=sW;H=sH;g.restore();
  // glass glint sweeping across
  g.save();g.beginPath();g.rect(-fw/2,-fh/2,fw,fh);g.clip();const gx=((lt*.6)%1.6-.3)*fw*2-fw;g.fillStyle='rgba(255,255,255,.25)';g.beginPath();g.moveTo(gx,-fh/2);g.lineTo(gx+fw*.25,-fh/2);g.lineTo(gx-fw*.2,fh/2);g.lineTo(gx-fw*.45,fh/2);g.fill();g.restore();
  g.restore();}

function sceneHarle(lt){harle(lt*2);speedLines('#ffd0de',.5);
  for(let i=0;i<3;i++)outlineHeart(W*(.2+i*.3),H*(.2+(i%2)*.6),M*.09*(1+V.pulse*.3),lt*(i%2?1:-1)*.8,RED,4,'rgba(255,255,255,.6)');
  const ba=V.now-V.lastBeatAt,sl=easeOut(clamp(ba/.22)),dir=V.beats%2?1:-1,wb=wobble(ba);
  g.save();g.translate(W/2+(1-sl)*M*.25*dir,H*.42);const s=M*.26;
  for(let k=6;k>0;k--){g.globalAlpha=.1*(1-sl*.6);stripeText('CHU♡',k*s*.14*dir*(1-sl*.7),0,s);}g.globalAlpha=1;
  g.scale(1+wb*.16+V.pulse*.05,1-wb*.16);stripeText('CHU♡',0,0,s);g.restore();
  g.save();g.globalAlpha=.45;g.filter=calm?'none':'blur(3px)';stripeText('CHU♡',W/2-(1-sl)*M*.15*dir,H*.72,M*.15);g.restore();drawPops(true);}

function sceneCredits(lt){grid3d(lt);heartRows(lt,[{c:'#8b5cf6',y:-.2},{c:'#e8354e',y:.05},{c:'#ffd43b',y:.3},{c:'#51cf66',y:.55}]);
  const i=Math.floor(lt/8);if(i>=CREDITS.length)return;const l=lt-i*8,a=clamp(l/.6)*clamp((8-l)/.6),[k,v]=CREDITS[i];
  g.save();g.globalAlpha=a;g.fillStyle='rgba(255,255,255,.7)';const bh=H*.28*easeOut(clamp(l/.5));g.fillRect(0,H/2-bh/2,W,bh);g.fillStyle='#222';g.textAlign='center';g.textBaseline='middle';
  g.font=`400 ${M*.05}px "M PLUS Rounded 1c"`;g.fillText(k,W/2,H*.43);
  const fs=Math.min(M*.1,W*.9/Math.max(6,v.length)*1.4);g.font=`400 ${fs}px "M PLUS Rounded 1c"`;const chars=[...v],ws=chars.map(c=>g.measureText(c).width),tw=ws.reduce((p,q)=>p+q,0);let x=W/2-tw/2;
  g.textAlign='left';chars.forEach((c,j)=>{const e=easeOut(clamp((l-.2-j*.04)/.4));g.globalAlpha=a*e;g.fillText(c,x,H*.55+(1-e)*30);x+=ws[j];});g.restore();}

/* ================= TRANSITIONS ================= */
const snapC=document.createElement('canvas'),sg=snapC.getContext('2d');
let TR={t0:-9,kind:0};
function startTransition(kind){snapC.width=cv.width;snapC.height=cv.height;sg.drawImage(cv,0,0);TR={t0:V.now,kind};}
function drawTransition(){const p=(V.now-TR.t0)/.6;if(p<0||p>=1)return;const e=easeInOut(p),D=Math.hypot(W,H);
  if(TR.kind===0){ // heart iris opening onto the new scene
    const s=e*D*.62;g.save();g.beginPath();g.rect(0,0,W,H);heartPath(W/2,H/2+s*.05,s,true);g.clip('evenodd');g.drawImage(snapC,0,0,W,H);g.restore();
    if(s>1){heartPath(W/2,H/2+s*.05,s);g.strokeStyle='#fff';g.lineWidth=18;g.stroke();g.strokeStyle=RED;g.lineWidth=7;g.stroke();}}
  else if(TR.kind===1){ // candy-stripe curtain sweeping across
    const band=D*.35,front=lerp(-D/2-band,D/2+band,e);g.save();g.translate(W/2,H/2);g.rotate(-.35);g.beginPath();g.rect(front,-D,D*2,D*2);g.clip();g.setTransform(DPR,0,0,DPR,0,0);g.drawImage(snapC,0,0,W,H);g.restore();
    g.save();g.translate(W/2,H/2);g.rotate(-.35);PAT.setTransform(new DOMMatrix().scaleSelf(2.4).translateSelf(V.now*40,0));g.fillStyle=PAT;g.fillRect(front-band,-D,band,D*2);
    g.fillStyle='#fff';g.fillRect(front-band-10,-D,10,D*2);g.fillRect(front,-D,10,D*2);g.restore();}
  else { // zoom-through: old shot rushes past the camera
    g.save();g.globalAlpha=1-e;g.translate(W/2,H/2);g.scale(1+e*2.2,1+e*2.2);g.rotate(e*.4);g.drawImage(snapC,-W/2,-H/2,W,H);g.restore();
    g.save();g.globalAlpha=(1-e)*.8;speedLines('#ffffff',1,60);g.restore();}}

/* ================= MAIN LOOP ================= */
let last=performance.now();
function frame(now){
  requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000);last=now;V.now=now/1000;
  const st=Math.max(0,vt());
  if(playing){const b=Math.floor((st-offset)*bpm/60);if(b!==lastB){if(b>lastB&&b-lastB<3)onBeat();lastB=b;}}
  let si=0;for(let i=0;i<TL.length;i++)if(st>=TL[i].t)si=i;
  if(si!==V.scene){const first=V.scene<0;V.scene=si;V.pops=[];
    if(started&&!first){startTransition(si%3);if(!calm){V.flash=.35;CAM.kv+=5;}confetti(W/2,H*.55,70,1.3);}
    $('#sec').textContent='♡ '+TL[si].name;}
  const S=TL[si],lt=st-S.t,dur=(TL[si+1]?TL[si+1].t:songDur())-S.t;
  V.pulse*=Math.pow(.006,dt);V.flash*=Math.pow(.004,dt);V.glitch*=Math.pow(.003,dt);
  // camera springs
  CAM.kv+=(-CAM.kick*160-CAM.kv*13)*dt;CAM.kick+=CAM.kv*dt;
  CAM.tv+=(-CAM.tilt*140-CAM.tv*11)*dt;CAM.tilt+=CAM.tv*dt;
  CAM.sxv+=(-CAM.sx*120-CAM.sxv*12)*dt;CAM.sx+=CAM.sxv*dt;
  stepParts(dt);

  const c=(CAMS[S.type]||CAMS.lyric)(lt);
  g.fillStyle='#ffb8cc';g.fillRect(0,0,W,H);
  g.save();
  g.translate(W/2+(c.x||0)+CAM.sx,H/2+(c.y||0));g.rotate((c.r||0)+CAM.tilt*.035);const z=c.z*(1+CAM.kick*.05);g.scale(z,z);g.translate(-W/2,-H/2);
  switch(S.type){
    case 'intro':sceneIntro(lt);break;case 'lyric':sceneLyric(lt,S,dur);break;case 'chant':sceneChant(lt);break;
    case 'title':sceneTitle(lt);break;case 'glitch':sceneGlitch(lt);break;case 'shapes':sceneShapes(lt,S);break;
    case 'hearts':sceneHearts(lt);break;case 'gingham':sceneGingham(lt,S);break;case 'frame':sceneFrame(lt);break;
    case 'harle':sceneHarle(lt);break;case 'credits':sceneCredits(lt);break;}
  g.restore();
  drawParts();
  // horizontal slice glitch
  if(!calm&&V.glitch>.15&&(S.type==='glitch'||S.type==='gingham'||S.type==='harle')){const n=(V.glitch*8)|0;
    for(let i=0;i<n;i++){const y=rand(0,H),h=rand(4,H*.06),dx=rand(-1,1)*V.glitch*60;g.drawImage(cv,0,y*DPR,cv.width,h*DPR,dx,y,W,h);}}
  drawTransition();
  if(V.flash>.01){g.fillStyle=`rgba(255,255,255,${V.flash})`;g.fillRect(0,0,W,H);}

  if(started){$('#tc').textContent=[Math.floor(st/60),Math.floor(st)%60,Math.floor(st*30)%30].map(n=>String(n).padStart(2,'0')).join(':');
    $('#pg').style.width=Math.min(100,st/songDur()*100)+'%';}
}
document.fonts.ready.then(()=>requestAnimationFrame(frame));

$('#go').onclick=begin;$('#pp').onclick=toggle;
addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();toggle();}else if(e.code==='KeyT')tap();else if(e.code==='BracketLeft')nudge(-.1);else if(e.code==='BracketRight')nudge(.1);});
$('#vol').oninput=e=>{vol=+e.target.value;if(ytReady)player.setVolume(vol*100);};
$('#calm').onchange=e=>{calm=e.target.checked;store.set('calm',calm);};
$('#fs').onclick=()=>{const d=document;if(d.fullscreenElement)d.exitFullscreen();else d.documentElement.requestFullscreen?.();};
