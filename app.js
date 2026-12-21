
const W = 384;
const $ = id => document.getElementById(id);
const errText = e => (e && (e.name || e.message)) ? ((e.name||'')+': '+(e.message||'')) : String(e)+' '+JSON.stringify(e);
const log = m => { const l=$('log'); l.textContent = (new Date().toLocaleTimeString()+' '+m+'\n') + l.textContent; };

// ---------- Протокол «cat printer» ----------
const SERVICE='0000ae30-0000-1000-8000-00805f9b34fb', CH_WRITE='0000ae01-0000-1000-8000-00805f9b34fb';
const CRC=(()=>{const t=[];for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=(c&0x80)?((c<<1)^0x07)&0xff:(c<<1)&0xff;t.push(c);}return t;})();
const crc8=d=>{let c=0;for(const b of d)c=CRC[(c^b)&0xff];return c;};
const pkt=(cmd,data)=>{const n=data.length;return Uint8Array.from([0x51,0x78,cmd,0x00,n&255,n>>8,...data,crc8(data),0xff]);};
const CMD={feed:0xA1,bitmap:0xA2,lattice:0xA6,energy:0xAF,speed:0xBD,mode:0xBE,quality:0xA4};
const LAT_START=[0xAA,0x55,0x17,0x38,0x44,0x5F,0x5F,0x5F,0x44,0x38,0x2C];
const LAT_END=[0xAA,0x55,0x17,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x17];

let device=null, writeCh=null;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function setStatus(t,ok){const s=$('status');s.textContent=t;s.classList.toggle('ok',!!ok);}

const onDisc=()=>{writeCh=null;setStatus('отключён',false);log('отключён');};
async function openChannel(){
  const srv=await device.gatt.connect();
  let svc; try{svc=await srv.getPrimaryService(SERVICE);}catch(e){log('нет сервиса ae30, ищу любой');svc=(await srv.getPrimaryServices())[0];}
  try{writeCh=await svc.getCharacteristic(CH_WRITE);}catch(e){
    const cs=await svc.getCharacteristics(); writeCh=cs.find(c=>c.properties.writeWithoutResponse||c.properties.write);}
  setStatus('принтер: '+(device.name||'подключён'),true); log('ok '+(device.name||'')+' ch='+writeCh.uuid);
}
async function connectPrinter(){
  if(!navigator.bluetooth){alert('Нет Web Bluetooth. На iPad открой страницу в браузере Bluefy.');return;}
  device=await navigator.bluetooth.requestDevice({acceptAllDevices:true,optionalServices:[SERVICE]});
  device.addEventListener('gattserverdisconnected',onDisc);
  await openChannel();
  flushQueue();
}
let reconnecting=false;
async function tryReconnect(){
  if(writeCh)return true;
  if(!device||reconnecting)return !!writeCh;
  reconnecting=true;
  try{await openChannel();}catch(e){log('переподключение: '+errText(e));}
  reconnecting=false;return !!writeCh;
}
async function send(bytes){
  const n=+$('chunk').value||96, dl=+$('delay').value||12;
  for(let i=0;i<bytes.length;i+=n){
    const part=bytes.slice(i,i+n);
    if(writeCh.writeValueWithoutResponse) await writeCh.writeValueWithoutResponse(part); else await writeCh.writeValue(part);
    await sleep(dl);
  }
}
function canvasToBits(cv){
  const ctx=cv.getContext('2d'),w=cv.width,h=cv.height,img=ctx.getImageData(0,0,w,h).data,rows=[];
  for(let y=0;y<h;y++){const row=new Uint8Array(W/8);
    for(let x=0;x<w&&x<W;x++){const i=(y*w+x)*4;if(img[i]<128)row[x>>3]|=(1<<(x&7));}
    rows.push(row);}
  return rows;
}
const LEVELS={1:[30,20000],2:[34,26000],3:[38,32000],4:[42,40000],5:[46,48000]};
function coverage(rows){let b=0;for(const r of rows)for(const v of r){let n=v;while(n){b+=n&1;n>>=1;}}return b/((rows.length*W)||1);}
function pickParams(rows,opt){
  if(opt&&opt.level){const L=LEVELS[opt.level];return {sp:L[0],en:L[1],note:'уровень '+opt.level};}
  const m=($('qlevel')&&$('qlevel').value)||'auto';
  if(m==='manual')return {sp:+$('speed').value||36,en:+$('energy').value||28000,note:'ручной'};
  if(LEVELS[m])return {sp:LEVELS[m][0],en:LEVELS[m][1],note:'уровень '+m};
  const r=coverage(rows),t=Math.min(1,r/0.4);
  return {sp:34+Math.round(10*t),en:28000+Math.round(20000*t),note:'авто, чёрного '+Math.round(r*100)+'%'};
}
async function printCanvas(cv,opt){
  if(!writeCh)throw new Error('Принтер не подключён');
  const rows=canvasToBits(cv),feed=+$('feedLines').value;
  const P=pickParams(rows,opt),en=P.en,sp=P.sp,mode=($('bemode')&&+$('bemode').value)||0;
  const out=[];
  out.push(pkt(CMD.quality,[0x32]));
  out.push(pkt(CMD.lattice,LAT_START));
  out.push(pkt(CMD.energy,[en&255,(en>>8)&255]));
  out.push(pkt(CMD.mode,[mode]));
  out.push(pkt(CMD.speed,[sp]));
  for(const r of rows) out.push(pkt(CMD.bitmap,Array.from(r)));
  out.push(pkt(CMD.feed,[feed&255,(feed>>8)&255]));
  out.push(pkt(CMD.lattice,LAT_END));
  const total=out.reduce((a,b)=>a+b.length,0),buf=new Uint8Array(total);let o=0;for(const p of out){buf.set(p,o);o+=p.length;}
  log('печать '+rows.length+' строк, '+total+' байт; скорость '+sp+', энергия '+en+' ('+P.note+')'); await send(buf); log('отправлено');
}
function testStrip(level){
  const c=document.createElement('canvas');c.width=W;c.height=150;const x=c.getContext('2d');
  x.fillStyle='#fff';x.fillRect(0,0,W,150);x.fillStyle='#000';
  x.font='bold 16px "Courier New", monospace';x.textBaseline='top';
  x.fillText('УРОВЕНЬ '+level+'  v'+LEVELS[level][0]+' e'+LEVELS[level][1],8,4);
  x.fillRect(8,28,W-16,26);
  const gw=Math.floor((W-16-16)/3);
  [['fs','Флойд'],['bayer','Bayer'],['cluster','Кластер']].forEach(([m,lab],i)=>{
    const g=document.createElement('canvas');g.width=gw;g.height=60;const gx=g.getContext('2d');
    const gr=gx.createLinearGradient(0,0,gw,0);gr.addColorStop(0,'#fff');gr.addColorStop(1,'#000');gx.fillStyle=gr;gx.fillRect(0,0,gw,60);
    x.drawImage(dither(g,gw,60,1,0,m),8+i*(gw+8),62);
    x.font='bold 11px "Courier New", monospace';x.fillStyle='#000';x.fillText(lab,8+i*(gw+8),126);
  });
  const id=x.getImageData(0,0,W,150),d=id.data;for(let i=0;i<d.length;i+=4){const v=d[i]<200?0:255;d[i]=d[i+1]=d[i+2]=v;}x.putImageData(id,0,0);
  return c;
}
async function printTest(){
  if(busy||printing||flushing){alert('Подожди, принтер занят.');return;}
  if(!writeCh){if(device)await tryReconnect();else{try{await connectPrinter();}catch(e){log('принтер: '+errText(e));}}}
  if(!writeCh){alert('Принтер не подключён.');return;}
  printing=true;
  try{for(let l=1;l<=5;l++){await printCanvas(testStrip(l),{level:l});await sleep(800);}}
  catch(e){log('ОШИБКА теста '+errText(e));alert('Ошибка: '+errText(e));writeCh=null;setStatus('отключён',false);}
  printing=false;
}

// ---------- Камера ----------
const video=$('video'); let facing='user', stream=null, lastPhoto=null, camStarting=false;
function applyZoom(){const z=Math.max(1,+$('zoom').value||1);video.style.transform=(facing==='user'?'scaleX(-1) ':'')+'scale('+z+')';}
const camLive=()=>{const t=stream&&stream.getVideoTracks()[0];return !!(t&&t.readyState==='live'&&video.videoWidth>0);};
async function startCam(){
  if(camStarting)return;camStarting=true;
  try{
    if(stream)stream.getTracks().forEach(t=>t.stop());
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:facing,width:{ideal:1920}},audio:false});
    stream.getVideoTracks().forEach(t=>{t.onended=()=>{log('камера остановилась, перезапуск');setTimeout(startCam,500);};});
    window.audioKick&&audioKick();
    video.srcObject=stream;video.classList.toggle('mirror',facing==='user');applyZoom();
    try{await video.play();}catch(_){}
  }catch(e){log('камера: '+errText(e));}
  camStarting=false;
}
$('zoom').addEventListener('input',applyZoom);
$('btnFlip').onclick=()=>{facing=facing==='user'?'environment':'user';startCam();};
let lastT=-1,stall=0;
setInterval(()=>{
  if(document.hidden||camStarting||video.classList.contains('hidden'))return;
  const t=video.currentTime;
  if(!camLive()||t===lastT)stall++;else stall=0;
  lastT=t;
  if(stall>=2){stall=0;log('камера зависла, перезапуск');startCam();}
  else if(video.paused)video.play().catch(()=>{});
},3000);
async function keepAwake(){try{if('wakeLock' in navigator)await navigator.wakeLock.request('screen');}catch(_){}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){keepAwake();startCam();}});
addEventListener('pageshow',()=>{startCam();});
document.addEventListener('pointerdown',keepAwake,{once:true});
keepAwake();

// ---------- Данные ----------
const WISH=window.WISH;
let parts=null, busy=false, lastEnding=null;
const choice=a=>a[Math.floor(Math.random()*a.length)];
function compose(name,ev,en){
  const pre=name?name+', пусть в 2027':'Пусть в 2027';
  return pre+' '+ev+(en.startsWith('под ')?' ':', ')+en+'.';
}

// ---------- Дизеринг ----------
const BAYER=[[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]],CLUST=[[12,5,6,13],[4,0,1,7],[11,3,2,8],[15,10,9,14]];
function dither(src,w,h,contrast,bright,mode){
  mode=mode||(($('dmode')&&$('dmode').value)||'bayer');
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.drawImage(src,0,0,w,h);
  const id=x.getImageData(0,0,w,h),d=id.data,g=new Float32Array(w*h);
  for(let i=0;i<w*h;i++){let v=0.299*d[i*4]+0.587*d[i*4+1]+0.114*d[i*4+2];v=(v-128)*contrast+128+bright;g[i]=Math.max(0,Math.min(255,v));}
  if(mode==='fs'){
    for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){const i=y*w+xx,old=g[i],nw=old<128?0:255,e=old-nw;g[i]=nw;
      if(xx+1<w)g[i+1]+=e*7/16; if(y+1<h){if(xx>0)g[i+w-1]+=e*3/16;g[i+w]+=e*5/16;if(xx+1<w)g[i+w+1]+=e/16;}}
  }else{
    const Mx=mode==='cluster'?CLUST:BAYER;
    for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){const i=y*w+xx,t=(Mx[y&3][xx&3]+0.5)*(255/16);g[i]=g[i]>t?255:0;}
  }
  for(let i=0;i<w*h;i++){d[i*4]=d[i*4+1]=d[i*4+2]=g[i];d[i*4+3]=255;}
  x.putImageData(id,0,0);return c;
}

function wrap(ctx,text,maxW){const words=text.split(' '),lines=[];let l='';for(const w of words){const t=l?l+' '+w:w;if(ctx.measureText(t).width>maxW&&l){lines.push(l);l=w;}else l=t;}if(l)lines.push(l);return lines;}



// ---------- Карточка (чек) ----------
const TREEBMP=['....#....','...###...','..#####..','...###...','..#####..','.#######.','..#####..','.#######.','#########','....#....','....#....'];
const LOGOBMP=[".................#.................", "...................................", ".................#.................", ".................#.................", ".................#.................", ".................#.................", ".................#.................", ".................#.................", "................###................", "................###................", "................###................", "...............#####...............", "...............#####...............", "...............#####...............", "...............#####...............", "...............#####...............", ".............#.#####.#.............", ".............#.#####.#.............", ".#..........###########..........#.", ".#..........###########..........#.", "###.........###########.........###", "###.........###########.........###", "###.........###########.........###", "###.#.......###########.......#.###", "######......###########......######", "######......###########......######", "###################################", "###################################", "###################################", "###################################", "########...........................", "######.............................", "#####...##..###.#..#..#...#.###.#.#", "#####..#..#.#.#.###...##.##.#...#.#", "#####..#..#.#.#.#.#...#.#.#.#....##", "####....##..#.#.#..#..#...#.#...##.", "####..............................."];
const rcNext=()=>(+localStorage.getItem('rcN')||0)+1;
const pxc=document.createElement('canvas');
function pxDraw(ctx,t,x,y,k,al){
  t=String(t).replace(/[«»„“”]/g,'"');
  const w=Math.max(8,t.length*8);
  pxc.width=w;pxc.height=10;
  const p=pxc.getContext('2d');p.font='8px "Press Start 2P", monospace';p.textBaseline='top';p.fillStyle='#000';p.fillText(t,0,0);
  const id=p.getImageData(0,0,w,10),d=id.data;
  for(let i=3;i<d.length;i+=4){d[i]=d[i]>110?255:0;d[i-3]=d[i-2]=d[i-1]=0;}
  p.putImageData(id,0,0);
  const dw=Math.round(w*k),dh=Math.round(10*k),x0=Math.round(al==='center'?x-dw/2:al==='right'?x-dw:x);
  ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(pxc,0,0,w,10,x0,Math.round(y),dw,dh);ctx.restore();
}
function wrapChars(text,maxC){
  const lines=[];let l='';
  for(let w of text.split(' ')){
    while(w.length>maxC){if(l){lines.push(l);l='';}lines.push(w.slice(0,maxC));w=w.slice(maxC);}
    const t=l?l+' '+w:w;
    if(t.length>maxC&&l){lines.push(l);l=w;}else l=t;
  }
  if(l)lines.push(l);return lines;
}
function render(){
  const st=($('rstyle')&&$('rstyle').value)||'pixel';
  const photo=lastPhoto,title=$('title').value,org=$('org').value,name=$('name').value.trim();
  const text=parts?compose(name,parts.ev,parts.en):null;
  const cv=$('preview'),ctx=cv.getContext('2d');
  const M=12,pw=W-2*M,ph=Math.round(pw*2/3),SANS='Arial Black, Arial, Helvetica, sans-serif',MONO="'Courier New', Courier, monospace";
  cv.height=1600;ctx.fillStyle='#fff';ctx.fillRect(0,0,W,1600);ctx.textAlign='center';
  const bold=(t,x,y,col)=>{ctx.fillStyle=col||'#000';ctx.strokeStyle=col||'#000';ctx.lineWidth=1.2;ctx.strokeText(t,x,y);ctx.fillText(t,x,y);};
  const mono=(t,x,y,fs,al)=>{ctx.save();ctx.font='bold '+fs+'px '+MONO;ctx.textAlign=al||'left';ctx.fillStyle='#000';ctx.strokeStyle='#000';ctx.lineWidth=0.6;ctx.strokeText(t,x,y);ctx.fillText(t,x,y);ctx.restore();};
  const rowTxt=(l,r,fs,y,fill)=>{ctx.save();ctx.font='bold '+fs+'px '+MONO;const cw=ctx.measureText('0').width||fs*0.6,cols=Math.floor((W-2*M)/cw);ctx.restore();
    let n=cols-l.length-r.length;if(n<2){l=l.slice(0,Math.max(1,cols-r.length-2));n=cols-l.length-r.length;}
    mono(l+(fill||'.').repeat(Math.max(1,n))+r,M,y,fs,'left');};
  const px=(t,x,y,k,al)=>pxDraw(ctx,t,x,y,k,al);
  const pxFit=(t,x,y,maxK,wmax,al)=>{const k=Math.max(0.75,Math.min(maxK,wmax/(Math.max(1,String(t).length)*8)));px(t,x,y,k,al);return k;};
  const rowPx=(l,r,k,y)=>{const cols=Math.floor((W-2*M)/(8*k));let n=cols-l.length-r.length;if(n<1){l=l.slice(0,Math.max(1,cols-r.length-1));n=Math.max(1,cols-l.length-r.length);}px(l+' '.repeat(n)+r,M,y,k,'left');};
  const line=y=>{ctx.save();ctx.strokeStyle='#000';ctx.lineWidth=2;ctx.setLineDash([6,5]);ctx.beginPath();ctx.moveTo(M,y);ctx.lineTo(W-M,y);ctx.stroke();ctx.restore();};
  const bmp=(rows,x0,y0,S)=>{ctx.fillStyle='#000';rows.forEach((r,ry)=>{for(let rx=0;rx<r.length;rx++)if(r[rx]==='#')ctx.fillRect(x0+rx*S,y0+ry*S,S,S);});};
  const fit=(t,max,min,x,y,wmax)=>{let fs=max;ctx.font='bold '+fs+'px '+SANS;while(ctx.measureText(t).width>wmax&&fs>min){fs--;ctx.font='bold '+fs+'px '+SANS;}bold(t,x,y+fs);return fs;};
  const p2=n=>String(n).padStart(2,'0'),d=new Date();
  const dateS=p2(d.getDate())+'.'+p2(d.getMonth()+1)+'.'+String(d.getFullYear()).slice(2)+' '+p2(d.getHours())+':'+p2(d.getMinutes());
  const rn='ЧЕК №'+String(rcNext()).padStart(4,'0');
  const TS=3,TW=9*TS,TH=TREEBMP.length*TS,LW=LOGOBMP[0].length,LH=LOGOBMP.length;
  let y=8,tkW=2;
  // ---- шапка
  if(st==='classic'){
    bmp(TREEBMP,M,y,TS);bmp(LOGOBMP,W-M-LW,y,1);
    const tfs=fit(title,26,13,W/2,y+2,W-2*M-2*Math.max(TW,LW)-16);
    y+=Math.max(TH,LH,tfs+4)+4;
    mono(org,W/2,y+11,13,'center');y+=16;
    line(y);y+=10;
    rowTxt(rn,dateS,14,y+12);y+=18;
    line(y);y+=8;
  }else if(st==='pixel'){
    bmp(TREEBMP,M,y,TS);bmp(LOGOBMP,W-M-LW,y,1);
    const hh=Math.max(TH,LH),tav=W-2*M-2*Math.max(TW,LW)-16,tk=Math.max(0.75,Math.min(2,tav/(Math.max(1,title.length)*8)));
    tkW=tk;px(title,W/2,y+Math.round((hh-8*tk)/2),tk,'center');
    y+=hh+4;
    const ok=pxFit(org,W/2,y+2,1.5,W-2*M,'center');y+=Math.round(8*ok)+10;
    line(y);y+=10;
    rowPx(rn,dateS,1.5,y);y+=20;
    line(y);y+=8;
  }else{
    const tfs=fit(title,20,12,W/2,y,W-2*M);y+=tfs+8;
    mono(org,W/2,y+10,12,'center');y+=18;
    line(y);y+=8;
  }
  // ---- фото
  if(photo){
    const sw=photo.videoWidth||photo.width,sh=photo.videoHeight||photo.height,s=Math.min(sw/pw,sh/ph);
    const c=document.createElement('canvas');c.width=pw;c.height=ph;
    c.getContext('2d').drawImage(photo,(sw-pw*s)/2,(sh-ph*s)/2,pw*s,ph*s,0,0,pw,ph);
    ctx.drawImage(dither(c,pw,ph,+$('contrast').value,+$('bright').value),M,y);
  }else{ctx.strokeStyle='#000';ctx.lineWidth=3;ctx.strokeRect(M+1,y+1,pw-2,ph-2);
    if(st==='pixel')px('ТВОЁ ФОТО',W/2,y+ph/2-8,2,'center');else{ctx.font='bold 22px '+SANS;bold('ТВОЁ ФОТО',W/2,y+ph/2+8);}}
  y+=ph+8;
  line(y);y+=10;
  // ---- пожелание
  if(st==='pixel'){
    const src=text||'Здесь появится пожелание от студкомиссии';
    let kk=tkW,lines=[],gap=Math.round(tkW*4);
    for(let cand=tkW;cand>=1;cand=Math.round((cand-0.1)*10)/10){kk=cand;gap=Math.round(cand*4);lines=wrapChars(src,Math.floor((W-2*M)/(8*cand)));if(lines.length*(8*cand+gap)<=330)break;}
    for(const l of lines){px(l,W/2,y,kk,'center');y+=Math.round(8*kk)+gap;}
  }else if(text){
    let fs=21,lines=[];
    for(;fs>=13;fs--){ctx.font='bold '+fs+'px '+SANS;lines=wrap(ctx,text,W-2*M);if(lines.length*(fs+7)<=300)break;}
    ctx.font='bold '+fs+'px '+SANS;
    for(const l of lines){bold(l,W/2,y+fs);y+=fs+7;}
  }else{
    ctx.font='bold 19px '+SANS;
    for(const l of wrap(ctx,'Здесь появится пожелание от студкомиссии',W-2*M)){bold(l,W/2,y+19);y+=27;}
  }
  y+=2;line(y);y+=8;
  // ---- подвал
  if(st==='classic'){
    rowTxt('ИТОГО:','1 ПОЖЕЛАНИЕ',16,y+14,' ');y+=24;
    mono('Спасибо! Приходите ещё',W/2,y+16,16,'center');y+=22;
  }else if(st==='pixel'){
    rowPx('ИТОГО:','1 ПОЖЕЛАНИЕ',1.5,y);y+=20;
    pxFit('Спасибо! Приходите ещё',W/2,y,1.5,W-2*M,'center');y+=16;
  }else{
    mono('Спасибо! Приходите ещё',W/2,y+12,12,'center');y+=18;
  }
  const H=Math.min(1600,y+8),img=ctx.getImageData(0,0,W,H);cv.height=H;ctx.putImageData(img,0,0);
  const id=ctx.getImageData(0,0,W,H),dd=id.data;
  for(let i=0;i<dd.length;i+=4){const v=dd[i]<200?0:255;dd[i]=dd[i+1]=dd[i+2]=v;}
  ctx.putImageData(id,0,0);
}
['title','org','name','contrast','bright'].forEach(i=>$(i).addEventListener('input',render));

// ---------- Очередь печати, статистика, лента ----------
const lsGet=(k,dflt)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?dflt:v;}catch(e){return dflt;}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){log('память переполнена: '+k);}};
let queue=lsGet('pq',[]),feed=lsGet('feed',[]).slice(0,4),flushing=false,printing=false;
let stats=Object.assign({printed:0,wishes:0,themes:{},endings:{},events:{}},lsGet('stats',{}));
let phase='cam',idleT=null;
function updQueueUI(){const n=queue.length,q=$('qpill');if(q){q.textContent='в очереди: '+n;q.classList.toggle('hidden',!n);}const qi=$('qinfo');if(qi)qi.textContent='Очередь печати: '+n;}
function saveQueue(){lsSet('pq',queue);updQueueUI();}
function enqueue(cv,count){queue.push({url:cv.toDataURL('image/png'),count:!!count});if(queue.length>15)queue.shift();saveQueue();}
function urlToCanvas(url){return new Promise((res,rej)=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0);res(c);};im.onerror=rej;im.src=url;});}
async function flushQueue(){
  if(flushing||printing||busy||!writeCh||!queue.length)return;
  flushing=true;let n=0;
  try{
    while(queue.length&&writeCh&&!printing){
      const cv=await urlToCanvas(queue[0].url);
      await printCanvas(cv);
      queue.shift();saveQueue();stats.printed++;saveStats();n++;
      await sleep(1500);
    }
  }catch(e){log('очередь: '+errText(e));writeCh=null;setStatus('отключён',false);}
  flushing=false;updQueueUI();
  if(n&&window.manSay)manSay('Допечатал из очереди: '+n+' шт.!',3,1);
  if(n&&window.sfx)sfx('done');
}
setInterval(async()=>{if(!queue.length||flushing||printing||busy)return;if(!writeCh)await tryReconnect();flushQueue();},8000);
function saveStats(){lsSet('stats',stats);renderStats();}
const bump=(o,k)=>{o[k]=(o[k]||0)+1;};
function renderStats(){
  const el=$('statsOut');if(!el)return;
  const top=(o,n)=>Object.entries(o).sort((x,y)=>y[1]-x[1]).slice(0,n);
  const tot=Object.values(stats.themes).reduce((x,y)=>x+y,0)||1;
  const L=['Напечатано чеков: '+stats.printed,'Выпало пожеланий: '+stats.wishes,'','ТЕМЫ:'];
  top(stats.themes,10).forEach(([k,v])=>L.push('  '+k+' — '+v+' ('+Math.round(v*100/tot)+'%)'));
  L.push('','КОНЦОВКИ:');top(stats.endings,10).forEach(([k,v])=>L.push('  '+v+' × '+k));
  L.push('','ЧАЩЕ ВСЕГО ВЫПАДАЛО:');top(stats.events,5).forEach(([k,v])=>L.push('  '+v+' × '+k));
  el.textContent=L.join('\n');
}
function drawFeed(isNew){
  const el=$('feed');if(!el)return;el.innerHTML='';
  feed.forEach((u,i)=>{const im=document.createElement('img');im.src=u;im.className='fi'+(i===0&&isNew?' new':'');im.draggable=false;el.appendChild(im);});
}
function addFeed(cv){
  const w=120,h=Math.round(cv.height*w/cv.width),c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(cv,0,0,w,h);
  feed.unshift(c.toDataURL('image/png'));if(feed.length>4)feed.length=4;
  try{localStorage.setItem('feed',JSON.stringify(feed));}catch(e){feed.length=2;}
  drawFeed(true);
}
function setPhase(p){phase=p;const s=$('slot');if(s)s.classList.toggle('ready',p==='review');armIdle();}
function armIdle(){clearTimeout(idleT);if(phase==='done')idleT=setTimeout(()=>{if(phase==='done'&&!busy){$('name').value='';window.resetGreet&&resetGreet();toCam();}},120000);}
document.addEventListener('pointerdown',armIdle,true);

// ---------- Экраны ----------
function setActions(list){
  const a=$('actions');a.innerHTML='';
  list.forEach((b,i)=>{const el=document.createElement('button');el.className='px'+(i===0?' big':'');el.textContent=b[0];el.onclick=b[1];a.appendChild(el);});
}
function showView(v){
  $('video').classList.toggle('hidden',v!=='cam');
  $('still').classList.toggle('hidden',v==='cam');
}
function resetReels(){['r1','r2','r3'].forEach(id=>{const w=$(id);w.classList.remove('spin','stop');w.querySelector('span').textContent='?';});}
function toCam(){
  if(busy)return;
  if(!camLive())startCam();
  setPhase('cam');lastPhoto=null;parts=null;resetReels();showView('cam');render();setActions([['СНЯТЬ ФОТО',shoot]]);
}
function nextGuest(){
  if(busy)return;
  $('name').value='';window.resetGreet&&resetGreet();
  toCam();
}
function afterPhoto(src){
  $('slot').classList.remove('pull');setPhase('review');
  $('still').src=src;parts=null;resetReels();render();showView('review');
  setActions([['ОК, КРУТИМ!',runSlots],['ПЕРЕСНЯТЬ',toCam]]);
}
async function countdown(){
  const s=+$('timer').value||0;
  window.garland&&garland.boost('count');
  try{for(let i=s;i>0;i--){$('count').textContent=i;window.sfx&&sfx('tick');await sleep(1000);}}
  finally{$('count').textContent='';window.garland&&garland.boost(null);}
}
function snap(){
  const z=Math.max(1,+$('zoom').value||1),vw=video.videoWidth,vh=video.videoHeight,cw=Math.round(vw/z),ch=Math.round(vh/z);
  const c=document.createElement('canvas');c.width=cw;c.height=ch;const x=c.getContext('2d');
  if(facing==='user'){x.translate(cw,0);x.scale(-1,1);}
  x.drawImage(video,Math.round((vw-cw)/2),Math.round((vh-ch)/2),cw,ch,0,0,cw,ch);return c;
}
function askName(){
  const n=$('name');n.classList.remove('need');void n.offsetWidth;n.classList.add('need');
  n.placeholder='СНАЧАЛА ВВЕДИ ИМЯ!';n.focus();
  window.manSay&&manSay('Сначала введи имя!',2.2,0.8);window.sfx&&sfx('tick');
  setTimeout(()=>{n.classList.remove('need');n.placeholder='ВВЕДИ ИМЯ';},1800);
}
async function shoot(){
  if(busy)return;
  if(!$('name').value.trim()){askName();return;}
  busy=true;
  try{
    const t0=video.currentTime;await sleep(250);
    if(!camLive()||video.currentTime===t0){log('камера не отвечает, перезапуск');await startCam();await sleep(900);}
    await countdown();window.sfx&&sfx('shutter');window.fxShot&&fxShot();
    if(!video.videoWidth){busy=false;startCam();alert('Камера не отвечает, перезапускаю. Нажми ещё раз.');return;}
    lastPhoto=snap();busy=false;afterPhoto(lastPhoto.toDataURL('image/jpeg',0.9));}
  catch(e){busy=false;log('ОШИБКА '+errText(e));alert('Ошибка: '+errText(e));}
}

// ---------- Слот-машина ----------
function spinReel(el,pool,final,dur){
  return new Promise(res=>{
    const span=el.querySelector('span'),t0=performance.now();let last='';
    el.classList.remove('stop');el.classList.add('spin');
    (function tick(){
      const t=performance.now()-t0;
      if(t>=dur){span.textContent=final;el.classList.remove('spin');el.classList.add('stop');window.sfx&&sfx('sparkle');res();return;}
      let s;do{s=choice(pool);}while(s===last&&pool.length>1);last=s;span.textContent=s;window.sfx&&sfx('tick');
      const p=t/dur;setTimeout(tick,60+p*p*260);
    })();
  });
}
const MAX_REROLL=1;
function rerollWindow(sec){
  return new Promise(res=>{
    let left=sec,done=false,iv=null;
    const finish=v=>{if(done)return;done=true;clearInterval(iv);setActions([]);res(v);};
    setActions([['ПЕРЕКРУТИТЬ ('+left+')',()=>finish(true)]]);
    const btn=$('actions').firstChild;
    iv=setInterval(()=>{left--;if(left<=0)finish(false);else if(btn)btn.textContent='ПЕРЕКРУТИТЬ ('+left+')';},1000);
  });
}
async function runSlots(fromLever){
  if(busy)return;busy=true;setActions([]);setPhase('slots');
  window.garland&&garland.boost('spin');window.blizzard&&blizzard(true);
  if(fromLever!==true&&window.sfx)sfx('lever');
  let ok=false;
  try{
    if(!writeCh){if(device)await tryReconnect();else{try{await connectPrinter();}catch(e){log('принтер: '+errText(e));}}}
    let rerolls=0,first=true;
    for(;;){
      const th=choice(WISH.themes),ev=choice(th.events);
      let en,tries=0;
      do{
        const own=th.jokes||[];
        en=(own.length&&Math.random()<0.5)?choice(own):choice(WISH.common);
      }while(en===lastEnding&&++tries<20);
      lastEnding=en;
      showView('slots');resetReels();$('slot').classList.remove('pull');void $('slot').offsetWidth;
      if(!(first&&fromLever===true))$('slot').classList.add('pull');
      await Promise.all([
        spinReel($('r1'),WISH.themes.map(t=>t.name),th.name,1500),
        spinReel($('r2'),WISH.themes.flatMap(t=>t.events),ev,2500),
        spinReel($('r3'),WISH.common.concat(WISH.themes.flatMap(t=>t.jokes||[])),en,3500)
      ]);
      parts={ev,en};render();
      window.sfx&&sfx('fanfare');
      window.manReact&&manReact(th.name);
      window.blizzard&&blizzard(false);
      if(rerolls<MAX_REROLL){
        if(await rerollWindow(3)){rerolls++;first=false;window.blizzard&&blizzard(true);continue;}
      }else{await sleep(900);}
      bump(stats.themes,th.name);bump(stats.endings,en);bump(stats.events,ev);stats.wishes++;saveStats();
      break;
    }
    ok=true;
  }catch(e){
    log('ОШИБКА '+errText(e));alert('Ошибка: '+errText(e));
  }finally{
    busy=false;window.garland&&garland.boost(null);window.blizzard&&blizzard(false);
  }
  if(ok){await printNow();}
  else{showView('review');setPhase('review');setActions([['ОК, КРУТИМ!',runSlots],['ПЕРЕСНЯТЬ',toCam]]);}
}
async function printNow(){
  if(busy)return;
  busy=true;printing=true;setActions([['ПЕЧАТАЮ...',()=>{}]]);
  const cv=$('preview');
  if(parts&&!parts.counted){parts.counted=true;localStorage.setItem('rcN',String(rcNext()));}
  let ok=false;
  try{
    let guard=0;while(flushing&&guard++<100)await sleep(300);
    if(!writeCh&&device)await tryReconnect();
    if(writeCh){await printCanvas(cv);ok=true;}
  }catch(e){log('ОШИБКА печати '+errText(e));writeCh=null;setStatus('отключён',false);}
  if(ok){window.sfx&&sfx('done');stats.printed++;saveStats();window.fxReceipt&&fxReceipt(cv);}
  else{enqueue(cv);window.sfx&&sfx('tick');window.manSay&&manSay('Принтер не отвечает. Чек в очереди!',3.2,1);}
  if(!parts||!parts.fed){if(parts)parts.fed=true;addFeed(cv);}
  printing=false;busy=false;setPhase('done');
  setActions([['СЛЕДУЮЩИЙ ГОСТЬ',nextGuest],['ПЕЧАТЬ ЕЩЁ РАЗ',printNow]]);
}

// ---------- Обработчики ----------
$('btnPrinter').onclick=async()=>{log('нажато; bluetooth='+!!navigator.bluetooth);try{await connectPrinter();}catch(e){log('ОШИБКА '+errText(e));alert('Ошибка: '+errText(e));}};
$('name').addEventListener('keydown',e=>{if(e.key==='Enter')e.target.blur();});
$('file').onchange=e=>{const f=e.target.files[0];if(!f)return;const im=new Image();im.onload=()=>{lastPhoto=im;afterPhoto(im.src);};im.src=URL.createObjectURL(f);};
$('rstyle').value=localStorage.getItem('rstyle')||'pixel';
$('rstyle').addEventListener('change',()=>{localStorage.setItem('rstyle',$('rstyle').value);render();});
$('btnQPrint').onclick=async()=>{if(!writeCh){if(device)await tryReconnect();else{try{await connectPrinter();}catch(e){log(errText(e));}}}flushQueue();};
$('btnQClear').onclick=()=>{if(confirm('Очистить очередь печати ('+queue.length+' шт.)?')){queue=[];saveQueue();}};
$('btnFeedClear').onclick=()=>{if(confirm('Очистить ленту чеков?')){feed=[];lsSet('feed',feed);drawFeed(false);}};
$('btnResetAll').onclick=()=>{if(confirm('Сбросить статистику и нумерацию чеков (следующий чек будет №1)?')){stats={printed:0,wishes:0,themes:{},endings:{},events:{}};saveStats();localStorage.removeItem('rcN');render();}};
$('btnTest').onclick=printTest;
$('qlevel').value=localStorage.getItem('qlevel')||'auto';$('qlevel').addEventListener('change',()=>localStorage.setItem('qlevel',$('qlevel').value));
$('dmode').value=localStorage.getItem('dmode')||'bayer';$('dmode').addEventListener('change',()=>{localStorage.setItem('dmode',$('dmode').value);render();});
$('bemode').value=localStorage.getItem('bemode')||'1';$('bemode').addEventListener('change',()=>localStorage.setItem('bemode',$('bemode').value));
$('btnStatsReset').onclick=()=>{if(confirm('Обнулить статистику вечера?')){stats={printed:0,wishes:0,themes:{},endings:{},events:{}};saveStats();}};
drawFeed(false);updQueueUI();renderStats();
if(document.fonts&&document.fonts.load)document.fonts.load('8px "Press Start 2P"').then(()=>render()).catch(()=>{});
(function(){
  const lev=$('slot').querySelector('.lever'),ball=lev.querySelector('.ball');
  let drag=null,lastStep=0;
  const travel=()=>Math.max(20,lev.clientHeight-38);
  lev.addEventListener('pointerdown',e=>{
    if(phase!=='review'||busy){if(phase==='cam'&&window.manSay)manSay('Сначала сфоткайся!',2.2,0.6);return;}
    drag={y0:e.clientY,p:0};lastStep=0;
    try{lev.setPointerCapture(e.pointerId);}catch(_){}
    ball.style.animation='none';ball.style.transition='none';e.preventDefault();window.sfx&&sfx('tick');
  });
  lev.addEventListener('pointermove',e=>{
    if(!drag)return;
    const d=Math.max(0,Math.min(travel(),e.clientY-drag.y0));
    drag.p=d/travel();ball.style.top=d+'px';
    const step=Math.floor(d/12);if(step!==lastStep){lastStep=step;window.sfx&&sfx('tick');}
  });
  const end=()=>{
    if(!drag)return;const p=drag.p;drag=null;
    ball.style.transition='top .25s steps(5)';ball.style.top='0px';
    setTimeout(()=>{ball.style.transition='';ball.style.top='';ball.style.animation='';},320);
    if(p>=0.7&&phase==='review'&&!busy){window.sfx&&sfx('lever');runSlots(true);}
  };
  lev.addEventListener('pointerup',end);lev.addEventListener('pointercancel',end);
})();
startCam();toCam();
