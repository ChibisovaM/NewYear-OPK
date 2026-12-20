
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const rnd=(a,b)=>a+Math.random()*(b-a);

// ================= Спрайты =================
function spriteURL(rows,pal){
  const c=document.createElement('canvas');c.width=rows[0].length;c.height=rows.length;const x=c.getContext('2d');
  rows.forEach((r,y)=>{for(let i=0;i<r.length;i++){const k=r[i];if(pal[k]){x.fillStyle=pal[k];x.fillRect(i,y,1,1);}}});
  return c.toDataURL();
}
const MAN_ROWS=['....KKK....','...KKKKK...','...WWWWW...','...WCWCW...','...WWOWW...','...GGWGG...','.GGRRWRRGG.','GGRRWCWRRGG','GGRRWWWRRGG','.DDDWWWDDD.','..WWWWWWW..','.WWWWWWWWW.','..WWWWWWW..'];
const MAN=spriteURL(MAN_ROWS,{K:'#0d1330',W:'#f4f7ff',C:'#0d1330',O:'#ff8a1f',G:'#a9aab5',R:'#e03a30',D:'#9b2420'});
function mkSprite(url,rows,scale,cls,parent){
  const im=new Image();im.src=url;im.className='sprite '+cls;im.draggable=false;
  im.style.width=rows[0].length*scale+'px';im.style.height=rows.length*scale+'px';
  (parent||document.body).appendChild(im);return im;
}

// ================= Звук =================
let A=null,musicGain=null,sfxGain=null,bus=null,sndOn=localStorage.getItem('snd')!=='0',nextAt=0,noiseBuf=null;
let songIdx=+localStorage.getItem('song')||0,audioTimer=null,songT0=0,autoSong=localStorage.getItem('auto')!=='0',songSel=null;
function updSndBtn(){const b=$('btnSnd');if(b)b.textContent=sndOn?'ЗВУК: ВКЛ':'ЗВУК: ВЫКЛ';}
function newBus(){
  if(!A)return;
  if(bus){const old=bus;try{old.gain.setTargetAtTime(0,A.currentTime,0.03);}catch(_){}setTimeout(()=>{try{old.disconnect();}catch(_){}},600);}
  bus=A.createGain();bus.connect(musicGain);
}
function resumeA(){if(A&&A.state!=='running'){const p=A.resume();if(p&&p.catch)p.catch(()=>{});}}
function ensureAudio(){
  if(A&&A.state==='closed'){A=null;clearInterval(audioTimer);}
  if(!A){
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    A=new AC();musicGain=A.createGain();sfxGain=A.createGain();
    musicGain.connect(A.destination);sfxGain.connect(A.destination);
    musicGain.gain.value=sndOn?0.07:0;sfxGain.gain.value=sndOn?0.5:0;
    noiseBuf=A.createBuffer(1,A.sampleRate*0.5,A.sampleRate);
    const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    newBus();songT0=A.currentTime;
    A.onstatechange=()=>{if(A&&A.state!=='running')setTimeout(resumeA,300);};
    nextAt=A.currentTime+0.15;audioTimer=setInterval(()=>{resumeA();musicTick();},1000);musicTick();
  }
  resumeA();
}
window.audioKick=ensureAudio;
function applyGain(){if(!A)return;musicGain.gain.value=sndOn?0.07:0;sfxGain.gain.value=sndOn?0.5:0;}
const SEMI={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
function nf(n){const m=/^([A-G])(#?)(\d)$/.exec(n);if(!m)return 0;return 440*Math.pow(2,(SEMI[m[1]]+(m[2]?1:0)+(+m[3]+1)*12-69)/12);}
const JB={a:'E5:1 E5:1 E5:2',b:'E5:1 G5:1 C5:1.5 D5:.5',c:'E5:4',f1:'F5:1 F5:1 F5:1.5 F5:.5',f2:'F5:1 E5:1 E5:1 E5:.5 E5:.5'};
const SONGS=[
 {name:'Jingle Bells',beat:0.38,bb:[0,2],bl:1.6,
  bars:[JB.a,JB.a,JB.b,JB.c,JB.f1,JB.f2,'E5:1 D5:1 D5:1 E5:1','D5:2 G5:2',JB.a,JB.a,JB.b,JB.c,JB.f1,JB.f2,'G5:1 G5:1 F5:1 D5:1','C5:4'],
  bass:['C3','C3','C3','C3','F3','C3','C3','G3','C3','C3','C3','C3','F3','C3','G3','C3']},
 {name:'We Wish You a Merry Christmas',beat:0.42,bb:[0],bl:2.2,
  bars:['G4:1','C5:1 C5:.5 D5:.5 C5:.5 B4:.5','A4:1 A4:1 A4:1','D5:1 D5:.5 E5:.5 D5:.5 C5:.5','B4:1 G4:1 G4:1','E5:1 E5:.5 F5:.5 E5:.5 D5:.5','C5:1 A4:1 G4:.5 G4:.5','A4:1 D5:1 B4:1','C5:3'],
  bass:['','C3','F3','G3','G3','C3','C3','G3','C3']},
 {name:'Ода радости',beat:0.36,bb:[0,2],bl:1.6,
  bars:['E5:1 E5:1 F5:1 G5:1','G5:1 F5:1 E5:1 D5:1','C5:1 C5:1 D5:1 E5:1','E5:1.5 D5:.5 D5:2','E5:1 E5:1 F5:1 G5:1','G5:1 F5:1 E5:1 D5:1','C5:1 C5:1 D5:1 E5:1','D5:1.5 C5:.5 C5:2'],
  bass:['C3','G3','C3','G3','C3','G3','C3','C3']},
 {name:'Коробейники (тетрис-стайл)',beat:0.3,bb:[0,1,2,3],bl:0.8,
  bars:['E5:1 B4:.5 C5:.5 D5:1 C5:.5 B4:.5','A4:1 A4:.5 C5:.5 E5:1 D5:.5 C5:.5','B4:1.5 C5:.5 D5:1 E5:1','C5:1 A4:1 A4:2','D5:1.5 F5:.5 A5:1 G5:.5 F5:.5','E5:1.5 C5:.5 E5:1 D5:.5 C5:.5','B4:1 B4:.5 C5:.5 D5:1 E5:1','C5:1 A4:1 A4:2'],
  bass:['A2','A2','E3','A2','D3','C3','E3','A2']},
 {name:'Тихая ночь (спокойная)',beat:0.6,bb:[0],bl:2.6,
  bars:['G4:1.5 A4:.5 G4:1','E4:3','G4:1.5 A4:.5 G4:1','E4:3','D5:2 D5:1','B4:3','C5:2 C5:1','G4:3','A4:2 A4:1','C5:1.5 B4:.5 A4:1','G4:1.5 A4:.5 G4:1','E4:3','A4:2 A4:1','C5:1.5 B4:.5 A4:1','G4:1.5 A4:.5 G4:1','E4:3','D5:2 D5:1','F5:1.5 D5:.5 B4:1','C5:3','E5:3','C5:1 G4:1 E4:1','G4:1.5 F4:.5 D4:1','C4:3'],
  bass:['C3','C3','C3','C3','G3','G3','C3','C3','F3','F3','C3','C3','F3','F3','C3','C3','G3','G3','C3','C3','C3','G3','C3']}
];
if(songIdx<0||songIdx>=SONGS.length)songIdx=0;
const parseBar=s=>s.split(' ').map(t=>{const p=t.split(':');return [p[0],+p[1]];});
function tone(dest,t,f,d,type,v,f2){
  const o=A.createOscillator(),g=A.createGain();o.type=type;o.frequency.setValueAtTime(f,t);
  if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);
  g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(v,t+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t+d);
  o.connect(g);g.connect(dest);o.start(t);o.stop(t+d+0.03);
}
function scheduleLoop(t0){
  const S=SONGS[songIdx],B=S.beat;let t=t0;
  S.bars.forEach((bar,bi)=>{
    const bs=t;
    parseBar(bar).forEach(([n,b])=>{tone(bus,t,nf(n),b*B*0.92,'square',0.5);t+=b*B;});
    const root=S.bass[bi];
    if(root)S.bb.forEach(o=>tone(bus,bs+o*B,nf(root),B*S.bl,'triangle',0.9));
  });
  return t+B;
}
function musicTick(){if(!A||A.state!=='running')return;if(A.currentTime>nextAt-3){
    if(autoSong&&A.currentTime-songT0>=120){songIdx=(songIdx+1)%SONGS.length;songT0=A.currentTime;localStorage.setItem('song',String(songIdx));if(songSel)songSel.value=songIdx;}
    const s=Math.max(nextAt,A.currentTime+0.1);nextAt=scheduleLoop(s);}}
window.setSong=i=>{songIdx=i;if(A)songT0=A.currentTime;localStorage.setItem('song',String(i));ensureAudio();if(A){newBus();nextAt=A.currentTime+0.15;musicTick();}};
{
  const sel=$('song');
  if(sel){SONGS.forEach((s,i)=>{const o=document.createElement('option');o.value=i;o.textContent=s.name;sel.appendChild(o);});
    sel.value=songIdx;songSel=sel;sel.addEventListener('change',()=>window.setSong(+sel.value));}
  const au=$('autoSong');
  if(au){au.value=autoSong?'1':'0';au.addEventListener('change',()=>{autoSong=au.value==='1';localStorage.setItem('auto',autoSong?'1':'0');if(A)songT0=A.currentTime;});}
}
function noise(t,d,v){const s=A.createBufferSource(),g=A.createGain();s.buffer=noiseBuf;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(0.0001,t+d);s.connect(g);g.connect(sfxGain);s.start(t);s.stop(t+d+0.02);}
window.sfx=function(name){
  if(!A||!sndOn)return;const t=A.currentTime+0.01;
  const seq=(fs,d,type,v,step)=>fs.forEach((f,i)=>tone(sfxGain,t+i*step,f,d,type,v));
  switch(name){
    case 'tick':tone(sfxGain,t,880,0.07,'square',0.4);break;
    case 'shutter':tone(sfxGain,t,1500,0.04,'square',0.5);tone(sfxGain,t+0.05,700,0.06,'square',0.5);noise(t,0.08,0.4);break;
    case 'done':seq([523,659,784,1047],0.12,'square',0.4,0.09);break;
    case 'fanfare':seq([392,523,659,784,1047],0.14,'square',0.4,0.1);break;
    case 'whoosh':tone(sfxGain,t,200,0.5,'triangle',0.5,900);break;
    case 'boom':noise(t,0.4,0.6);tone(sfxGain,t,220,0.3,'sawtooth',0.4,40);break;
    case 'jingle':seq([1568,1760,1568,1976,1568,1760],0.12,'triangle',0.5,0.09);break;
    case 'sparkle':seq([1319,1568,2093,1568,2637],0.1,'triangle',0.5,0.08);break;
  }
};
['pointerdown','touchend','click','keydown'].forEach(ev=>document.addEventListener(ev,ensureAudio,true));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)ensureAudio();});
addEventListener('pageshow',ensureAudio);
updSndBtn();
$('btnSnd').addEventListener('click',e=>{e.stopPropagation();sndOn=!sndOn;localStorage.setItem('snd',sndOn?'1':'0');ensureAudio();applyGain();updSndBtn();if(sndOn)sfx('sparkle');});

// ================= Логотип ОПК в заголовке =================
{const lg=$('h1logo');if(lg&&typeof LOGOBMP!=='undefined')lg.src=spriteURL(LOGOBMP,{'#':'#ffe074'});}

// ================= Снег + снеговик =================
const snowEl=$('snow'),flakes=[];
for(let i=0;i<46;i++){
  const el=document.createElement('i'),sz=[4,4,8][i%3];
  el.style.width=el.style.height=sz+'px';el.style.opacity=(0.55+Math.random()*0.45).toFixed(2);
  snowEl.appendChild(el);
  flakes.push({el,sz,x:rnd(0,innerWidth),y:rnd(0,innerHeight),vy:rnd(35,90),ph:rnd(0,6),amp:rnd(8,22)});
}
const fl=$('fixlayer');
const man=mkSprite(MAN,MAN_ROWS,4,'snowman',fl);
const bub=document.createElement('div');bub.className='bubble';bub.style.display='none';fl.appendChild(bub);
let pause=0,bubT=0;
const PHRASES=['А снеговики выгорают?','Ура, на каникулах нет БДНС!','Новый год — новое мероприятие','Согласование как снег: копится долго, тает мгновенно','Мороз −15, а чат всё горит','Мне нужен ещё один волонтёр. Я без рук','Партнёр ответил! …Это был снегирь','Каникулы — это когда в чате тишина','Дедлайн приближается быстрее, чем Новый год','Кто опять забыл бейджи?','Техники, где мой микрофон?','Утверждено без «а можно поярче»','Я не таю, я перераспределяю энергию','Ячейка сама не увезётся. Я проверял'];
function snowBurst(x,y){
  for(let i=0;i<14;i++){
    const p=document.createElement('div'),s=Math.random()<0.5?4:8;
    p.className='burst';p.style.width=p.style.height=s+'px';p.style.left=x+'px';p.style.top=y+'px';
    document.body.appendChild(p);
    const a=Math.random()*Math.PI*2,r=rnd(30,90);
    p.animate([{transform:'translate(0,0)',opacity:1},{transform:'translate('+Math.cos(a)*r+'px,'+(Math.sin(a)*r-30)+'px)',opacity:0}],{duration:900,easing:'steps(6)'}).onfinish=()=>p.remove();
  }
}
let lastSay='';
function pick(arr){let s;do{s=arr[Math.floor(Math.random()*arr.length)];}while(s===lastSay&&arr.length>1);lastSay=s;return s;}
function manSay(text,t,p){t=t||2.6;pause=(p===undefined?t:p);bubT=t+0.6;bub.textContent=text;bub.style.display='block';}
const REACT={
  'ПАРТНЁРКА':['Партнёрка? Я бы сначала спросил в чате','Спонсор ответил? Это точно не снегирь?','Логотип сразу в векторе — это мечта'],
  'ЯЧЕЙКА':['Ячейка сама не увезётся, но звучит красиво','Ячейка в 2027? Ждём заявку до вечера'],
  'РАЗРЕШЕНИЯ':['Разрешение без трёх подписей? Мечтай!','Пропуск одобрен. И печать на месте. Фантастика'],
  'ТЕХНИКИ':['Микрофон нашёлся. Я в шоке','Техники говорят «всё работает». Я не верю'],
  'ВОЛОНТЁРЫ':['Волонтёры пришли вовремя? Это магия','Волонтёров хватит. Даже мне роль найдётся'],
  'ДИЗАЙН':['Утверждено с первого раза? Беру в рамку','Макет без правок — это легенда']
};
window.manSay=manSay;
const TOUCH=['Зачем трогаешь?','Это не кнопка!','Руки прочь от команды!','Они и так заняты — у них дедлайн','Я всё вижу','Хватит тыкать, они стесняются','Не мешай им позировать'];
window.manReact=name=>{const l=REACT[name];if(l)manSay(pick(l),3.4);};
man.addEventListener('pointerdown',e=>{
  e.stopPropagation();ensureAudio();
  manSay(pick(PHRASES),2.2);
  const r=man.getBoundingClientRect();snowBurst(r.left+r.width/2,r.top+r.height/2);
  sfx('sparkle');
});
const heroEl=$('hero');
if(heroEl)heroEl.addEventListener('pointerdown',()=>{manSay(pick(TOUCH),2.2,0.5);sfx('tick');});
let mx=rnd(20,innerWidth-80),mdir=1,mt=0;
let last=performance.now();
let layKey='';
function updLayer(){
  const v=window.visualViewport;if(!v)return;
  const s=v.scale||1,k=[v.width,v.height,v.offsetLeft,v.offsetTop,s].join('|');
  if(k===layKey)return;layKey=k;
  fl.style.width=(v.width*s)+'px';fl.style.height=(v.height*s)+'px';
  fl.style.transform='translate('+v.offsetLeft+'px,'+v.offsetTop+'px) scale('+(1/s)+')';
}
function frame(now){
  updLayer();
  const dt=Math.min(0.05,(now-last)/1000);last=now;
  for(const f of flakes){
    f.y+=f.vy*dt;f.ph+=dt;const x=f.x+Math.sin(f.ph)*f.amp;
    if(f.y>innerHeight+10){f.y=-10;f.x=rnd(0,innerWidth);}
    f.el.style.transform='translate3d('+(x|0)+'px,'+(f.y|0)+'px,0)';
  }
  mt+=dt;
  if(pause>0)pause-=dt;else mx+=mdir*24*dt;
  if(mx>innerWidth-48){mdir=-1;}else if(mx<4){mdir=1;}
  const jy=0;
  const bob=pause>0?0:(Math.floor(mt*5)%2)*3;
  man.style.transform='translate3d('+(mx|0)+'px,'+(-(bob+jy)|0)+'px,0) scaleX('+(mdir)+')';
  if(bubT>0){bubT-=dt;
    const bx=Math.min(innerWidth-95,Math.max(95,mx+22));
    bub.style.transform='translate3d('+(bx|0)+'px,'+(-(56+jy)|0)+'px,0) translateX(-50%)';
    if(bubT<=0)bub.style.display='none';}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ================= Кнопка настроек =================
const det=document.querySelector('details.px-box');
$('btnSettings').onclick=()=>{det.open=!det.open;if(det.open)det.scrollIntoView({behavior:'smooth',block:'start'});};
})();
