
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
let A=null,musicGain=null,sfxGain=null,sndOn=localStorage.getItem('snd')!=='0',nextAt=0,noiseBuf=null;
function updSndBtn(){const b=$('btnSnd');if(b)b.textContent=sndOn?'ЗВУК: ВКЛ':'ЗВУК: ВЫКЛ';}
function ensureAudio(){
  if(!A){
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    A=new AC();musicGain=A.createGain();sfxGain=A.createGain();
    musicGain.connect(A.destination);sfxGain.connect(A.destination);
    musicGain.gain.value=sndOn?0.07:0;sfxGain.gain.value=sndOn?0.5:0;
    noiseBuf=A.createBuffer(1,A.sampleRate*0.5,A.sampleRate);
    const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    nextAt=A.currentTime+0.15;setInterval(musicTick,1000);musicTick();
  }
  if(A.state!=='running')A.resume();
}
function applyGain(){if(!A)return;musicGain.gain.value=sndOn?0.07:0;sfxGain.gain.value=sndOn?0.5:0;}
const NF={C:261.63,D:293.66,E:329.63,F:349.23,G:392};
const BEAT=0.38;
const BARS=(()=>{const a=[['E',1],['E',1],['E',2]],b=[['E',1],['G',1],['C',1.5],['D',.5]],c=[['E',4]];
  const f1=[['F',1],['F',1],['F',1.5],['F',.5]],f2=[['F',1],['E',1],['E',1],['E',.5],['E',.5]];
  return [a,a,b,c,f1,f2,[['E',1],['D',1],['D',1],['E',1]],[['D',2],['G',2]],a,a,b,c,f1,f2,[['G',1],['G',1],['F',1],['D',1]],[['C',4]]];})();
const BASS=['C','C','C','C','F','C','C','G','C','C','C','C','F','C','G','C'];
function tone(dest,t,f,d,type,v,f2){
  const o=A.createOscillator(),g=A.createGain();o.type=type;o.frequency.setValueAtTime(f,t);
  if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);
  g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(v,t+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t+d);
  o.connect(g);g.connect(dest);o.start(t);o.stop(t+d+0.03);
}
function scheduleLoop(t0){
  let t=t0;
  BARS.forEach((bar,bi)=>{
    const bs=t;
    bar.forEach(([n,b])=>{tone(musicGain,t,NF[n]*2,b*BEAT*0.92,'square',0.5);t+=b*BEAT;});
    const bf=NF[BASS[bi]]/2;
    tone(musicGain,bs,bf,BEAT*1.6,'triangle',0.9);tone(musicGain,bs+2*BEAT,bf,BEAT*1.6,'triangle',0.9);
  });
  return t+BEAT;
}
function musicTick(){if(!A)return;if(A.currentTime>nextAt-3){const s=Math.max(nextAt,A.currentTime+0.1);nextAt=scheduleLoop(s);}}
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
document.addEventListener('pointerdown',ensureAudio,true);
updSndBtn();
$('btnSnd').addEventListener('click',e=>{e.stopPropagation();sndOn=!sndOn;localStorage.setItem('snd',sndOn?'1':'0');ensureAudio();applyGain();updSndBtn();if(sndOn)sfx('sparkle');});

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
