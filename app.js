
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

async function connectPrinter(){
  if(!navigator.bluetooth){alert('Нет Web Bluetooth. На iPad открой страницу в браузере Bluefy.');return;}
  device=await navigator.bluetooth.requestDevice({acceptAllDevices:true,optionalServices:[SERVICE]});
  device.addEventListener('gattserverdisconnected',()=>{writeCh=null;setStatus('отключён',false);log('отключён');});
  const srv=await device.gatt.connect();
  let svc; try{svc=await srv.getPrimaryService(SERVICE);}catch(e){log('нет сервиса ae30, ищу любой');svc=(await srv.getPrimaryServices())[0];}
  try{writeCh=await svc.getCharacteristic(CH_WRITE);}catch(e){
    const cs=await svc.getCharacteristics(); writeCh=cs.find(c=>c.properties.writeWithoutResponse||c.properties.write);}
  setStatus('принтер: '+(device.name||'подключён'),true); log('ok '+(device.name||'')+' ch='+writeCh.uuid);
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
async function printCanvas(cv){
  if(!writeCh){await connectPrinter();}
  if(!writeCh)return;
  const rows=canvasToBits(cv),en=+$('energy').value,sp=+$('speed').value,feed=+$('feed').value;
  const out=[];
  out.push(pkt(CMD.quality,[0x32]));
  out.push(pkt(CMD.lattice,LAT_START));
  out.push(pkt(CMD.energy,[en&255,(en>>8)&255]));
  out.push(pkt(CMD.mode,[0x00]));
  out.push(pkt(CMD.speed,[sp]));
  for(const r of rows) out.push(pkt(CMD.bitmap,Array.from(r)));
  out.push(pkt(CMD.feed,[feed&255,(feed>>8)&255]));
  out.push(pkt(CMD.lattice,LAT_END));
  const total=out.reduce((a,b)=>a+b.length,0),buf=new Uint8Array(total);let o=0;for(const p of out){buf.set(p,o);o+=p.length;}
  log('печать '+rows.length+' строк, '+total+' байт'); await send(buf); log('отправлено');
}

// ---------- Камера ----------
const video=$('video'); let facing='user', stream=null, lastPhoto=null;
async function startCam(){
  if(stream) stream.getTracks().forEach(t=>t.stop());
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:facing,width:{ideal:1280}},audio:false});
    video.srcObject=stream;video.classList.toggle('mirror',facing==='user');}
  catch(e){log('камера: '+errText(e));}
}
$('btnFlip').onclick=()=>{facing=facing==='user'?'environment':'user';startCam();};



// ---------- Данные ----------
const WISH=window.WISH;
let parts=null, busy=false, lastEnding=null;
const choice=a=>a[Math.floor(Math.random()*a.length)];
function compose(name,ev,en){
  const pre=name?name+', пусть в 2027':'Пусть в 2027';
  return pre+' '+ev+(en.startsWith('под ')?' ':', ')+en+'.';
}

// ---------- Дизеринг ----------
function dither(src,w,h,contrast,bright){
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.drawImage(src,0,0,w,h);
  const id=x.getImageData(0,0,w,h),d=id.data,g=new Float32Array(w*h);
  for(let i=0;i<w*h;i++){let v=0.299*d[i*4]+0.587*d[i*4+1]+0.114*d[i*4+2];v=(v-128)*contrast+128+bright;g[i]=Math.max(0,Math.min(255,v));}
  for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){const i=y*w+xx,old=g[i],nw=old<128?0:255,e=old-nw;g[i]=nw;
    if(xx+1<w)g[i+1]+=e*7/16; if(y+1<h){if(xx>0)g[i+w-1]+=e*3/16;g[i+w]+=e*5/16;if(xx+1<w)g[i+w+1]+=e/16;}}
  for(let i=0;i<w*h;i++){d[i*4]=d[i*4+1]=d[i*4+2]=g[i];d[i*4+3]=255;}
  x.putImageData(id,0,0);return c;
}

function wrap(ctx,text,maxW){const words=text.split(' '),lines=[];let l='';for(const w of words){const t=l?l+' '+w:w;if(ctx.measureText(t).width>maxW&&l){lines.push(l);l=w;}else l=t;}if(l)lines.push(l);return lines;}



// ---------- Карточка ----------
const TREEBMP=['....#....','...###...','..#####..','...###...','..#####..','.#######.','..#####..','.#######.','#########','....#....','....#....'];
function render(){
  const photo=lastPhoto,title=$('title').value,org=$('org').value,name=$('name').value.trim();
  const text=parts?compose(name,parts.ev,parts.en):null;
  const cv=$('preview'),ctx=cv.getContext('2d');
  const M=12,pw=W-2*M,ph=Math.round(pw*2/3),SANS='Arial Black, Arial, Helvetica, sans-serif';
  cv.height=1600;ctx.fillStyle='#fff';ctx.fillRect(0,0,W,1600);ctx.textAlign='center';
  const bold=(t,x,y,col)=>{ctx.fillStyle=col||'#000';ctx.strokeStyle=col||'#000';ctx.lineWidth=1.2;ctx.strokeText(t,x,y);ctx.fillText(t,x,y);};
  const line=y=>{ctx.save();ctx.strokeStyle='#000';ctx.lineWidth=3;ctx.setLineDash([8,6]);ctx.beginPath();ctx.moveTo(M,y);ctx.lineTo(W-M,y);ctx.stroke();ctx.restore();};
  const fit=(t,max,min,x,y,wmax)=>{let fs=max;ctx.font='bold '+fs+'px '+SANS;while(ctx.measureText(t).width>wmax&&fs>min){fs--;ctx.font='bold '+fs+'px '+SANS;}bold(t,x,y+fs);return fs;};
  let y=10;
  const S=3,N=7,tw=9*S,gap=(W-2*M-N*tw)/(N-1);ctx.fillStyle='#000';
  for(let k=0;k<N;k++){const x0=Math.round(M+k*(tw+gap));TREEBMP.forEach((r,ry)=>{for(let rx=0;rx<9;rx++)if(r[rx]==='#')ctx.fillRect(x0+rx*S,y+ry*S,S,S);});}
  y+=TREEBMP.length*S+12;
  y+=fit(title,28,16,W/2,y,W-2*M)+10;
  y+=fit(org,15,10,W/2,y,W-2*M)+10;
  line(y);y+=12;
  if(photo){
    const sw=photo.videoWidth||photo.width,sh=photo.videoHeight||photo.height,s=Math.min(sw/pw,sh/ph);
    const c=document.createElement('canvas');c.width=pw;c.height=ph;
    c.getContext('2d').drawImage(photo,(sw-pw*s)/2,(sh-ph*s)/2,pw*s,ph*s,0,0,pw,ph);
    ctx.drawImage(dither(c,pw,ph,+$('contrast').value,+$('bright').value),M,y);
  }else{ctx.strokeStyle='#000';ctx.lineWidth=3;ctx.strokeRect(M+1,y+1,pw-2,ph-2);ctx.font='bold 22px '+SANS;bold('ТВОЁ ФОТО',W/2,y+ph/2+8);}
  y+=ph+14;
  if(text){
    ctx.fillStyle='#000';ctx.fillRect(M,y,W-2*M,32);
    ctx.font='bold 17px '+SANS;bold('ПОЖЕЛАНИЕ НА 2027',W/2,y+23,'#fff');y+=48;
    let fs=24,lines=[];
    for(;fs>=15;fs--){ctx.font='bold '+fs+'px '+SANS;lines=wrap(ctx,text,W-2*M);if(lines.length*(fs+8)<=300)break;}
    ctx.font='bold '+fs+'px '+SANS;
    for(const l of lines){bold(l,W/2,y+fs);y+=fs+8;}
    y+=6;
  }else{
    ctx.font='bold 19px '+SANS;
    for(const l of wrap(ctx,'Здесь появится пожелание от студкомиссии',W-2*M)){bold(l,W/2,y+19);y+=27;}
    y+=6;
  }
  const H=Math.min(1600,y+4),img=ctx.getImageData(0,0,W,H);cv.height=H;ctx.putImageData(img,0,0);
  const id=ctx.getImageData(0,0,W,H),d=id.data;
  for(let i=0;i<d.length;i+=4){const v=d[i]<200?0:255;d[i]=d[i+1]=d[i+2]=v;}
  ctx.putImageData(id,0,0);
}
['title','org','name','contrast','bright'].forEach(i=>$(i).addEventListener('input',render));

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
  lastPhoto=null;parts=null;resetReels();showView('cam');render();setActions([['СНЯТЬ ФОТО',shoot]]);
}
function nextGuest(){
  if(busy)return;
  $('name').value='';
  toCam();
}
function afterPhoto(src){
  $('still').src=src;parts=null;resetReels();render();showView('review');
  setActions([['ОК, КРУТИМ!',runSlots],['ПЕРЕСНЯТЬ',toCam]]);
}
async function countdown(){const s=+$('timer').value||0;for(let i=s;i>0;i--){$('count').textContent=i;window.sfx&&sfx('tick');await sleep(1000);}$('count').textContent='';}
function snap(){const c=document.createElement('canvas');c.width=video.videoWidth;c.height=video.videoHeight;
  const x=c.getContext('2d');if(facing==='user'){x.translate(c.width,0);x.scale(-1,1);}x.drawImage(video,0,0);return c;}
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
  try{await countdown();window.sfx&&sfx('shutter');lastPhoto=snap();busy=false;afterPhoto(lastPhoto.toDataURL('image/jpeg',0.9));}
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
async function runSlots(){
  if(busy)return;busy=true;setActions([]);
  let ok=false;
  try{
    if(!writeCh){try{await connectPrinter();}catch(e){log('принтер: '+errText(e));}}
    const th=choice(WISH.themes),ev=choice(th.events);
    let en;do{en=choice(WISH.endings);}while(en===lastEnding&&WISH.endings.length>1);lastEnding=en;
    showView('slots');resetReels();$('slot').classList.remove('pull');void $('slot').offsetWidth;$('slot').classList.add('pull');
    await Promise.all([
      spinReel($('r1'),WISH.themes.map(t=>t.name),th.name,1500),
      spinReel($('r2'),WISH.themes.flatMap(t=>t.events),ev,2500),
      spinReel($('r3'),WISH.endings,en,3500)
    ]);
    parts={ev,en};render();window.sfx&&sfx('fanfare');
    window.manReact&&manReact(th.name);
    await sleep(900);
    ok=true;
  }catch(e){
    log('ОШИБКА '+errText(e));alert('Ошибка: '+errText(e));
  }finally{
    busy=false;
  }
  if(ok){await printNow();}
  else{showView('review');setActions([['ОК, КРУТИМ!',runSlots],['ПЕРЕСНЯТЬ',toCam]]);}
}
async function printNow(){
  if(!writeCh){
    alert('Принтер не подключён. Нажми «ПРИНТЕР», потом «ПЕЧАТЬ ЕЩЁ РАЗ».');
    setActions([['ПЕЧАТЬ ЕЩЁ РАЗ',printNow],['СЛЕДУЮЩИЙ ГОСТЬ',nextGuest]]);return;
  }
  busy=true;setActions([['ПЕЧАТАЮ...',()=>{}]]);
  try{await printCanvas($('preview'));window.sfx&&sfx('done');}
  catch(e){log('ОШИБКА '+errText(e));alert('Ошибка печати: '+errText(e));}
  busy=false;
  setActions([['СЛЕДУЮЩИЙ ГОСТЬ',nextGuest],['ПЕЧАТЬ ЕЩЁ РАЗ',printNow]]);
}

// ---------- Обработчики ----------
$('btnPrinter').onclick=async()=>{log('нажато; bluetooth='+!!navigator.bluetooth);try{await connectPrinter();}catch(e){log('ОШИБКА '+errText(e));alert('Ошибка: '+errText(e));}};
$('name').addEventListener('keydown',e=>{if(e.key==='Enter')e.target.blur();});
$('file').onchange=e=>{const f=e.target.files[0];if(!f)return;const im=new Image();im.onload=()=>{lastPhoto=im;afterPhoto(im.src);};im.src=URL.createObjectURL(f);};
startCam();toCam();
