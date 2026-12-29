'use strict';
const $=i=>document.getElementById(i),W=1080,H=1920,FPS=30,DPR=3;
const st=t=>{$('status').textContent=t};
const VAL='https://valhalla1.openstreetmap.de/route',BRO='https://brouter.de/brouter';
const JENIS={mobil:'Mobil',motor:'Motor',bus:'Bus',kereta:'Kereta',kapal:'Kapal',pesawat:'Pesawat'},MAKSKAKI=8;
const asal={x:null},kaki=[{v:'mobil',x:null,teks:''}],opsi={panjang:'15',arah:'jalan'};
let R=null,putar=0,merekam=false,berkas=null;

// ---------- tempat (daftar sendiri, tidak dikirim ke mana pun) ----------
let T0=null;const bersih=s=>s.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const muatTempat=()=>T0??=fetch('data/tempat.txt').then(r=>{if(!r.ok)throw Error('data');return r.text()}).then(t=>t.split('\n').filter(Boolean).map(l=>{const[j,nama,ket,lon,lat]=l.split('|');return{j,nama,ket,lon:+lon,lat:+lat,b:bersih(nama)}})).catch(e=>{T0=null;throw e});
async function cari(q,v){const D=await muatTempat();q=bersih(q);if(!q)return[];const w=q.split(' '),o=[];
  const suka=v=='kereta'?'s':v=='pesawat'?'b':v=='kapal'?'p':'',bobot={k:0,r:.35,c:.6,b:.9,s:.95,p:1};
  for(const x of D){if(!w.every(k=>x.b.includes(k)))continue;const n=x.b==q?0:x.b.replace(/^(stasiun|bandara|pelabuhan) /,'')==q?.4:x.b.startsWith(q)?1.2:w.every(k=>(' '+x.b).includes(' '+k))?1.6:3.4;o.push([n+(x.j==suka?.25:bobot[x.j])+x.b.length*.004,x])}
  return o.sort((a,b)=>a[0]-b[0]).slice(0,6).map(a=>a[1])}
function pasangCari(inp,box,simpan,v){let no=0;inp.oninput=async()=>{simpan(null,inp.value);const n=++no;if(inp.value.trim().length<2){box.hidden=true;return}
    try{const L=await cari(inp.value,v());if(n!==no||document.activeElement!==inp)return;box.innerHTML='';for(const x of L){const b=document.createElement('button');b.type='button';b.textContent=x.nama;const s=document.createElement('small');s.textContent=x.ket;b.append(s);b.onpointerdown=e=>e.preventDefault();b.onclick=()=>{no++;simpan(x,x.nama);inp.value=x.nama;box.hidden=true};box.append(b)}box.hidden=!L.length}catch{box.hidden=true}};
  inp.onfocus=()=>muatTempat().catch(()=>{});inp.onblur=()=>setTimeout(()=>{if(document.activeElement!==inp)box.hidden=true},200)}
pasangCari($('asal'),$('sAsal'),(x)=>asal.x=x,()=>kaki[0].v);

// ---------- form ----------
$('arah').onclick=e=>{const b=e.target.closest('button');if(!b)return;opsi.arah=b.dataset.v;for(const x of $('arah').children)x.setAttribute('aria-pressed',x===b);berkas=null;$('bagi').hidden=true;$('simpan').textContent='Simpan video';if(R&&!merekam&&$('hasil').classList.contains('ada'))mainkan()};
$('panjang').onclick=e=>{const b=e.target.closest('button');if(!b)return;opsi.panjang=b.dataset.v;for(const x of $('panjang').children)x.setAttribute('aria-pressed',x===b)};
const darat=v=>v=='mobil'||v=='motor'||v=='bus',MAKSLEWAT=3;
function daftarKaki(){const box=$('kaki');box.innerHTML='';kaki.forEach((k,i)=>{const d=document.createElement('div');d.className='kk';
    const a=document.createElement('div');a.innerHTML='<span class="j" style="display:block;font-size:14px;color:var(--redup);margin-bottom:5px">'+(i?'Lanjut naik apa?':'Naik apa?')+'</span>';const p=document.createElement('div');p.className='pilih';for(const v in JENIS){const b=document.createElement('button');b.type='button';b.dataset.v=v;b.textContent=JENIS[v];b.setAttribute('aria-pressed',v==k.v);b.onclick=()=>{k.v=v;aturCek();lewat.hidden=!darat(v);for(const x of p.children)x.setAttribute('aria-pressed',x===b)};p.append(b)}a.append(p);
    const t=document.createElement('div');t.className='kolom';t.innerHTML=`<label class="j" for="ke${i}">Ke mana?</label><input type="text" id="ke${i}" maxlength="60"><div class="saran" hidden></div>`;const inp=t.querySelector('input'),sr=t.querySelector('.saran');inp.value=k.teks;inp.placeholder=i?'Kota, stasiun, bandara, atau pelabuhan':'Patebon';pasangCari(inp,sr,(x,s)=>{k.x=x;k.teks=s},()=>k.v);
    const lewat=document.createElement('div');lewat.className='lewat';lewat.hidden=!darat(k.v);k.lw=k.lw||[];(function isi(fokus){lewat.innerHTML='';k.lw.forEach((w,j)=>{const e=document.createElement('div');e.className='kolom';e.innerHTML='<label class="j" for="lw'+i+'_'+j+'">Lewat</label><input type="text" id="lw'+i+'_'+j+'" maxlength="60" placeholder="Contoh: Randudongkal"><div class="saran" hidden></div>';const n=e.querySelector('input'),b=e.querySelector('.saran');n.value=w.teks;pasangCari(n,b,(x,q)=>{w.x=x;w.teks=q},()=>k.v);const h=document.createElement('button');h.type='button';h.className='hps';h.textContent='Hapus';h.setAttribute('aria-label','Hapus lewat '+(j+1));h.onclick=()=>{k.lw.splice(j,1);isi()};lewat.append(e,h);if(fokus&&j==k.lw.length-1)setTimeout(()=>n.focus())});
      if(k.lw.length<MAKSLEWAT){const b=document.createElement('button');b.type='button';b.className='hps tl';b.textContent=k.lw.length?'+ Lewat kota lain':'+ Lewat kota tertentu (kalau rutemu beda)';b.onclick=()=>{k.lw.push({x:null,teks:''});isi(1)};lewat.append(b)}})();
    d.append(a,lewat,t);if(kaki.length>1){const h=document.createElement('button');h.type='button';h.className='hps';h.textContent='Hapus bagian ini';h.onclick=()=>{kaki.splice(i,1);daftarKaki()};d.append(h)}box.append(d)});$('lanjut').hidden=kaki.length>=MAKSKAKI;aturCek()}
// membuka Google Maps saja: waktunya dibaca lalu diketik sendiri oleh pengguna
$('cekg').onclick=async()=>{const w=window.open('','_blank');const k=kaki[0],q=$('asal').value.trim()||'Bandung',z=k.teks.trim()||(kaki.length>1?'':'Patebon');try{const a=asal.x||(await cari(q,k.v))[0],b=k.x||(await cari(z,k.v))[0];if(!a||!b)throw 0;const p=x=>x.lat+','+x.lon;const lw=[];if(darat(k.v))for(const y of k.lw||[])if(y.teks.trim()){const u=y.x||(await cari(y.teks,k.v))[0];if(u)lw.push(p(u))}w.location='https://www.google.com/maps/dir/?api=1&origin='+p(a)+'&destination='+p(b)+(lw.length?'&waypoints='+encodeURIComponent(lw.join('|')):'')+'&travelmode='+({motor:'two-wheeler',bus:'transit',kereta:'transit'}[k.v]||'driving')}catch{w&&w.close();st('Isi dulu asal dan tujuannya.')}};
function aturCek(){$('cekg').hidden=kaki.length>1||['kapal','pesawat'].includes(kaki[0].v)}
$('lanjut').onclick=()=>{kaki.push({v:'mobil',x:null,teks:''});daftarKaki();$('ke'+(kaki.length-1)).focus()};daftarKaki();

// ---------- foto ----------
const foto=[],MAKS=8,TAHAN=2.1;
async function gps(f){try{const d=new DataView(await f.slice(0,262144).arrayBuffer());if(d.getUint16(0)!=0xffd8)return null;let p=2;while(p<d.byteLength-4){const m=d.getUint16(p),l=d.getUint16(p+2);if(m==0xffe1&&d.getUint32(p+4)==0x45786966){const t=p+10,le=d.getUint16(t)==0x4949,g2=o=>d.getUint16(t+o,le),g4=o=>d.getUint32(t+o,le);let i=g4(4),q=0;for(let k=0;k<g2(i);k++)if(g2(i+2+k*12)==0x8825)q=g4(i+10+k*12);if(!q)return null;const v={};for(let k=0;k<g2(q);k++){const e=q+2+k*12,n=g2(e);if(n==1||n==3)v[n]=String.fromCharCode(d.getUint8(t+e+8));if(n==2||n==4){const o=g4(e+8);v[n]=[0,1,2].reduce((a,j)=>a+g4(o+j*8)/(g4(o+j*8+4)||1)/60**j,0)}}return v[2]&&v[4]?[v[4]*(v[3]=='W'?-1:1),v[2]*(v[1]=='S'?-1:1)]:null}p+=2+l}}catch{}return null}
$('tambah').onclick=()=>$('ambil').click();
$('ambil').onchange=async e=>{const F=[...e.target.files];e.target.value='';let gagal=0;for(const f of F){if(foto.length>=MAKS){st('Paling banyak '+MAKS+' foto.');break}
    try{const b=await createImageBitmap(f,{imageOrientation:'from-image'}),k=Math.min(1,1400/Math.max(b.width,b.height)),v=document.createElement('canvas');v.width=Math.round(b.width*k);v.height=Math.round(b.height*k);v.getContext('2d').drawImage(b,0,0,v.width,v.height);b.close();foto.push({g:v,ket:'',f:foto.length?1:0,ll:await gps(f),geser:false})}catch{gagal++}}
  if(foto.length>1&&foto.every(x=>!x.geser&&!x.ll))foto.forEach((x,i)=>x.f=i/(foto.length-1));if(gagal)st(gagal+' foto tidak bisa dibuka. Coba format JPG atau PNG.');tempelGps();daftarFoto();ubahFoto()};
function tempelGps(){if(!R)return;for(const x of foto)if(x.ll&&!x.geser){let b=1e9,m=0;R.titik.forEach((q,i)=>{const d=jarak(q,x.ll);if(d<b){b=d;m=i}});if(b<40)x.f=m/R.n}}
const posisi=f=>f<=0?'Di awal':f>=1?'Di tujuan':R?'km '+angka(kmDi(f)):Math.round(f*100)+'% jalan';
function daftarFoto(){const box=$('foto');box.innerHTML='';foto.forEach((x,i)=>{const d=document.createElement('div');d.className='ft';const t=document.createElement('canvas');t.width=t.height=152;const m=Math.min(x.g.width,x.g.height);t.getContext('2d').drawImage(x.g,(x.g.width-m)/2,(x.g.height-m)/2,m,m,0,0,152,152);
    const k=document.createElement('input');k.type='text';k.maxLength=34;k.value=x.ket;k.placeholder=i?'Keterangan foto':'Contoh: Masuk tol Buahbatu';k.setAttribute('aria-label','Keterangan foto '+(i+1));k.oninput=()=>{x.ket=k.value;ubahFoto(1)};
    const w=document.createElement('div');w.className='bw';const s=document.createElement('input');s.type='range';s.min=0;s.max=1000;s.value=x.f*1000;s.setAttribute('aria-label','Posisi foto '+(i+1)+' di perjalanan');const o=document.createElement('output');o.textContent=posisi(x.f);s.oninput=()=>{x.f=s.value/1000;x.geser=true;o.textContent=posisi(x.f);ubahFoto(1);if(R&&!merekam){cancelAnimationFrame(putar);intip(x.f)}};w.append(s,o);
    const h=document.createElement('button');h.type='button';h.className='hps';h.textContent='Hapus foto ini';h.onclick=()=>{foto.splice(i,1);daftarFoto();ubahFoto()};d.append(t,k,w,h);box.append(d)});$('tambah').textContent=foto.length?'Tambah foto lagi':'Tambah foto';$('tambah').hidden=foto.length>=MAKS}
function ubahFoto(){berkas=null;$('bagi').hidden=true;$('simpan').textContent='Simpan video';if(R)susunWaktu()}
// tabel waktu: kendaraan melambat, berhenti di tiap foto, lalu jalan lagi
function susunWaktu(){const balik=f=>{let a=0,b=1;for(let i=0;i<30;i++){const m=(a+b)/2;halus2(m)<f?a=m:b=m}return a},H=[...foto.map((x,i)=>({f:x.f,x,i,d:TAHAN})),...R.kaki.slice(1).map((k,i)=>({f:k.f0,ganti:i+1,i:-1,d:1.25}))].sort((a,b)=>a.f-b.f||(a.ganti?1:0)-(b.ganti?1:0)||a.i-b.i);
  R.D=R.D0+H.reduce((a,h)=>a+h.d,0);R.total=R.I+R.D+R.O;const N=Math.round(R.D*60),T=new Float64Array(N+1);let tl=0;for(const h of H){h.a=(h.f<=0?0:h.f>=1?R.D0:balik(h.f)*R.D0)+tl;h.tl=tl;tl+=h.d}
  R.foto=H.filter(h=>h.x);R.ganti=H.filter(h=>h.ganti);
  for(let i=0;i<=N;i++){const t=i/60;let g=0,d=null;for(const h of H){if(t<h.a)break;if(t<h.a+h.d){d=h.a-g;break}g+=h.d}T[i]=halus2((d??t-g)/R.D0)}
  const r=14,P=new Float64Array(N+1);for(let i=0;i<=N;i++){let q=0;for(let j=-r;j<=r;j++)q+=T[jepit(i+j,0,N)];P[i]=q/(2*r+1)}P[N]=1;R.P=P}
const maju=t=>{if(t<=R.I)return 0;const v=(t-R.I)*60,i=Math.floor(v),N=R.P.length-1;return i>=N?1:campur(R.P[i],R.P[i+1],v-i)};
function intip(f){let a=0,b=R.P.length-1;while(a<b){const m=(a+b)>>1;R.P[m]<f-1e-6?a=m+1:b=m}lukis(R.I+a/60+.001,1)}

// ---------- hitungan ----------
const rad=Math.PI/180;
function jarak(a,b){const u=(b[1]-a[1])*rad,v=(b[0]-a[0])*rad,h=Math.sin(u/2)**2+Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin(v/2)**2;return 12742*Math.asin(Math.sqrt(h))}
function dekode(s){let i=0,la=0,lo=0,o=[];while(i<s.length)for(const k of[0,1]){let b,sh=0,r=0;do{b=s.charCodeAt(i++)-63;r|=(b&31)<<sh;sh+=5}while(b>=32);const d=r&1?~(r>>1):r>>1;if(k){lo+=d;o.push([lo/1e6,la/1e6])}else la+=d}return o}
const jepit=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),halus=x=>{x=jepit(x);return x*x*x*(x*(x*6-15)+10)},campur=(a,b,k)=>a+(b-a)*k;
function sampel(line,n){const c=[0];for(let i=1;i<line.length;i++)c.push(c[i-1]+jarak(line[i-1],line[i]));const T=c.at(-1),o=[];let j=0;for(let i=0;i<=n;i++){const d=T*i/n;while(j<c.length-2&&c[j+1]<d)j++;const k=jepit((d-c[j])/((c[j+1]-c[j])||1));o.push([campur(line[j][0],line[j+1][0],k),campur(line[j][1],line[j+1][1],k)])}return[o,T]}
function rata(p,r){const n=p.length,o=[];for(let i=0;i<n;i++){let x=0,y=0,w=0;for(let j=-r;j<=r;j+=Math.max(1,Math.round(r/14))){const q=p[jepit(i+j,0,n-1)],g=Math.exp(-3*(j/r)**2);x+=q[0]*g;y+=q[1]*g;w+=g}o.push([x/w,y/w])}return o}
function busur(a,b,tinggi){const o=[],n=200,dx=b[0]-a[0],dy=b[1]-a[1];for(let i=0;i<=n;i++){const k=i/n,l=Math.sin(Math.PI*k)*tinggi;o.push([a[0]+dx*k-dy*l*Math.sign(dx||1),a[1]+dy*k+Math.abs(dx)*l])}return o}
const waktu=s=>{const m=Math.round(s/300)*5,h=Math.floor(m/60),d=Math.floor(h/24);return d?d+' hari '+h%24+' jam':h?h+' jam'+(m%60?' '+m%60+' menit':''):m+' menit'};
const angka=x=>Math.round(x).toLocaleString('id-ID');

async function ambil(u,o,n=2){for(let i=0;;i++){try{const r=await fetch(u,o);if(r.status>=500||r.status==429)throw Error('sibuk');return r}catch(e){if(i>=n)throw e;await new Promise(z=>setTimeout(z,900*(i+1)))}}}
async function ruteDarat(a,b,v,lw=[]){const minta=async c=>{const r=await ambil(VAL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({locations:[a,...lw,b].map((p,i,A)=>i&&i<A.length-1?{lat:p.lat,lon:p.lon,type:'via',radius:200}:{lat:p.lat,lon:p.lon}),costing:c,costing_options:c=='motorcycle'?{motorcycle:{use_highways:0,use_tolls:0}}:{},units:'kilometers',language:'id-ID'})});return r.ok?r.json():null};
  const j=(v=='motor'&&await minta('motorcycle'))||(v=='bus'&&await minta('bus'))||await minta('auto');if(!j)throw Error('rute:'+a.nama+' ke '+b.nama);return{line:j.trip.legs.flatMap(l=>dekode(l.shape)),km:j.trip.summary.length,dtk:j.trip.summary.time}}
async function ruteRel(a,b){const S=(await muatTempat()).filter(x=>x.j=='s'),dkt=p=>p.j=='s'?[p]:S.map(x=>[jarak([x.lon,x.lat],[p.lon,p.lat]),x]).sort((m,n)=>m[0]-n[0]).filter(m=>m[0]<45).slice(0,2).map(m=>m[1]);const A=dkt(a),B=dkt(b);
  for(const p of A)for(const q of B){if(p===q)continue;const r=await ambil(`${BRO}?lonlats=${p.lon},${p.lat}|${q.lon},${q.lat}&profile=rail&alternativeidx=0&format=geojson`,{},1).catch(()=>null);if(!r?.ok)continue;const f=(await r.json().catch(()=>null))?.features?.[0];if(!f)continue;const km=f.properties['track-length']/1000;return{line:f.geometry.coordinates.map(c=>[c[0],c[1]]),km,dtk:km/75*3600}}
  throw Error('rel:'+a.nama+' ke '+b.nama)}
let CONTOH=null;
async function satuKaki(a,b,v,lw){const siap=!lw.length&&CONTOH?.[a.nama+'|'+b.nama+'|'+v];if(siap)return{...siap};const l=jarak([a.lon,a.lat],[b.lon,b.lat]);if(l<1)throw Error('dekat');if(v=='pesawat')return{line:busur([a.lon,a.lat],[b.lon,b.lat],.12),km:l,dtk:l/750*3600+1500};if(v=='kapal')return{line:busur([a.lon,a.lat],[b.lon,b.lat],.05),km:l*1.05,dtk:l*1.05/28*3600};return v=='kereta'?ruteRel(a,b):ruteDarat(a,b,v,lw)}
async function namaKota(){const D=(await muatTempat()).filter(x=>x.j=='k'||x.j=='r'),o=[],pakai=new Set([R.a,R.b,...R.henti.map(h=>h.n)].map(pendek)),nk=R.kaki.length;
  for(const k of R.kaki)for(const w of k.lw||[]){let b=1e9,m=k.i0;for(let i=k.i0;i<=k.i1;i++){const d=jarak([w.lon,w.lat],R.titik[i]);if(d<b){b=d;m=i}}if(!pakai.has(pendek(w.nama))){pakai.add(pendek(w.nama));o.push({n:pendek(w.nama),f:m/R.n})}}
  for(const k of R.kaki){if(k.v=='pesawat'||k.v=='kapal')continue;const F=k.km<60?[]:k.km<200||nk>2?[.5]:nk>1?[.33,.67]:[.2,.4,.6,.8];for(const g of F){const f=campur(k.f0,k.f1,g),q=R.titik[Math.round(f*R.n)];let b=38,m=null;for(const x of D){if(Math.abs(x.lat-q[1])>.4)continue;const d=jarak([x.lon,x.lat],q);if(d<b){b=d;m=x}}if(m&&!pakai.has(m.nama)&&m.nama.length<18&&!o.some(z=>Math.abs(z.f-f)<.12)){pakai.add(m.nama);o.push({n:m.nama,f})}}}return o}
const pendek=s=>s.replace(/^(Bandara|Stasiun|Pelabuhan) /,'');
const kmDi=f=>{const v=f*R.n,i=Math.min(R.n-1,Math.floor(v));return campur(R.kmt[i],R.kmt[i+1],v-i)};
const kakiDi=m=>{let i=0;while(i<R.kaki.length-1&&m>=R.kaki[i+1].i0)i++;return i};

// ---------- peta ----------
const UBIN='https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg';
const map=new maplibregl.Map({container:'peta',pixelRatio:DPR,preserveDrawingBuffer:true,interactive:false,attributionControl:false,fadeDuration:0,maxTileCacheSize:900,maxPitch:60,center:[110,-7],zoom:5,
  style:{version:8,sources:{sat:{type:'raster',tiles:[UBIN],tileSize:128,maxzoom:13}},
  layers:[{id:'bg',type:'background',paint:{'background-color':'#0b2342'}},{id:'sat',type:'raster',source:'sat',paint:{'raster-fade-duration':0,'raster-saturation':.3,'raster-contrast':.06,'raster-brightness-min':.06}}]}});
const siapPeta=new Promise(r=>map.once('load',r));
const lengkap=ms=>new Promise(r=>{if(map.areTilesLoaded())return r();const t0=performance.now();(function cek(){map.redraw();if(map.areTilesLoaded()||performance.now()-t0>ms)r();else setTimeout(cek,25)})()});

// ---------- gambar ----------
const L=$('layar'),c=L.getContext('2d');
function teks(s,x,y,sz,w='#fff',b=800,al='center',maks=W-120){c.font=`${b} ${sz}px PJ,sans-serif`;const l=c.measureText(s).width;if(l>maks){sz*=maks/l;c.font=`${b} ${sz}px PJ,sans-serif`}c.textAlign=al;c.textBaseline='alphabetic';c.lineJoin='round';c.strokeStyle='rgba(4,12,28,.92)';c.lineWidth=sz*.2;c.strokeText(s,x,y);c.fillStyle=w;c.fillText(s,x,y);return Math.min(l,maks)}
const pop=x=>{if(x<=0)return 0;x=jepit(x);return 1+2.4*(x-1)**3+1.4*(x-1)**2};
const kotak=(x,y,w,h,r)=>{c.beginPath();c.roundRect(x,y,w,h,r)};
function roda(x,y,r){c.fillStyle='#14171f';c.beginPath();c.arc(x,y,r,0,7);c.fill();c.fillStyle='#c9ced8';c.beginPath();c.arc(x,y,r*.45,0,7);c.fill()}
const poli=(p,w)=>{c.beginPath();p.forEach(q=>c.lineTo(...q));c.closePath();c.fillStyle=w;c.fill()};
const KEND={
 mobil(){c.fillStyle='#ffc83d';kotak(-92,-62,184,44,16);c.fill();poli([[-64,-60],[-42,-98],[34,-98],[64,-60]],'#ffc83d');poli([[-52,-62],[-36,-90],[-6,-90],[-6,-62]],'#203a5e');poli([[2,-62],[2,-90],[30,-90],[50,-62]],'#203a5e');c.fillStyle='#fff6cf';c.fillRect(82,-52,10,13);c.fillStyle='#d9281e';c.fillRect(-92,-54,9,14);c.fillStyle='#8a5a2b';kotak(-40,-116,66,18,5);c.fill();roda(-52,-18,20);roda(52,-18,20)},
 bus(){c.fillStyle='#f7f3ea';kotak(-118,-116,236,100,14);c.fill();c.fillStyle='#ff3b30';c.fillRect(-118,-50,236,16);c.fillStyle='#203a5e';for(let i=0;i<5;i++){kotak(-106+i*38,-102,32,36,5);c.fill()}kotak(88,-102,26,52,5);c.fill();c.fillStyle='#fff6cf';c.fillRect(108,-46,10,14);roda(-70,-16,21);roda(68,-16,21)},
 motor(){roda(-46,-22,23);roda(48,-22,23);c.strokeStyle='#ff3b30';c.lineWidth=13;c.lineCap='round';c.lineJoin='round';c.beginPath();c.moveTo(-46,-24);c.lineTo(-8,-44);c.lineTo(28,-44);c.lineTo(48,-24);c.moveTo(28,-44);c.lineTo(34,-84);c.stroke();poli([[-56,-58],[6,-58],[12,-46],[-46,-46]],'#14171f');c.strokeStyle='#2e6bd6';c.lineWidth=24;c.beginPath();c.moveTo(-18,-68);c.lineTo(-10,-108);c.stroke();c.lineWidth=11;c.beginPath();c.moveTo(-8,-100);c.lineTo(32,-84);c.stroke();c.fillStyle='#ffc83d';c.beginPath();c.arc(-4,-136,21,0,7);c.fill();c.fillStyle='#203a5e';c.fillRect(4,-144,14,13);c.fillStyle='#8a5a2b';kotak(-66,-90,32,32,5);c.fill()},
 kereta(){for(const x of[-150,-46]){c.fillStyle='#f7f3ea';kotak(x-2,-92,98,72,8);c.fill();c.fillStyle='#ff3b30';c.fillRect(x-2,-46,98,11);c.fillStyle='#203a5e';for(let i=0;i<3;i++){kotak(x+7+i*29,-80,21,23,4);c.fill()}roda(x+20,-14,12);roda(x+74,-14,12)}c.fillStyle='#2e6bd6';c.beginPath();c.moveTo(58,-20);c.lineTo(58,-100);c.lineTo(116,-100);c.quadraticCurveTo(150,-92,158,-52);c.lineTo(160,-20);c.fill();c.fillStyle='#ffc83d';c.fillRect(58,-46,101,11);c.fillStyle='#d7ecff';c.beginPath();c.moveTo(112,-88);c.quadraticCurveTo(138,-84,145,-60);c.lineTo(112,-60);c.fill();roda(82,-14,12);roda(134,-14,12)},
 kapal(){c.fillStyle='#f7f3ea';kotak(-86,-104,142,40,8);c.fill();kotak(-62,-138,92,38,8);c.fill();c.fillStyle='#ff3b30';kotak(-30,-172,30,38,4);c.fill();c.fillStyle='#203a5e';for(let i=0;i<5;i++){c.beginPath();c.arc(-66+i*26,-84,8,0,7);c.fill()}for(let i=0;i<3;i++){kotak(-52+i*27,-128,19,17,3);c.fill()}poli([[-126,-66],[132,-66],[96,-4],[-104,-4]],'#2e6bd6');poli([[-112,-24],[107,-24],[96,-4],[-104,-4]],'#ff3b30');c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=7;c.lineCap='round';c.beginPath();for(let i=-5;i<6;i++){c.moveTo(i*26-10,4);c.quadraticCurveTo(i*26,-5,i*26+10,4)}c.stroke()},
 pesawat(){c.fillStyle='#f7f3ea';c.beginPath();c.moveTo(0,-96);c.bezierCurveTo(20,-76,18,-40,18,40);c.lineTo(10,84);c.lineTo(-10,84);c.lineTo(-18,40);c.bezierCurveTo(-18,-40,-20,-76,0,-96);c.fill();poli([[14,-28],[108,34],[108,54],[14,24]],'#d7deea');poli([[-14,-28],[-108,34],[-108,54],[-14,24]],'#d7deea');poli([[8,56],[42,82],[42,94],[-42,94],[-42,82],[-8,56]],'#ff3b30');c.fillStyle='#203a5e';c.beginPath();c.arc(0,-70,9,Math.PI,0);c.fill()}
};
// tampak atas, moncong menghadap ke atas; dipakai saat kendaraan diputar mengikuti jalan
const ATAS={
 mobil(){c.fillStyle='#14171f';for(const[x,y]of[[-45,-52],[33,-52],[-45,30],[33,30]]){kotak(x,y,12,28,5);c.fill()}c.fillStyle='#ffc83d';kotak(-40,-80,80,158,26);c.fill();c.fillStyle='#e9ad1c';kotak(-28,-34,56,74,12);c.fill();poli([[-31,-28],[31,-28],[24,-6],[-24,-6]],'#203a5e');poli([[-24,38],[24,38],[30,54],[-30,54]],'#203a5e');c.fillStyle='#8a5a2b';kotak(-19,2,38,28,5);c.fill();c.fillStyle='#fff6cf';kotak(-33,-79,16,9,4);c.fill();kotak(17,-79,16,9,4);c.fill();c.fillStyle='#d9281e';kotak(-33,69,16,8,3);c.fill();kotak(17,69,16,8,3);c.fill()},
 bus(){c.fillStyle='#14171f';for(const[x,y]of[[-49,-70],[37,-70],[-49,54],[37,54]]){kotak(x,y,12,32,5);c.fill()}c.fillStyle='#f7f3ea';kotak(-44,-112,88,226,18);c.fill();c.fillStyle='#ff3b30';c.fillRect(-44,-62,88,14);c.fillRect(-44,92,88,10);c.fillStyle='#203a5e';kotak(-37,-104,74,24,8);c.fill();c.fillStyle='#cfd6e2';kotak(-24,-30,48,42,8);c.fill();kotak(-24,32,48,42,8);c.fill();c.fillStyle='#fff6cf';kotak(-36,-113,16,7,3);c.fill();kotak(20,-113,16,7,3);c.fill()},
 motor(){c.fillStyle='#14171f';kotak(-8,-74,16,46,8);c.fill();kotak(-9,30,18,46,8);c.fill();c.fillStyle='#ff3b30';kotak(-14,-44,28,88,13);c.fill();c.strokeStyle='#c9ced8';c.lineWidth=8;c.lineCap='round';c.beginPath();c.moveTo(-34,-30);c.lineTo(34,-30);c.stroke();c.strokeStyle='#2e6bd6';c.lineWidth=15;c.beginPath();c.moveTo(-20,6);c.lineTo(-32,-26);c.moveTo(20,6);c.lineTo(32,-26);c.stroke();c.fillStyle='#2e6bd6';c.beginPath();c.ellipse(0,8,29,19,0,0,7);c.fill();c.fillStyle='#8a5a2b';kotak(-20,32,40,30,6);c.fill();c.fillStyle='#ffc83d';c.beginPath();c.arc(0,-4,20,0,7);c.fill();c.fillStyle='#203a5e';c.beginPath();c.arc(0,-6,19,Math.PI*1.2,Math.PI*1.8);c.fill()},
 kapal(){c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=7;c.lineCap='round';c.beginPath();c.moveTo(-40,104);c.quadraticCurveTo(-54,140,-72,162);c.moveTo(40,104);c.quadraticCurveTo(54,140,72,162);c.stroke();c.fillStyle='#2e6bd6';c.beginPath();c.moveTo(0,-140);c.bezierCurveTo(42,-104,52,-60,52,-10);c.lineTo(48,112);c.lineTo(-48,112);c.lineTo(-52,-10);c.bezierCurveTo(-52,-60,-42,-104,0,-140);c.fill();c.fillStyle='#d7b27a';c.beginPath();c.moveTo(0,-116);c.bezierCurveTo(30,-88,38,-54,38,-10);c.lineTo(36,100);c.lineTo(-36,100);c.lineTo(-38,-10);c.bezierCurveTo(-38,-54,-30,-88,0,-116);c.fill();c.fillStyle='#f7f3ea';kotak(-30,-44,60,118,9);c.fill();c.fillStyle='#203a5e';kotak(-24,-36,48,17,5);c.fill();c.fillStyle='#ff3b30';c.beginPath();c.arc(0,30,17,0,7);c.fill();c.fillStyle='#14171f';c.beginPath();c.arc(0,30,9,0,7);c.fill()},
 loko(){c.fillStyle='#2e6bd6';c.beginPath();c.moveTo(-32,56);c.lineTo(-32,-24);c.quadraticCurveTo(-28,-64,0,-68);c.quadraticCurveTo(28,-64,32,-24);c.lineTo(32,56);c.fill();c.fillStyle='#d7ecff';c.beginPath();c.moveTo(-23,-26);c.quadraticCurveTo(-18,-52,0,-55);c.quadraticCurveTo(18,-52,23,-26);c.fill();c.fillStyle='#ffc83d';c.fillRect(-32,-10,64,12);c.fillStyle='#1f4fa3';kotak(-18,12,36,32,6);c.fill()},
 gerbong(){c.fillStyle='#f7f3ea';kotak(-31,-52,62,104,9);c.fill();c.fillStyle='#ff3b30';c.fillRect(-31,-52,9,104);c.fillRect(22,-52,9,104);c.fillStyle='#cfd6e2';kotak(-13,-36,26,28,5);c.fill();kotak(-13,8,26,28,5);c.fill()}
};
function kamera(t){const{I,D,O,n}=R;const p=maju(t),i=p*n,q=R.kam[Math.round(jepit(i,0,n))];
  const zi=R.z[Math.round(jepit(i,0,n))],masuk=halus((t-.7)/(I-.55)),keluar=halus((t-I-D-.15)/(O*.52)),k=masuk*(1-keluar);
  const A=maplibregl.MercatorCoordinate.fromLngLat(R.luas.center),B=maplibregl.MercatorCoordinate.fromLngLat(q),e=k;
  const z=campur(R.luas.zoom,zi,e),w=e<=0?0:e>=1?1:(1-2**(-(z-R.luas.zoom)))/(1-2**(-(zi-R.luas.zoom))||1);
  return{center:new maplibregl.MercatorCoordinate(campur(A.x,B.x,w),campur(A.y,B.y,w)).toLngLat(),zoom:z,pitch:46*e,p,k}}
const halus2=x=>{x=jepit(x);const a=.08;return x<a?x*x/(2*a*(1-a)):x>1-a?1-(1-x)**2/(2*a*(1-a)):(x-a/2)/(1-a)};
const pr=q=>{const v=map.project(q);return[v.x*DPR,v.y*DPR]};
let label=[];
function pin(q,nama,w,k,besar=1,bawah=0){if(k<=0)return;const[x,y]=pr(q);if(x<-200||x>W+200||y<250||y>H+80)return;c.save();c.globalAlpha=jepit(k);c.fillStyle='rgba(4,12,28,.9)';c.beginPath();c.arc(x,y,17*besar,0,7);c.fill();c.fillStyle=w;c.beginPath();c.arc(x,y,11*besar,0,7);c.fill();
  const z=46*besar;c.font=`800 ${z}px PJ,sans-serif`;const l=c.measureText(nama).width,tx=jepit(x,l/2+30,W-l/2-30);
  for(const ty of bawah?[y+72*besar,y-34*besar]:[y-34*besar,y+72*besar]){const K=[tx-l/2-8,ty-z*.85,tx+l/2+8,ty+z*.25];if(label.some(b=>K[0]<b[2]&&K[2]>b[0]&&K[1]<b[3]&&K[3]>b[1]))continue;label.push(K);teks(nama,tx,ty,z,'#fff');break}c.restore()}
function lukis(t,diam){const K=kamera(t),{n,titik}=R;map.jumpTo({center:K.center,zoom:K.zoom,pitch:K.pitch});map.redraw();gambar(t,K,diam)}
function gambar(t,K,diam){const{n,titik}=R;
  c.fillStyle='#0b2342';c.fillRect(0,0,W,H);{const m=map.getCanvas();c.drawImage(m,0,0,W,H);c.globalCompositeOperation='screen';c.globalAlpha=.62;c.drawImage(m,0,0,W,H);c.globalCompositeOperation='source-over';c.globalAlpha=1}
  if(K.pitch>4){const g=c.createLinearGradient(0,0,0,560);g.addColorStop(0,`rgba(10,26,51,${.96*K.k})`);g.addColorStop(1,'rgba(10,26,51,0)');c.fillStyle=g;c.fillRect(0,0,W,560)}
  const g=c.createLinearGradient(0,0,0,520);g.addColorStop(0,'rgba(6,16,34,.86)');g.addColorStop(1,'rgba(6,16,34,0)');c.fillStyle=g;c.fillRect(0,0,W,520);
  const g2=c.createLinearGradient(0,H-420,0,H);g2.addColorStop(0,'rgba(6,16,34,0)');g2.addColorStop(1,'rgba(6,16,34,.88)');c.fillStyle=g2;c.fillRect(0,H-420,W,420);
  // garis rute
  const i=K.p*n,m=Math.floor(i),f=i-m,akhir=m<n?[campur(titik[m][0],titik[m+1][0],f),campur(titik[m][1],titik[m+1][1],f)]:titik[n];
  const jalur=(a,b,tambah)=>{c.beginPath();let px=1e9,py=1e9,mulai=1;for(let j=a;j<=b;j++){const q=pr(titik[j]);if(j<b&&Math.hypot(q[0]-px,q[1]-py)<2.5)continue;mulai?c.moveTo(...q):c.lineTo(...q);mulai=0;[px,py]=q}if(tambah)c.lineTo(...pr(tambah))};
  c.lineJoin=c.lineCap='round';jalur(m,n);c.setLineDash([3,17]);c.strokeStyle='rgba(255,255,255,.62)';c.lineWidth=6;c.stroke();c.setLineDash([]);
  if(i>0){jalur(0,m,akhir);c.strokeStyle='rgba(4,12,28,.75)';c.lineWidth=25;c.stroke();c.strokeStyle='#ff3b30';c.lineWidth=15;c.stroke();c.strokeStyle='rgba(255,190,180,.75)';c.lineWidth=4;c.stroke()}
  label=[];pin(titik[0],R.a,'#ffc83d',jepit((t-.35)/.3),1.1,1);pin(titik[n],R.b,'#ff3b30',jepit((t-.55)/.3),1.1,1);
  for(const q of R.henti)pin(titik[Math.round(q.f*n)],q.n,'#fff',Math.max(jepit((K.p-q.f+.05)/.03),jepit((t-.45)/.3)*jepit(1-K.k*2)),1,1);
  for(const q of R.kota)pin(titik[Math.round(q.f*n)],q.n,'#fff',jepit((K.p-q.f+.05)/.03)*jepit(K.k*3-1),.9,1);
  // kendaraan
  let mk=jepit((t-.6)/.35),kn=kakiDi(m);const gt=R.ganti.find(g=>t-R.I>=g.a&&t-R.I<=g.a+g.d);if(gt){const u=t-R.I-gt.a;kn=u<.3?gt.ganti-1:gt.ganti;mk=u<.3?1-u/.3:pop((u-.3)/.35)}
  if(mk>.01){const V=R.kaki[kn].v,ar=V=='pesawat'?25:12,k0=R.kaki[kn],[x,y]=pr(akhir),u=pr(titik[Math.max(k0.i0,m-ar)]),v=pr(titik[Math.min(k0.i1,m+ar)]),jl=!gt&&t>R.I&&t<R.I+R.D;c.save();c.translate(x,y);const s=(V=='pesawat'?1.25:1.2)*mk;
    if(V!='pesawat'&&opsi.arah=='jalan'){
      // titik sejauh d piksel di depan (atau di belakang) kendaraan; di luar ujung jalur diteruskan lurus
      const M=k0.ml,e0=jepit(i-k0.i0,0,M.length-1),j0=Math.floor(e0),j1=Math.min(j0+1,M.length-1),dasar=pr([campur(M[j0][0],M[j1][0],e0-j0),campur(M[j0][1],M[j1][1],e0-j0)]);
      const geser=d=>{const w=d<0?-1:1;let sisa=Math.abs(d),q=dasar;for(let j=d<0?j0:j1;j>=0&&j<M.length;j+=w){const e=pr(M[j]),l=Math.hypot(e[0]-q[0],e[1]-q[1]);if(l>=sisa)return{q:[q[0]+(e[0]-q[0])*sisa/l,q[1]+(e[1]-q[1])*sisa/l],sisa:0};sisa-=l;q=e}return{q,sisa}};
      const P=geser(-95).q,Q=geser(95).q,pl=Math.hypot(Q[0]-P[0],Q[1]-P[1])||1,hd=[(Q[0]-P[0])/pl,(Q[1]-P[1])/pl];c.translate(-x,-y);
      const ujung=d=>{const e=geser(d),w=e.sisa*Math.sign(d);return[e.q[0]+hd[0]*w,e.q[1]+hd[1]*w]};
      const taruh=(o,q,an,k)=>{c.save();c.translate(q[0]+7,q[1]+10);c.rotate(an);c.scale(s*k,s*k);c.fillStyle='rgba(0,0,0,.3)';kotak(...({kapal:[-50,-120,100,232,46],bus:[-44,-112,88,226,18],loko:[-32,-62,64,118,18],gerbong:[-31,-52,62,104,9],motor:[-22,-72,44,146,18]}[o]||[-40,-80,80,158,26]));c.fill();c.restore();c.save();c.translate(...q);c.rotate(an);c.scale(s*k,s*k);ATAS[o]();c.restore()};
      if(V=='kereta')for(const[o,d]of[['gerbong',-216],['gerbong',-106],['loko',8]]){const p1=ujung((d-52)*s*.92),p2=ujung((d+52)*s*.92);taruh(o,[(p1[0]+p2[0])/2,(p1[1]+p2[1])/2],Math.atan2(p2[1]-p1[1],p2[0]-p1[0])+Math.PI/2,.92)}
      else taruh(V,[x,y],Math.atan2(hd[1],hd[0])+Math.PI/2+(V=='kapal'?.03*Math.sin(t*3):0),V=='motor'?1.05:.92)}
    else if(V!='pesawat'){c.fillStyle=V=='kapal'?'rgba(255,255,255,.35)':'rgba(0,0,0,.32)';c.beginPath();c.ellipse(0,4,(V=='kereta'?165:V=='kapal'?135:110)*s,17*s,0,0,7);c.fill();c.scale(R.kiri(jepit(m,k0.i0,k0.i1-1))?-s:s,s);if(V=='kapal')c.rotate(.035*Math.sin(t*3));else if(jl)c.translate(0,-3*Math.abs(Math.sin(t*17)));KEND[V]()}
    else{const an=Math.atan2(v[1]-u[1],v[0]-u[0])+Math.PI/2;c.save();c.translate(26,60);c.globalAlpha=.3;c.rotate(an);c.scale(s*.8,s*.8);KEND.pesawat();c.restore();c.rotate(an);c.scale(s,s);KEND.pesawat()}c.restore()}
  if(gt&&!diam){const u=t-R.I-gt.a,k=Math.min(pop((u-.25)/.3),halus((gt.d-u)/.2));if(k>.01){const s='Lanjut naik '+R.kaki[gt.ganti].v;c.save();c.translate(W/2,1190);c.scale(k,k);c.font='800 58px PJ,sans-serif';const l=c.measureText(s).width;c.fillStyle='#ffc83d';kotak(-l/2-48,-58,l+96,116,58);c.fill();c.fillStyle='#1b1503';c.textAlign='center';c.textBaseline='middle';c.fillText(s,0,4);c.restore()}}
  // judul
  const jt=halus(t/.45);c.save();c.globalAlpha=jt;c.translate(0,-40*(1-jt));teks(pendek(R.a)+' - '+pendek(R.b),W/2,205,92,'#ffc83d');teks(R.lama,W/2,290,56,'#fff');c.restore();
  // foto: kartu besar saat berhenti, lalu jadi bulatan kecil di peta
  const kf=1-K.k;if(kf>0&&t>R.I+R.D){let px=-1e9,tingkat=0;R.foto.forEach((o,j)=>{const a=pop((t-R.I-R.D-.55-j*.12)/.3);if(a<=0)return;const[x0,y]=pr(titik[Math.round(o.x.f*n)]),x=jepit(x0,95,W-95);tingkat=Math.abs(x-px)<150?tingkat+1:0;px=x;const yy=y-165-tingkat*150;c.save();c.strokeStyle='#fff';c.lineWidth=6;c.beginPath();c.moveTo(x0,y);c.lineTo(x,yy+50);c.stroke();c.translate(x,yy);c.scale(a,a);c.beginPath();c.arc(0,0,72,0,7);c.fillStyle='#fff';c.fill();c.beginPath();c.arc(0,0,64,0,7);c.clip();const g=o.x.g,m=Math.min(g.width,g.height);c.drawImage(g,(g.width-m)/2,(g.height-m)/2,m,m,-64,-64,128,128);c.restore()})}
  let tutup=0;if(!diam)for(const o of R.foto){const u=t-R.I-o.a;if(u<0||u>TAHAN)continue;const k=Math.min(pop(u/.34),halus((TAHAN-u)/.26));if(k<=.01)continue;tutup=Math.max(tutup,jepit(k));const g=o.x.g,as=jepit(g.width/g.height,.78,2),sw=Math.min(g.width,g.height*as),sh=Math.min(g.height,g.width/as),sk=Math.min(820/sw,560/sh),w=sw*sk,h=sh*sk,kb=o.x.ket?96:22,[vx,vy]=pr(akhir),y0=Math.min(vy+70,1010);
    c.save();c.translate(vx+(W/2-vx)*k,y0);c.scale(k,k);c.rotate(-.022*(R.foto.indexOf(o)%2?-1:1));c.shadowColor='rgba(0,0,0,.5)';c.shadowBlur=40;c.shadowOffsetY=14;c.fillStyle='#fdfaf3';c.beginPath();c.moveTo(-34,48);c.lineTo(0,0);c.lineTo(34,48);c.fill();kotak(-w/2-22,44,w+44,h+22+kb,16);c.fill();c.shadowColor='transparent';
    c.save();kotak(-w/2,66,w,h,8);c.clip();const zz=1+.05*u/TAHAN;c.drawImage(g,(g.width-sw)/2,(g.height-sh)/2,sw,sh,-w/2*zz,66+h/2-h/2*zz,w*zz,h*zz);c.restore();
    if(o.x.ket){let z=50;c.font=`800 ${z}px PJ,sans-serif`;const l=c.measureText(o.x.ket).width;if(l>w)z*=w/l;c.font=`800 ${z}px PJ,sans-serif`;c.fillStyle='#13213a';c.textAlign='center';c.textBaseline='middle';c.fillText(o.x.ket,0,66+h+50)}c.restore()}
  // penghitung jarak dan ringkasan
  const ak=halus((t-R.I-R.D-.5)/.7);
  if(ak<1){c.save();c.globalAlpha=jepit((t-R.I+.2)/.3)*(1-ak)*(1-tutup);teks(angka(kmDi(K.p))+' km',W/2,H-205,104,'#fff');const bw=640;c.fillStyle='rgba(255,255,255,.25)';kotak(W/2-bw/2,H-170,bw,10,5);c.fill();c.fillStyle='#ff3b30';kotak(W/2-bw/2,H-170,Math.max(10,bw*K.p),10,5);c.fill();c.restore()}
  if(ak>0){c.save();c.globalAlpha=ak;c.translate(0,60*(1-ak));c.fillStyle='rgba(10,26,51,.93)';kotak(110,H-500,W-220,310,40);c.fill();c.fillStyle='#ff3b30';kotak(W/2-45,H-468,90,9,5);c.fill();teks('Sampai!',W/2,H-375,80,'#ffc83d');teks(angka(R.km)+' km',W/2,H-292,66,'#fff');teks('naik '+R.kaki.map(k=>k.v).join(' + '),W/2,H-226,44,'#c8d4e8',600,'center',W-320);c.restore()}
  c.save();c.globalAlpha=.92;teks('lintasin.pages.dev',W/2,H-104,42,'#fff');c.globalAlpha=.8;c.font='600 19px PJ,sans-serif';c.textAlign='center';c.fillStyle='#dbe4f2';c.fillText('Sentinel-2 cloudless - s2maps.eu by EOX (Copernicus Sentinel 2016 & 2017) · Rute © OpenStreetMap',W/2,H-60);c.restore();
}

// ---------- alur ----------
async function pastikan(o,q,v){if(o.x)return o.x;const x=(await cari(q,v))[0];if(!x)throw Error('tempat:'+q);return o.x=x}
async function siapkan(){const ia=$('asal');if(!ia.value.trim())ia.value='Bandung';const P=[await pastikan(asal,ia.value,kaki[0].v)];
  for(let i=0;i<kaki.length;i++){const k=kaki[i],el=$('ke'+i);if(!k.teks.trim()){if(kaki.length>1)throw Error('kosong');k.teks=el.value='Patebon'}P.push(await pastikan(k,k.teks,k.v))}
  const K=[];for(let i=0;i<kaki.length;i++){const lw=[];if(darat(kaki[i].v))for(const w of kaki[i].lw||[])if(w.teks.trim())lw.push(await pastikan(w,w.teks,kaki[i].v));st('Mencari jalur '+JENIS[kaki[i].v].toLowerCase()+' '+P[i].nama+' ke '+P[i+1].nama+'...');K.push({v:kaki[i].v,lw,...await satuKaki(P[i],P[i+1],kaki[i].v,lw)})}
  // jatah waktu tiap bagian tidak ikut jarak mentah, supaya penerbangan jauh tidak memakan seluruh video
  const n=1500,km=K.reduce((a,k)=>a+k.km,0),bw=K.map(k=>Math.max(k.km**.55,.16*K.reduce((a,x)=>a+x.km**.55,0))),jb=bw.reduce((a,b)=>a+b,0);let titik=[],kmt=[],i0=0,km0=0;
  K.forEach((k,q)=>{const m=q==K.length-1?n-i0:Math.round(n*bw[q]/jb),[t]=sampel(k.line,m);const h=rata(t,3);h[0]=t[0];h[m]=t[m];if(q)titik.pop(),kmt.pop();for(let i=0;i<=m;i++){titik.push(h[i]);kmt.push(km0+k.km*i/m)}k.i0=i0;k.f0=i0/n;i0+=m;k.i1=i0;k.f1=i0/n;km0+=k.km});
  const lat=titik[0][1],zk=k=>Math.log2(78271.5*Math.cos(lat*rad)*360/(jepit(k.km*(K.length>1?.34:.23),8,600)*1000));
  R={a:P[0].nama,b:P.at(-1).nama,henti:P.slice(1,-1).map((p,i)=>({n:p.nama,f:K[i].f1})),kaki:K,km,n,titik,kmt,kam:rata(titik,110),I:2,D0:+opsi.panjang-4.6,O:2.6,lama:$('lama').value.trim()||'± '+waktu(K.reduce((a,k)=>a+k.dtk,0)),kota:[]};
  R.kota=await namaKota();
  // jalur yang dihaluskan per bagian, supaya arah kendaraan tidak bergetar di tikungan kecil
  for(const k of K){const t=titik.slice(k.i0,k.i1+1);k.ml=rata(t,Math.max(2,Math.min(26,Math.round(t.length*.05))));k.ml[0]=t[0];k.ml[t.length-1]=t.at(-1)}
  // arah hadap kendaraan: hanya berbalik kalau rutenya sungguh-sungguh memutar arah, bukan di tiap tikungan
  const kr=new Array(n+1);for(const k of K){const X=i=>titik[i][0],a=k.i0,b=k.i1;let lo=a,hi=a;for(let i=a;i<=b;i++){if(X(i)<X(lo))lo=i;if(X(i)>X(hi))hi=i}const Y=titik.slice(a,b+1).map(p=>p[1]),T=X(hi)-X(lo)<(Math.max(...Y)-Math.min(...Y))*.45?1e9:Math.max((X(hi)-X(lo))*.22,k.km*.05/111);let ar=0,u=a,mulai=a,mn=a,mx=a;const isi=(p,q,w)=>{for(let i=p;i<=q;i++)kr[i]=w<0};
    for(let i=a;i<=b;i++){if(!ar){if(X(i)<X(mn))mn=i;if(X(i)>X(mx))mx=i;if(X(i)-X(mn)>T){ar=1;u=i}else if(X(mx)-X(i)>T){ar=-1;u=i}}else if((X(i)-X(u))*ar>0)u=i;else if((X(u)-X(i))*ar>T){isi(mulai,u,ar);mulai=u;ar=-ar;u=i}}isi(mulai,b,ar||(X(b)<X(a)?-1:1))}R.kiri=m=>kr[jepit(m,0,n)];
  const bb=titik.reduce((q,p)=>q.extend(p),new maplibregl.LngLatBounds(titik[0],titik[0]));map.jumpTo({pitch:0,bearing:0});const u=map.cameraForBounds(bb,{padding:{top:140,bottom:190,left:48,right:48},maxZoom:12});R.luas={center:maplibregl.LngLat.convert(u.center),zoom:u.zoom};
  R.z=rata(titik.map((_,i)=>[Math.max(u.zoom+.35,zk(K[kakiDi(i)])),0]),130).map(q=>q[0]);tempelGps();susunWaktu();daftarFoto()}
// ubin peta diambil banyak sekaligus ke cache browser dulu, baru digambar berurutan
async function muatPeta(){const N=26,U=new Set(),pindah=i=>{const K=kamera(R.total*i/N);map.jumpTo({center:K.center,zoom:K.zoom,pitch:K.pitch})};
  try{for(let i=0;i<=N*2;i++){pindah(i/2);for(const t of map.transform.coveringTiles({tileSize:128,minzoom:0,maxzoom:13,roundZoom:true})){const{z,x,y}=t.canonical;U.add(UBIN.replace('{z}',z).replace('{y}',y).replace('{x}',x))}}
    const A=[...U];let n=0,k=0;const kerja=async()=>{while(k<A.length){const u=A[k++];try{await(await fetch(u,{signal:AbortSignal.timeout(9000)})).arrayBuffer()}catch{}st('Memuat peta '+Math.round(++n/A.length*80)+'%')}};await Promise.all(Array.from({length:12},kerja))}catch(e){console.warn(e)}
  for(let i=0;i<=N;i++){pindah(i);map.redraw();await lengkap(6000);st('Memuat peta '+(80+Math.round(i/N*20))+'%')}}
function mainkan(){cancelAnimationFrame(putar);const t0=performance.now();(function f(){const t=Math.min((performance.now()-t0)/1000,R.total-.01);lukis(t);if(t<R.total-.02&&!merekam)putar=requestAnimationFrame(f)})()}
$('form').onsubmit=async e=>{e.preventDefault();if(merekam)return;document.activeElement?.blur();document.querySelectorAll('.saran').forEach(x=>x.hidden=true);const b=$('buat');b.disabled=true;berkas=null;$('bagi').hidden=true;$('simpan').textContent='Simpan video';cancelAnimationFrame(putar);
  try{st('Mencari tempat...');await Promise.all([siapPeta,document.fonts.load('800 40px PJ'),document.fonts.load('600 20px PJ')]);await siapkan();await muatPeta();$('hasil').classList.add('ada');st('');mainkan();$('layar').scrollIntoView({behavior:'smooth',block:'center'})}
  catch(x){const[a,b]=String(x.message).split(':');st(a=='tempat'?'"'+b+'" tidak ada di daftar. Coba tulis nama kota atau kecamatannya.':a=='dekat'?'Dua tempat ini terlalu dekat. Pilih tempat yang lebih jauh.':a=='kosong'?'Masih ada tujuan yang kosong. Isi atau hapus bagiannya.':a=='rute'?'Belum ada jalan dari '+b+'. Coba kapal atau pesawat untuk bagian itu.':a=='rel'?'Jalur kereta '+b+' tidak ditemukan. Coba pilih nama stasiunnya.':'Peta atau rute gagal dimuat. Cek internet, lalu coba lagi.');console.error(x)}
  b.disabled=false};
$('ulang').onclick=()=>{if(!merekam&&R)mainkan()};

async function rekam(kabar){const cfgs=['avc1.640028','avc1.4d0028','avc1.420028'].map(codec=>({codec,width:W,height:H,bitrate:9e6,framerate:FPS,latencyMode:'quality',avc:{format:'avc'}}));let cfg;
  if(!('VideoEncoder'in window))throw Error('codec');for(const x of cfgs)if((await VideoEncoder.isConfigSupported(x).catch(()=>({}))).supported){cfg=x;break}if(!cfg)throw Error('codec');
  const target=new Mp4Muxer.ArrayBufferTarget(),mux=new Mp4Muxer.Muxer({target,video:{codec:'avc',width:W,height:H,frameRate:FPS},fastStart:'in-memory'});let salah;
  const enc=new VideoEncoder({output:(k,m)=>mux.addVideoChunk(k,m),error:e=>salah=e});enc.configure(cfg);
  const N=Math.round(R.total*FPS);for(let i=0;i<N;i++){if(salah)throw salah;const t=i/FPS,K=kamera(t);map.jumpTo({center:K.center,zoom:K.zoom,pitch:K.pitch});map.redraw();if(!map.areTilesLoaded()){await lengkap(4000);map.redraw()}gambar(t,K);
    const v=new VideoFrame(L,{timestamp:Math.round(i*1e6/FPS),duration:Math.round(1e6/FPS)});enc.encode(v,{keyFrame:i%60==0});v.close();while(enc.encodeQueueSize>4)await new Promise(r=>setTimeout(r,4));if(i%6==0){kabar(i/N);await new Promise(r=>setTimeout(r))}}
  await enc.flush();mux.finalize();return new Blob([target.buffer],{type:'video/mp4'})}
const namaBerkas=()=>('lintasin-'+R.a+'-'+R.b).toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.mp4';
function unduh(){const a=document.createElement('a');a.href=URL.createObjectURL(berkas);a.download=namaBerkas();document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}
$('simpan').onclick=async()=>{if(!R||merekam)return;if(berkas)return unduh();merekam=true;cancelAnimationFrame(putar);const b=$('simpan');b.disabled=$('buat').disabled=true;
  try{berkas=await rekam(p=>b.textContent='Membuat video '+Math.round(p*100)+'%');b.textContent='Simpan lagi';unduh();st('Videonya tersimpan di folder Download.');const f=new File([berkas],namaBerkas(),{type:'video/mp4'});$('bagi').hidden=!(navigator.canShare&&navigator.canShare({files:[f]}))}
  catch(x){console.error(x);b.textContent='Simpan video';st(x.message=='codec'?'Browser ini belum bisa membuat video. Coba buka di Chrome terbaru.':'Video gagal dibuat. Tutup aplikasi lain, lalu coba lagi.')}
  merekam=false;b.disabled=$('buat').disabled=false};
$('bagi').onclick=()=>navigator.share({files:[new File([berkas],namaBerkas(),{type:'video/mp4'})],text:'Dibuat di https://lintasin.pages.dev'}).catch(()=>{});

// contoh sekali tekan; rutenya sudah disimpan supaya cepat dan tidak bergantung pada layanan rute
$('contoh').onclick=()=>{if(merekam)return;$('cuplik').hidden=false;$('contoh').hidden=true;const v=$('vid');v.play().catch(()=>{v.controls=true});v.scrollIntoView({behavior:'smooth',block:'center'})};
const tutupCuplik=()=>{$('vid').pause();$('cuplik').hidden=true;$('contoh').hidden=false};
$('mulai').onclick=()=>{tutupCuplik();$('asal').scrollIntoView({behavior:'smooth',block:'center'});$('asal').focus({preventScroll:true})};
$('ubah').onclick=async()=>{if(merekam||$('buat').disabled)return;tutupCuplik();const b=$('contoh');b.disabled=true;st('Menyiapkan contoh...');
  try{const[D,C]=await Promise.all([muatTempat(),CONTOH||fetch('data/contoh.json').then(r=>{if(!r.ok)throw Error('data');return r.json()})]);CONTOH=C;
    const c=(n,k)=>{const x=D.find(x=>x.nama==n&&(!k||x.ket.startsWith(k)));if(!x)throw Error('data');return x};
    const P=[['kereta',c('Stasiun Ketapang','Banyuwangi')],...[['kapal','Gilimanuk'],['bus','Padangbai'],['kapal','Lembar'],['bus','Kayangan'],['kapal','Poto Tano'],['bus','Sape'],['kapal','Labuan Bajo']].map(([v,n])=>[v,c('Pelabuhan '+n)])];
    asal.x=c('Stasiun Pasar Senen');$('asal').value=asal.x.nama;kaki.splice(0,kaki.length,...P.map(([v,x])=>({v,x,teks:x.nama})));$('lama').value='';foto.length=0;daftarFoto();daftarKaki();$('status').scrollIntoView({block:'center'});await $('form').onsubmit(new Event('submit',{cancelable:true}));$('sendiri').hidden=false}
  catch(e){console.error(e);st('Contohnya gagal dimuat. Cek internet, lalu coba lagi.')}b.disabled=false};
$('sendiri').onclick=()=>{if(merekam)return;cancelAnimationFrame(putar);R=null;berkas=null;$('hasil').classList.remove('ada');$('sendiri').hidden=true;asal.x=null;$('asal').value='';kaki.splice(0,kaki.length,{v:'mobil',x:null,teks:''});$('lama').value='';foto.length=0;daftarFoto();daftarKaki();st('');scrollTo({top:0,behavior:'smooth'});$('asal').focus({preventScroll:true})};

// pasang ke layar HP
let pasang;const tp=document.getElementById('pasang');
addEventListener('beforeinstallprompt',e=>{e.preventDefault();pasang=e;if(tp)tp.hidden=false});
addEventListener('appinstalled',()=>{if(tp)tp.hidden=true});
if(tp)tp.onclick=async()=>{if(!pasang)return;pasang.prompt();await pasang.userChoice;pasang=null;tp.hidden=true};
