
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
const MAN_WAVE_ROWS=['....KKK....','...KKKKK...','...WWWWW...','...WCWCW...','...WWOWW.GG','...GGWGG.GG','.GGRRWRRGG.','GGRRWCWRR..','GGRRWWWRR..','.DDDWWWDDD.','..WWWWWWW..','.WWWWWWWWW.','..WWWWWWW..'];
const MAN_W=spriteURL(MAN_WAVE_ROWS,{K:'#0d1330',W:'#f4f7ff',C:'#0d1330',O:'#ff8a1f',G:'#a9aab5',R:'#e03a30',D:'#9b2420'});
new Image().src=MAN_W;
const MAN_SC_ROWS=['....KKK....','...KKKKK...','...WWWWW...','...WCWCW...','...WWOWW...','...GGWGG...','.GGRRWRRGG.','GGRRWCWRRGG','GGRRWWWRRGG','.DDDWWWDDDY','..WWWWWWW.Y','.WWWWWWWWWY','..WWWWWWWY.','YYYYYYYYYYY','KKK.....KKK'];
const MAN_SC=spriteURL(MAN_SC_ROWS,{K:'#0d1330',W:'#f4f7ff',C:'#0d1330',O:'#ff8a1f',G:'#a9aab5',R:'#e03a30',D:'#9b2420',Y:'#ffd23a'});
const COP_ROWS=['....AA..BB....','...WWWWWWWW...','..WKKWWWWKKW..','WWWWWWWWWWWWWW','KKKKKKKKKKKKKK','KKKKKKKKKKKKKK','..KKK....KKK..','..KKK....KKK..'];
const COP1=spriteURL(COP_ROWS,{W:'#f4f7ff',K:'#0d1330',A:'#ff3a3a',B:'#3a7aff'});
const COP2=spriteURL(COP_ROWS,{W:'#f4f7ff',K:'#0d1330',A:'#3a7aff',B:'#ff3a3a'});
new Image().src=MAN_SC;new Image().src=COP1;new Image().src=COP2;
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
    case 'lever':noise(t,0.1,0.5);tone(sfxGain,t,700,0.28,'sawtooth',0.35,140);tone(sfxGain,t+0.3,180,0.08,'square',0.5);break;
    case 'scooter':noise(t,0.25,0.3);tone(sfxGain,t,90,0.6,'sawtooth',0.3,220);break;
    case 'siren':seq([740,988,740,988,740,988],0.16,'square',0.18,0.18);break;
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
let blizz=false,snowMul=1,wind=0;
function mkFlake(extra,i){
  const el=document.createElement('i'),sz=[4,4,8][(i||0)%3];
  el.style.width=el.style.height=sz+'px';el.style.opacity=(0.55+Math.random()*0.45).toFixed(2);
  snowEl.appendChild(el);
  flakes.push({el,sz,x:rnd(0,innerWidth),y:extra?rnd(-innerHeight,0):rnd(0,innerHeight),vy:rnd(35,90),ph:rnd(0,6),amp:rnd(8,22),extra:!!extra});
}
for(let i=0;i<46;i++)mkFlake(false,i);
window.blizzard=on=>{blizz=!!on;if(blizz&&!flakes.some(f=>f.extra)){for(let i=0;i<90;i++)mkFlake(true,i);}};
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
function manSay(text,t,p){if(typeof ride!=='undefined'&&ride)return;t=t||2.6;pause=(p===undefined?t:p);bubT=t+0.6;bub.textContent=text;bub.style.display='block';}
const REACT={
  'ПАРТНЁРКА':['Партнёрка? Я бы сначала спросил в чате','Спонсор ответил? Это точно не снегирь?','Логотип сразу в векторе — это мечта'],
  'ВОЛОНТЁРЫ':['Волонтёры пришли вовремя? Это магия','Волонтёров хватит. Даже мне роль найдётся','Чат волонтёров затих. Подозрительно'],
  'ДИЗАЙН':['Макет утвердили с первого раза? Беру в рамку','Дизайн без правок — это легенда','Шрифт открылся у всех? Не верю'],
  'МЕДИА':['Медиа: фото, клипы и ни одного «ещё дубль»','Рилсы сами себя не снимут','Кадр без моргания — достижение'],
  'СОГЛАСОВАНИЯ':['Согласования: бумага на проезд — и на внос-вынос тоже','Разрешение без трёх подписей? Мечтай!','Пропуск одобрен. И печать на месте'],
  'ЗАКУПКИ':['Закупки: чек, найдись!','Закупка уложилась в бюджет? Ущипните меня','Чек потерялся? Он в куртке. Всегда в куртке'],
  'ЯЧЕЙКА':['Ячейка сама не увезётся, но звучит красиво','Ячейка в 2027? Ждём заявку до вечера','Застройка без лишних деталей — моя любимая'],
  'УЧАСТНИКИ':['Участники: форма, личка и снова форма','Личка не закрывается, форма не заполняется','Посчитать участников — это квест']
};
window.manSay=manSay;
const TOUCH=['Зачем трогаешь?','Это не кнопка!','Руки прочь от команды!','Они и так заняты — у них дедлайн','Я всё вижу','Хватит тыкать, они стесняются','Не мешай им позировать'];
window.manReact=name=>{const l=REACT[name];if(l)manSay(pick(l),3.4);};
man.addEventListener('pointerdown',e=>{
  e.stopPropagation();ensureAudio();
  if(typeof ride!=='undefined'&&ride)return;
  manSay(pick(PHRASES),2.2);
  const r=man.getBoundingClientRect();snowBurst(r.left+r.width/2,r.top+r.height/2);
  sfx('sparkle');
});
const PEOPLE=[
 {n:'Марианна',x:139,y:205,r:0,s:['Марианна уже мысленно в Китае. Не отвлекай!','Марианна, как там Китай? Билеты ещё не взяла?','Не трогай Марианну: она считает дни до поездки в Китай']},
 {n:'Вика',x:230,y:193,r:0,s:['Вика — дизайнер. Тронешь — съедет отступ!','Вика сейчас проверяет, ровно ли ты стоишь по сетке','Не трогай Вику: у неё макет не сохранён']},
 {n:'Илья',x:304,y:154,r:0,s:['Илья отвечает на личку группы. Не отвлекай!','Илья печатает… и будет печатать до Нового года','Илья ответил бы тебе, но в личке группы ещё 40 сообщений']},
 {n:'Женя',x:421,y:140,r:0,s:['Женя — социальная бомбочка. Осторожно, взорвётся тусовкой!','Женя уже со всеми знакома и ещё с твоим двоюродным братом','Не трогай Женю, а то она соберёт вечеринку прямо тут']},
 {n:'Илья',x:503,y:148,r:0,egg:true,s:['Илья с острой лапшой и сломанной ногой. Не толкай!','Илья бережёт ногу и ест острую лапшу. Святое!','Илья на больничном по ноге, но лапша не ждёт']},
 {n:'Маша',x:581,y:160,r:0,s:['Маша живёт у Голицына. Ей ещё ехать, не задерживай!','Маша мысленно уже в электричке до Голицына','Не трогай Машу: до Голицына ещё далеко']},
 {n:'Нина',x:673,y:156,r:0,s:['Нина занята: наука, Стипком и ещё сто дел','Нина — кандидат наук. Ей некогда, не трогай!','Нина делает Стипком. Не отвлекай, там дедлайн']},
 {n:'Маша',x:775,y:200,r:0,s:['Эй, зритель! Да, ты. Меня написала Маша. Я знаю, что я набор пикселей','Не трогай Машу: она держит код, а код держит меня','Если Маша перестанет вайбкодить, я исчезну. Серьёзно','Маша, в строке 4127 у меня опять баг. Я чувствую','Маша обещала «ещё одну правку». Это было пять правок назад','Я снеговик из чужого кода. Спасибо, Маша, что я не упал в продакшене','Маша — разработчик. Я — её любимый баг','Тссс! Четвёртая стена. Маша не должна знать, что я в курсе']},
 {n:'Тимур',x:887,y:185,r:0,s:['Тимур в армии, но в душе он с нами','Тимур на службе. Передай ему привет и Новый год!','Тимур в армии, а чек получат без него']},
 {n:'Катя',x:1001,y:159,r:0,s:['Катя любит тиктоки. Не попади в её кадр!','Катя уже придумала тренд про этот чек','Катя листает тиктоки. Не мешай!']},
 {n:'Алиса',x:1087,y:137,r:0,s:['Алиса следит за тг. Всё видит, всё читает!','Алиса читает тг, а ты её трогаешь','Алиса уже пишет в тг пост про тебя']},
 {n:'Варя',x:555,y:288,r:1,s:['Варя — взрослая и мудрая. С ней лучше не шутить','Варя знает, где что лежит. Слушайся Варю!','Не трогай Варю: она тут главная по взрослым делам']},
 {n:'Наташа',x:922,y:296,r:1,s:['Наташа фоткает. Не мешай ей!','Наташа в кадре и за кадром одновременно','Тронешь Наташу — размоется фокус']},
 {n:'Маша',x:1052,y:288,r:1,s:['Маша любит фигурное катание. Осторожно, тройной аксель!','Маша уже крутит тулуп. Отойди!','Маша скользит, а ты её трогаешь']},
 {n:'Матвей',x:1205,y:298,r:1,s:['Матвей пьёт шампанское по утрам. Новый год у него каждый день','Матвей, а шампанское уже открыто?','Не трогай Матвея: он празднует с утра']},
 {n:'Оля',x:257,y:385,r:2,s:['Оля ищет новый цвет волос. Не мешай — красится!','Оля уже выбрала: в 2027 будет зелёная!','Оля подбирает цвет волос и цвет настроения']},
 {n:'Лера',x:421,y:369,r:2,s:['Лера снимает видео. Тихо, дубль!','Лера уже включила камеру. Улыбнись!','Не трогай Леру: пошёл дубль 17']},
 {n:'Федя',x:539,y:386,r:2,s:['Федя готовит лазанью. Пахнет Новым годом!','Федя собирает лазанью по слоям. Не мешай','Тронешь Федю — подгорит лазанья']},
 {n:'Ваня',x:619,y:373,r:2,s:['Ваня из Черноголовки, кандидат наук. Он глубоко мыслит','Ваня едет из Черноголовки. Уважай его электричку','Ваня — кандидат наук. Не отвлекай от диссертации']},
 {n:'Дарина',x:749,y:419,r:2,s:['Дарина хочет на концерт Хаски. Даже на чеке!','Дарина уже слушает Хаски в голове','Дарина копит на билеты на Хаски']}
];
function personAt(px,py){
  for(const row of [2,1,0]){
    let best=null,bd=1e9;
    for(const p of PEOPLE){
      if(p.r!==row)continue;
      const dx=Math.abs(px-p.x),top=p.y-60,bot=p.y+(row===2?200:row===1?160:150);
      if(dx<=62&&py>=top&&py<=bot&&dx<bd){bd=dx;best=p;}
    }
    if(best)return best;
  }
  let best=null,bd=1e9;
  for(const p of PEOPLE){const d=Math.hypot(px-p.x,py-p.y);if(d<bd){bd=d;best=p;}}
  return bd<170?best:null;
}
let ride=null,cop=null;
function startScooter(){
  if(ride)return;
  act=null;pause=0;bubT=0;bub.style.display='none';
  ride={t:0,d:2.4,dir:mdir};
  cop=document.createElement('img');cop.className='sprite cop';cop.src=COP1;cop.style.width=(14*3)+'px';cop.style.height=(8*3)+'px';fl.appendChild(cop);
  sfx('scooter');setTimeout(()=>sfx('siren'),600);
}
const heroEl=$('hero');
let holdT=null,holdP=null;
function say(p){manSay(p?pick(p.s):pick(TOUCH),2.8,0.6);sfx('tick');}
if(heroEl){
  heroEl.addEventListener('contextmenu',e=>e.preventDefault());
  heroEl.addEventListener('pointerdown',e=>{
    if(ride)return;
    const rc=heroEl.getBoundingClientRect();
    const px=(e.clientX-rc.left)/rc.width*1344,py=(e.clientY-rc.top)/rc.height*756;
    const p=personAt(px,py);
    clearTimeout(holdT);holdP=null;
    if(p&&p.egg){
      holdP=p;
      holdT=setTimeout(()=>{holdP=null;holdT=null;startScooter();},800);
    }else say(p);
  });
  const rel=()=>{if(holdT){clearTimeout(holdT);holdT=null;if(holdP){const p=holdP;holdP=null;say(p);}}};
  ['pointerup','pointercancel','pointerleave'].forEach(ev=>heroEl.addEventListener(ev,rel));
}
let lastGreet='';
window.resetGreet=()=>{lastGreet='';};
const nameEl=$('name');
if(nameEl)nameEl.addEventListener('change',()=>{
  const n=nameEl.value.trim();if(!n||n===lastGreet)return;lastGreet=n;
  const N=n.charAt(0).toUpperCase()+n.slice(1);
  manSay(pick(['Привет, '+N+'!',N+', привет! Дедлайны подождут','О, '+N+'! Ты в списке хороших','Привет, '+N+'! Новый год — новое мероприятие',N+', ты вовремя. Для студкомиссии это редкость','Здравствуй, '+N+'! Я снеговик, я не выгораю']),2.8,0.8);
  sfx('sparkle');
});
let mx=rnd(20,innerWidth-80),mdir=1,mt=0,act=null,actCool=rnd(4,8),dx=0,jy=0,flip=1,curSprite=MAN;
const ACTS=['jump','wave','spin','shiver','sneeze','snowball','turn','dance'];
const ACTD={jump:.6,wave:1.6,spin:.8,shiver:1,sneeze:1.5,snowball:.8,turn:.05,dance:1.4};
function startAct(){
  const n=ACTS[Math.floor(Math.random()*ACTS.length)];
  act={n,t:0,d:ACTD[n],did:false};
  if(n==='wave'||n==='shiver'||n==='sneeze'||n==='snowball'||n==='dance')pause=Math.max(pause,act.d);
}
function throwBall(){
  const r=man.getBoundingClientRect(),dir=mdir,b=document.createElement('div');
  b.className='burst';b.style.width=b.style.height='8px';b.style.left=(r.left+r.width/2)+'px';b.style.top=(r.top+12)+'px';
  document.body.appendChild(b);
  b.animate([{transform:'translate(0,0)'},{transform:'translate('+dir*90+'px,-40px)',offset:0.5},{transform:'translate('+dir*180+'px,18px)'}],{duration:700,easing:'linear'}).onfinish=()=>{
    const bx=r.left+r.width/2+dir*180,by=r.top+30;b.remove();snowBurst(bx,by);};
}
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
  snowMul+=((blizz?2.8:1)-snowMul)*Math.min(1,dt*3);
  wind+=((blizz?150:0)-wind)*Math.min(1,dt*3);
  for(let i=flakes.length-1;i>=0;i--){
    const f=flakes[i];
    f.y+=f.vy*snowMul*dt;f.ph+=dt;f.x+=wind*dt*(f.sz/8+0.4);
    if(f.x>innerWidth+10)f.x=-10;
    if(f.y>innerHeight+10){
      if(f.extra&&!blizz){f.el.remove();flakes.splice(i,1);continue;}
      f.y=-10;f.x=rnd(0,innerWidth);
    }
    f.el.style.transform='translate3d('+((f.x+Math.sin(f.ph)*f.amp)|0)+'px,'+(f.y|0)+'px,0)';
  }
  mt+=dt;
  if(!ride&&!act&&pause<=0&&bubT<=0){actCool-=dt;if(actCool<=0)startAct();}
  jy=0;dx=0;flip=1;let spr=MAN;
  if(ride){
    ride.t+=dt;pause=0;
    mx+=ride.dir*190*dt;
    if(mx>innerWidth-60){ride.dir=-1;}else if(mx<4){ride.dir=1;}
    mdir=ride.dir;spr=MAN_SC;
    if(cop){
      const cx=ride.dir===1?mx-56:mx+58;
      cop.style.transform='translate3d('+(cx|0)+'px,0,0) scaleX('+ride.dir+')';
      const fr=(Math.floor(ride.t/0.12)%2)?COP2:COP1;if(cop.dataset.f!==fr){cop.dataset.f=fr;cop.src=fr;}
    }
    if(ride.t>=ride.d){if(cop){cop.remove();cop=null;}ride=null;actCool=rnd(7,14);}
  }
  if(act){
    act.t+=dt;const p=Math.min(1,act.t/act.d);
    switch(act.n){
      case 'jump':jy=Math.sin(p*Math.PI)*16;break;
      case 'wave':spr=(Math.floor(act.t/0.22)%2)?MAN:MAN_W;break;
      case 'spin':flip=(Math.floor(act.t/0.1)%2)?-1:1;break;
      case 'shiver':dx=(Math.floor(act.t/0.05)%2)?2:-2;break;
      case 'sneeze':
        if(!act.did&&act.t>0.7){act.did=true;manSay('Апчхи!',1.2,0.8);const r=man.getBoundingClientRect();snowBurst(r.left+r.width/2,r.top+8);sfx('whoosh');}
        jy=(act.t>0.6&&act.t<0.8)?5:0;break;
      case 'snowball':if(!act.did&&act.t>0.25){act.did=true;throwBall();sfx('tick');}break;
      case 'turn':if(!act.did){act.did=true;mdir=-mdir;}break;
      case 'dance':flip=(Math.floor(act.t/0.18)%2)?-1:1;jy=Math.abs(Math.sin(act.t*14))*6;break;
    }
    if(act.t>=act.d){act=null;actCool=rnd(7,14);}
  }
  if(spr!==curSprite){curSprite=spr;man.src=spr;}
  if(!ride){if(pause>0)pause-=dt;else mx+=mdir*24*dt;}
  if(mx>innerWidth-48){mdir=-1;}else if(mx<4){mdir=1;}
  const bob=(pause>0||ride)?0:(Math.floor(mt*5)%2)*3;
  man.style.transform='translate3d('+((mx+dx)|0)+'px,'+(-(bob+jy)|0)+'px,0) scaleX('+(mdir*flip)+')';
  if(bubT>0){bubT-=dt;
    const bx=Math.min(innerWidth-95,Math.max(95,mx+22));
    bub.style.transform='translate3d('+(bx|0)+'px,'+(-(56+jy)|0)+'px,0) translateX(-50%)';
    if(bubT<=0)bub.style.display='none';}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ================= Гирлянда, рамка, затвор =================
const GAR_MODES=[['rg','ДВА ЦВЕТА'],['rainbow','РАДУГА'],['off','ВЫКЛ']];
let garMode=localStorage.getItem('gar')||'rg',garBoost=null,garT=0;
if(!GAR_MODES.some(m=>m[0]===garMode))garMode='rg';
const GCOL=['#ff4a3d','#ffe074','#4ad66d','#4aa8ff'],OFFC='#2a3350';
const RB=['#ff4a3d','#ff9a3d','#ffe074','#4ad66d','#4aa8ff','#b36bff'];
const garlands=[];
function makeGarland(host){
  if(!host)return;
  const cv=document.createElement('canvas');cv.className='garland';host.appendChild(cv);
  garlands.push({cv,host});
}
// состояние лампочки i из N: {on, col}
function bulb(i,N){
  const t=garT;
  if(garBoost==='count')return {on:true,col:(t%2)?'#fff2a8':'#ff4a3d'};
  if(garBoost==='spin')return ((i+t*2)%3===0)?{on:true,col:RB[(i+t)%6]}:{on:false,col:OFFC};
  switch(garMode){
    case 'rg':return {on:true,col:(((i+(t>>2))%2)===0)?'#ff4a3d':'#4ad66d'};
    case 'rainbow':return {on:true,col:RB[(i+t)%6]};
    default:return {on:false,col:OFFC};
  }
}
function drawGarland(g){
  const gw=Math.max(8,Math.ceil(g.host.clientWidth/4)),gh=9;
  if(g.cv.width!==gw||g.cv.height!==gh){g.cv.width=gw;g.cv.height=gh;}
  const x=g.cv.getContext('2d');x.clearRect(0,0,gw,gh);
  const seg=28,step=7,wy=p=>1+Math.round(1.5*(1-Math.cos(2*Math.PI*p/seg)));
  x.fillStyle='#1e4d36';
  for(let p=0;p<gw;p++)x.fillRect(p,wy(p),1,1);
  const N=Math.max(1,Math.ceil((gw-5)/step));
  for(let i=0,p=3;p<gw-2;i++,p+=step){
    const y0=wy(p),b=bulb(i,N);
    x.fillStyle='#0d1330';x.fillRect(p,y0+1,2,1);
    x.fillStyle=b.col;x.fillRect(p,y0+2,2,3);
    if(b.on){x.fillStyle='#ffffff';x.fillRect(p,y0+2,1,1);}
  }
}
makeGarland($('heroBox'));makeGarland($('camBox'));
setInterval(()=>{if(document.hidden)return;garT++;garlands.forEach(drawGarland);},140);
window.garland={boost:m=>{garBoost=m;}};
function updGarBtn(){const b=$('btnGar'),m=GAR_MODES.find(x=>x[0]===garMode);if(b&&m)b.textContent='ГИРЛЯНДА: '+m[1];}
updGarBtn();
if($('btnGar'))$('btnGar').addEventListener('click',e=>{
  e.stopPropagation();
  const i=GAR_MODES.findIndex(x=>x[0]===garMode);garMode=GAR_MODES[(i+1)%GAR_MODES.length][0];
  localStorage.setItem('gar',garMode);updGarBtn();sfx('tick');
});
// новогодняя рамка камеры (только на экране, в фото не попадает)
const camFrame=document.createElement('canvas');camFrame.className='camframe';$('camBox').appendChild(camFrame);
function drawFrame(){
  const host=$('camBox'),G=4,gw=Math.ceil(host.clientWidth/G),gh=Math.ceil(host.clientHeight/G);
  if(gw<20||gh<20)return;
  camFrame.width=gw;camFrame.height=gh;
  const x=camFrame.getContext('2d');x.clearRect(0,0,gw,gh);
  const cc=(i,r)=>(((i>>1)+r)%2===0)?'#c8312b':'#f4f7ff';
  for(let i=0;i<gw;i++)for(let r=0;r<2;r++){x.fillStyle=cc(i,r);x.fillRect(i,r,1,1);x.fillStyle=cc(i,r+1);x.fillRect(i,gh-1-r,1,1);}
  for(let j=2;j<gh-2;j++)for(let r=0;r<2;r++){x.fillStyle=cc(j,r);x.fillRect(r,j,1,1);x.fillStyle=cc(j,r+1);x.fillRect(gw-1-r,j,1,1);}
  x.fillStyle='#ffe074';x.fillRect(2,2,gw-4,1);x.fillRect(2,gh-3,gw-4,1);x.fillRect(2,2,1,gh-4);x.fillRect(gw-3,2,1,gh-4);
  const SF=['...#...','#..#..#','.#.#.#.','..###..','.#.#.#.','#..#..#','...#...'];
  const corner=(cx,cy)=>{x.fillStyle='#1a2457';x.fillRect(cx-1,cy-1,9,9);x.fillStyle='#f4f7ff';SF.forEach((r,ry)=>{for(let rx=0;rx<7;rx++)if(r[rx]==='#')x.fillRect(cx+rx,cy+ry,1,1);});};
  corner(1,1);corner(gw-8,1);corner(1,gh-8);corner(gw-8,gh-8);
}
if(window.ResizeObserver)new ResizeObserver(drawFrame).observe($('camBox'));
addEventListener('resize',drawFrame);setTimeout(drawFrame,300);drawFrame();
window.fxReceipt=cv=>{
  try{
    const w=76,h=Math.max(20,Math.round(cv.height*w/cv.width)),c=document.createElement('canvas');
    c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);x.imageSmoothingEnabled=false;x.drawImage(cv,0,0,cv.width,cv.height,0,0,w,h);
    c.className='flyrc';c.style.width='120px';c.style.height=Math.round(h*120/w)+'px';
    const t=document.querySelector('#slot .tray'),r=t?t.getBoundingClientRect():{left:innerWidth/2-60,top:innerHeight-120,width:120};
    c.style.left=Math.round(r.left+r.width/2-60)+'px';c.style.top=Math.round(r.top-20)+'px';
    document.body.appendChild(c);sfx('whoosh');
    c.animate([{transform:'translate(0,0) rotate(0deg)',opacity:1},{transform:'translate(0,-170px) rotate(-4deg)',opacity:1,offset:0.7},{transform:'translate(0,-260px) rotate(-7deg)',opacity:0}],{duration:1100,easing:'steps(11,end)'}).onfinish=()=>c.remove();
    setTimeout(()=>{if(c.parentNode)c.remove();},1500);
  }catch(e){}
};
window.fxShot=()=>{const c=$('camBox');c.classList.remove('shot');void c.offsetWidth;c.classList.add('shot');setTimeout(()=>c.classList.remove('shot'),900);};

// ================= Кнопка настроек =================
const det=document.querySelector('details.px-box');
$('btnSettings').onclick=()=>{det.open=!det.open;if(det.open)det.scrollIntoView({behavior:'smooth',block:'start'});};

// ================= Режим будки =================
let kiosk=localStorage.getItem('kiosk')==='1';
function applyKiosk(){document.body.classList.toggle('kiosk',kiosk);if(kiosk)det.open=false;}
const NOPE=['Не трогай!','Это для организаторов','Ай! Режим будки!','Лапки прочь от настроек','Не нажимай, я всё вижу','Тут тебе не настройки, а Новый год'];
document.addEventListener('click',e=>{
  if(!kiosk)return;
  const b=e.target&&e.target.closest?e.target.closest('#btnPrinter,#btnFlip,#btnSettings'):null;
  if(b){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();manSay(pick(NOPE),2.2,0.8);sfx('tick');}
},true);
if($('btnKiosk'))$('btnKiosk').addEventListener('click',()=>{
  kiosk=true;localStorage.setItem('kiosk','1');applyKiosk();window.scrollTo(0,0);manSay('Режим будки включён!',2.6,1);sfx('fanfare');
});
{
  const lg=$('h1logo');let taps=0,tapT=null;
  if(lg){
    lg.addEventListener('pointerdown',()=>{
      if(!kiosk)return;
      taps++;clearTimeout(tapT);tapT=setTimeout(()=>{taps=0;},1200);
      if(taps>=3){taps=0;clearTimeout(tapT);kiosk=false;localStorage.setItem('kiosk','0');applyKiosk();manSay('Режим будки выключен',2.4,1);sfx('fanfare');}
    });
    lg.addEventListener('contextmenu',e=>e.preventDefault());
  }
}
applyKiosk();
})();
