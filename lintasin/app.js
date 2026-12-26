'use strict';
const $=i=>document.getElementById(i),W=1080,H=1920,FPS=30,DPR=3;
const st=t=>{$('status').textContent=t};
const VAL='https://valhalla1.openstreetmap.de/route',PHO='https://photon.komoot.io';
const pilih={asal:null,tujuan:null},opsi={kendaraan:'mobil',panjang:'15'};
let R=null,putar=0,merekam=false,berkas=null;

// ---------- form ----------
for(const g of['kendaraan','panjang'])$(g).onclick=e=>{const b=e.target.closest('button');if(!b)return;opsi[g]=b.dataset.v;for(const x of $(g).children)x.setAttribute('aria-pressed',x===b)};
const URUT={city:0,town:1,island:1,aerodrome:2,station:2,municipality:2,county:2,administrative:2,suburb:3,village:4,hamlet:6};
async function cari(q){const r=await fetch(PHO+'/api/?limit=10&bbox=94,-11.5,141.5,6.5&q='+encodeURIComponent(q));if(!r.ok)throw Error('cari');
  const L=(await r.json()).features.map((f,i)=>{const p=f.properties;return{nama:p.name||p.street||q,ket:[p.type=='house'?p.city:'',p.county,p.state].filter((x,k,a)=>x&&x!==p.name&&a.indexOf(x)==k).join(', '),lon:f.geometry.coordinates[0],lat:f.geometry.coordinates[1],u:(['place','boundary','aeroway','railway'].includes(p.osm_key)?URUT[p.osm_value]??5:8)+i*.15}}).sort((a,b)=>a.u-b.u);
  const o=[];for(const x of L)if(!o.some(y=>y.nama==x.nama&&jarak([x.lon,x.lat],[y.lon,y.lat])<12))o.push(x);return o.slice(0,5)}
for(const k of['asal','tujuan']){const inp=$(k),box=$('s'+k[0].toUpperCase()+k.slice(1));let tm,no=0;
  inp.oninput=()=>{pilih[k]=null;clearTimeout(tm);const q=inp.value.trim(),n=++no;if(q.length<3){box.hidden=true;return}
    tm=setTimeout(async()=>{try{const L=await cari(q);if(n!==no||document.activeElement!==inp)return;box.innerHTML='';for(const x of L){const b=document.createElement('button');b.type='button';b.textContent=x.nama;const s=document.createElement('small');s.textContent=x.ket;b.append(s);b.onpointerdown=e=>e.preventDefault();b.onclick=()=>{no++;pilih[k]=x;inp.value=x.nama;box.hidden=true};box.append(b)}box.hidden=!L.length}catch{box.hidden=true}},350)};
  inp.onblur=()=>setTimeout(()=>box.hidden=true,200)}

// ---------- foto ----------
const foto=[],MAKS=8,TAHAN=2.1;
async function gps(f){try{const d=new DataView(await f.slice(0,262144).arrayBuffer());if(d.getUint16(0)!=0xffd8)return null;let p=2;while(p<d.byteLength-4){const m=d.getUint16(p),l=d.getUint16(p+2);if(m==0xffe1&&d.getUint32(p+4)==0x45786966){const t=p+10,le=d.getUint16(t)==0x4949,g2=o=>d.getUint16(t+o,le),g4=o=>d.getUint32(t+o,le);let i=g4(4),q=0;for(let k=0;k<g2(i);k++)if(g2(i+2+k*12)==0x8825)q=g4(i+10+k*12);if(!q)return null;const v={};for(let k=0;k<g2(q);k++){const e=q+2+k*12,n=g2(e);if(n==1||n==3)v[n]=String.fromCharCode(d.getUint8(t+e+8));if(n==2||n==4){const o=g4(e+8);v[n]=[0,1,2].reduce((a,j)=>a+g4(o+j*8)/(g4(o+j*8+4)||1)/60**j,0)}}return v[2]&&v[4]?[v[4]*(v[3]=='W'?-1:1),v[2]*(v[1]=='S'?-1:1)]:null}p+=2+l}}catch{}return null}
$('tambah').onclick=()=>$('ambil').click();
$('ambil').onchange=async e=>{const F=[...e.target.files];e.target.value='';let gagal=0;for(const f of F){if(foto.length>=MAKS){st('Paling banyak '+MAKS+' foto.');break}
    try{const b=await createImageBitmap(f,{imageOrientation:'from-image'}),k=Math.min(1,1400/Math.max(b.width,b.height)),v=document.createElement('canvas');v.width=Math.round(b.width*k);v.height=Math.round(b.height*k);v.getContext('2d').drawImage(b,0,0,v.width,v.height);b.close();foto.push({g:v,ket:'',f:foto.length?1:0,ll:await gps(f),geser:false})}catch{gagal++}}
  if(foto.length>1&&foto.every(x=>!x.geser&&!x.ll))foto.forEach((x,i)=>x.f=i/(foto.length-1));if(gagal)st(gagal+' foto tidak bisa dibuka. Coba format JPG atau PNG.');tempelGps();daftarFoto();ubahFoto()};
function tempelGps(){if(!R)return;for(const x of foto)if(x.ll&&!x.geser){let b=1e9,m=0;R.titik.forEach((q,i)=>{const d=jarak(q,x.ll);if(d<b){b=d;m=i}});if(b<40)x.f=m/R.n}}
const posisi=f=>f<=0?'Di awal':f>=1?'Di tujuan':R?'km '+angka(R.km*f):Math.round(f*100)+'% jalan';
function daftarFoto(){const box=$('foto');box.innerHTML='';foto.forEach((x,i)=>{const d=document.createElement('div');d.className='ft';const t=document.createElement('canvas');t.width=t.height=152;const m=Math.min(x.g.width,x.g.height);t.getContext('2d').drawImage(x.g,(x.g.width-m)/2,(x.g.height-m)/2,m,m,0,0,152,152);
    const k=document.createElement('input');k.type='text';k.maxLength=34;k.value=x.ket;k.placeholder=i?'Keterangan foto':'Contoh: Masuk tol Buahbatu';k.setAttribute('aria-label','Keterangan foto '+(i+1));k.oninput=()=>{x.ket=k.value;ubahFoto(1)};
    const w=document.createElement('div');w.className='bw';const s=document.createElement('input');s.type='range';s.min=0;s.max=1000;s.value=x.f*1000;s.setAttribute('aria-label','Posisi foto '+(i+1)+' di perjalanan');const o=document.createElement('output');o.textContent=posisi(x.f);s.oninput=()=>{x.f=s.value/1000;x.geser=true;o.textContent=posisi(x.f);ubahFoto(1);if(R&&!merekam){cancelAnimationFrame(putar);intip(x.f)}};w.append(s,o);
    const h=document.createElement('button');h.type='button';h.className='hps';h.textContent='Hapus foto ini';h.onclick=()=>{foto.splice(i,1);daftarFoto();ubahFoto()};d.append(t,k,w,h);box.append(d)});$('tambah').textContent=foto.length?'Tambah foto lagi':'Tambah foto';$('tambah').hidden=foto.length>=MAKS}
function ubahFoto(){berkas=null;$('bagi').hidden=true;$('simpan').textContent='Simpan video';if(R)susunWaktu()}
// tabel waktu: kendaraan melambat, berhenti di tiap foto, lalu jalan lagi
function susunWaktu(){const urut=foto.map((x,i)=>({x,i})).sort((a,b)=>a.x.f-b.x.f||a.i-b.i).map(o=>o.x),balik=f=>{let a=0,b=1;for(let i=0;i<30;i++){const m=(a+b)/2;halus2(m)<f?a=m:b=m}return a};
  R.D=R.D0+urut.length*TAHAN;R.total=R.I+R.D+R.O;R.foto=[];const N=Math.round(R.D*60),T=new Float64Array(N+1),B=urut.map(x=>x.f<=0?0:x.f>=1?R.D0:balik(x.f)*R.D0);B.forEach((b,i)=>R.foto.push({x:urut[i],a:b+i*TAHAN}));
  for(let i=0;i<=N;i++){const t=i/60;let geser=0,d=null;for(const o of R.foto){if(t<o.a)break;if(t<o.a+TAHAN){d=o.a-geser;break}geser+=TAHAN}T[i]=halus2((d??t-geser)/R.D0)}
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
function busur(a,b){const o=[],n=200,dx=b[0]-a[0],dy=b[1]-a[1];for(let i=0;i<=n;i++){const k=i/n,l=Math.sin(Math.PI*k)*.12;o.push([a[0]+dx*k-dy*l*Math.sign(dx||1),a[1]+dy*k+Math.abs(dx)*l])}return o}
const waktu=s=>{const m=Math.round(s/300)*5,h=Math.floor(m/60),d=Math.floor(h/24);return d?d+' hari '+h%24+' jam':h?h+' jam'+(m%60?' '+m%60+' menit':''):m+' menit'};
const angka=x=>Math.round(x).toLocaleString('id-ID');

async function ruteDarat(a,b){const r=await fetch(VAL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({locations:[a,b].map(p=>({lat:p.lat,lon:p.lon})),costing:opsi.kendaraan=='motor'?'motorcycle':opsi.kendaraan=='bus'?'bus':'auto',costing_options:opsi.kendaraan=='motor'?{motorcycle:{use_highways:0,use_tolls:0}}:{},units:'kilometers',language:'id-ID'})});const j=await r.json();if(!r.ok)throw Error('rute');return{line:j.trip.legs.flatMap(l=>dekode(l.shape)),km:j.trip.summary.length,dtk:j.trip.summary.time}}
async function namaKota(p,km){const F=km<60?[]:km<200?[.35,.68]:[.2,.4,.6,.8],o=[];
  for(const f of F){const i=Math.round(f*(p.length-1));try{const r=await fetch(`${PHO}/reverse?lon=${p[i][0].toFixed(4)}&lat=${p[i][1].toFixed(4)}&radius=12`),q=(await r.json()).features[0]?.properties;const n=(q?.type=='county'&&q.name||q?.county||q?.city||'').replace(/^(Kabupaten|Kota) /,'');if(n&&!o.some(x=>x.n==n)&&n!=R?.a&&n.length<18)o.push({n,f})}catch{}}return o}

// ---------- peta ----------
const map=new maplibregl.Map({container:'peta',pixelRatio:DPR,preserveDrawingBuffer:true,interactive:false,attributionControl:false,fadeDuration:0,maxTileCacheSize:900,maxPitch:60,center:[110,-7],zoom:5,
  style:{version:8,sources:{sat:{type:'raster',tiles:['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'],tileSize:128,maxzoom:13}},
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
 pesawat(){c.fillStyle='#f7f3ea';c.beginPath();c.moveTo(0,-96);c.bezierCurveTo(20,-76,18,-40,18,40);c.lineTo(10,84);c.lineTo(-10,84);c.lineTo(-18,40);c.bezierCurveTo(-18,-40,-20,-76,0,-96);c.fill();poli([[14,-28],[108,34],[108,54],[14,24]],'#d7deea');poli([[-14,-28],[-108,34],[-108,54],[-14,24]],'#d7deea');poli([[8,56],[42,82],[42,94],[-42,94],[-42,82],[-8,56]],'#ff3b30');c.fillStyle='#203a5e';c.beginPath();c.arc(0,-70,9,Math.PI,0);c.fill()}
};
function kamera(t){const{I,D,O,n}=R;const p=maju(t),i=p*n,q=R.kam[Math.round(jepit(i,0,n))];
  const masuk=halus((t-.7)/(I-.55)),keluar=halus((t-I-D-.15)/(O*.52)),k=masuk*(1-keluar);
  const A=maplibregl.MercatorCoordinate.fromLngLat(R.luas.center),B=maplibregl.MercatorCoordinate.fromLngLat(q),e=k;
  const z=campur(R.luas.zoom,R.zIkut,e),w=e<=0?0:e>=1?1:(1-2**(-(z-R.luas.zoom)))/(1-2**(-(R.zIkut-R.luas.zoom))||1);
  return{center:new maplibregl.MercatorCoordinate(campur(A.x,B.x,w),campur(A.y,B.y,w)).toLngLat(),zoom:z,pitch:46*e,p,k}}
const halus2=x=>{x=jepit(x);const a=.08;return x<a?x*x/(2*a*(1-a)):x>1-a?1-(1-x)**2/(2*a*(1-a)):(x-a/2)/(1-a)};
const pr=q=>{const v=map.project(q);return[v.x*DPR,v.y*DPR]};
function pin(q,nama,w,k,besar=1,bawah=0){if(k<=0)return;const[x,y]=pr(q);if(x<-200||x>W+200||y<250||y>H+80)return;c.save();c.globalAlpha=jepit(k);c.fillStyle='rgba(4,12,28,.9)';c.beginPath();c.arc(x,y,17*besar,0,7);c.fill();c.fillStyle=w;c.beginPath();c.arc(x,y,11*besar,0,7);c.fill();
  c.font=`800 ${46*besar}px PJ,sans-serif`;const l=c.measureText(nama).width;teks(nama,jepit(x,l/2+30,W-l/2-30),bawah?y+72*besar:y-34*besar,46*besar,'#fff');c.restore()}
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
  const luar=1-K.k;for(const q of R.kota)pin(titik[Math.round(q.f*n)],q.n,'#fff',jepit((K.p-q.f+.05)/.03)*jepit(K.k*3-1),.9,1);
  pin(titik[0],R.a,'#ffc83d',jepit((t-.35)/.3),1.1,1);pin(titik[n],R.b,'#ff3b30',jepit((t-.55)/.3),1.1,1);
  // kendaraan
  const mk=jepit((t-.6)/.35);if(mk>0){const[x,y]=pr(akhir),u=pr(titik[Math.max(0,m-R.ar)]),v=pr(titik[Math.min(n,m+R.ar)]),jl=t>R.I&&t<R.I+R.D;c.save();c.translate(x,y);let s=(R.v=='pesawat'?1.25:1.2)*mk*(1+.7*(mk<1?Math.sin(mk*Math.PI)*.4:0));
    c.fillStyle='rgba(0,0,0,.32)';if(R.v!='pesawat'){c.beginPath();c.ellipse(0,4,110*s,17*s,0,0,7);c.fill();const kiri=R.kiri(m);c.scale(kiri?-s:s,s);if(jl)c.translate(0,-3*Math.abs(Math.sin(t*17)));KEND[R.v]()}
    else{c.save();c.translate(26,60);c.globalAlpha=.3;c.rotate(Math.atan2(v[1]-u[1],v[0]-u[0])+Math.PI/2);c.scale(s*.8,s*.8);KEND.pesawat();c.restore();c.rotate(Math.atan2(v[1]-u[1],v[0]-u[0])+Math.PI/2);c.scale(s,s);KEND.pesawat()}c.restore()}
  // judul
  const jt=halus(t/.45);c.save();c.globalAlpha=jt;c.translate(0,-40*(1-jt));teks(R.a+' - '+R.b,W/2,205,92,'#ffc83d');teks(R.lama,W/2,290,56,'#fff');c.restore();
  // foto: kartu besar saat berhenti, lalu jadi bulatan kecil di peta
  const kf=1-K.k;if(kf>0&&t>R.I+R.D){let px=-1e9,tingkat=0;R.foto.forEach((o,j)=>{const a=pop((t-R.I-R.D-.55-j*.12)/.3);if(a<=0)return;const[x0,y]=pr(titik[Math.round(o.x.f*n)]),x=jepit(x0,95,W-95);tingkat=Math.abs(x-px)<150?tingkat+1:0;px=x;const yy=y-165-tingkat*150;c.save();c.strokeStyle='#fff';c.lineWidth=6;c.beginPath();c.moveTo(x0,y);c.lineTo(x,yy+50);c.stroke();c.translate(x,yy);c.scale(a,a);c.beginPath();c.arc(0,0,72,0,7);c.fillStyle='#fff';c.fill();c.beginPath();c.arc(0,0,64,0,7);c.clip();const g=o.x.g,m=Math.min(g.width,g.height);c.drawImage(g,(g.width-m)/2,(g.height-m)/2,m,m,-64,-64,128,128);c.restore()})}
  let tutup=0;if(!diam)for(const o of R.foto){const u=t-R.I-o.a;if(u<0||u>TAHAN)continue;const k=Math.min(pop(u/.34),halus((TAHAN-u)/.26));if(k<=.01)continue;tutup=Math.max(tutup,jepit(k));const g=o.x.g,as=jepit(g.width/g.height,.78,2),sw=Math.min(g.width,g.height*as),sh=Math.min(g.height,g.width/as),sk=Math.min(820/sw,560/sh),w=sw*sk,h=sh*sk,kb=o.x.ket?96:22,[vx,vy]=pr(akhir),y0=Math.min(vy+70,1010);
    c.save();c.translate(vx+(W/2-vx)*k,y0);c.scale(k,k);c.rotate(-.022*(R.foto.indexOf(o)%2?-1:1));c.shadowColor='rgba(0,0,0,.5)';c.shadowBlur=40;c.shadowOffsetY=14;c.fillStyle='#fdfaf3';c.beginPath();c.moveTo(-34,48);c.lineTo(0,0);c.lineTo(34,48);c.fill();kotak(-w/2-22,44,w+44,h+22+kb,16);c.fill();c.shadowColor='transparent';
    c.save();kotak(-w/2,66,w,h,8);c.clip();const zz=1+.05*u/TAHAN;c.drawImage(g,(g.width-sw)/2,(g.height-sh)/2,sw,sh,-w/2*zz,66+h/2-h/2*zz,w*zz,h*zz);c.restore();
    if(o.x.ket){let z=50;c.font=`800 ${z}px PJ,sans-serif`;const l=c.measureText(o.x.ket).width;if(l>w)z*=w/l;c.font=`800 ${z}px PJ,sans-serif`;c.fillStyle='#13213a';c.textAlign='center';c.textBaseline='middle';c.fillText(o.x.ket,0,66+h+50)}c.restore()}
  // penghitung jarak dan ringkasan
  const ak=halus((t-R.I-R.D-.5)/.7);
  if(ak<1){c.save();c.globalAlpha=jepit((t-R.I+.2)/.3)*(1-ak)*(1-tutup);teks(angka(R.km*K.p)+' km',W/2,H-205,104,'#fff');const bw=640;c.fillStyle='rgba(255,255,255,.25)';kotak(W/2-bw/2,H-170,bw,10,5);c.fill();c.fillStyle='#ff3b30';kotak(W/2-bw/2,H-170,Math.max(10,bw*K.p),10,5);c.fill();c.restore()}
  if(ak>0){c.save();c.globalAlpha=ak;c.translate(0,60*(1-ak));c.fillStyle='rgba(10,26,51,.93)';kotak(110,H-500,W-220,310,40);c.fill();c.fillStyle='#ff3b30';kotak(W/2-45,H-468,90,9,5);c.fill();teks('Sampai!',W/2,H-375,80,'#ffc83d');teks(angka(R.km)+' km',W/2,H-292,66,'#fff');teks('naik '+R.v,W/2,H-226,44,'#c8d4e8',600);c.restore()}
  c.save();c.globalAlpha=.92;teks('Lintasin',W/2,H-104,40,'#fff');c.globalAlpha=.8;c.font='600 19px PJ,sans-serif';c.textAlign='center';c.fillStyle='#dbe4f2';c.fillText('Sentinel-2 cloudless - s2maps.eu by EOX (Copernicus Sentinel 2016 & 2017) · Rute © OpenStreetMap',W/2,H-60);c.restore();
}

// ---------- alur ----------
async function pastikan(k){if(pilih[k])return pilih[k];const q=$(k).value.trim()||$(k).placeholder;$(k).value=q;const x=(await cari(q))[0];if(!x)throw Error('tempat:'+q);return pilih[k]=x}
async function siapkan(){const a=await pastikan('asal'),b=await pastikan('tujuan');const lurus=jarak([a.lon,a.lat],[b.lon,b.lat]);if(lurus<1)throw Error('dekat');
  st('Mencari rute '+a.nama+' ke '+b.nama+'...');let r;
  if(opsi.kendaraan=='pesawat')r={line:busur([a.lon,a.lat],[b.lon,b.lat]),km:lurus,dtk:lurus/750*3600+1500};else r=await ruteDarat(a,b);
  const n=1500,[titik]=sampel(r.line,n),D=+opsi.panjang-4.6;
  R={a:a.nama,b:b.nama,v:opsi.kendaraan,km:r.km,n,titik:rata(titik,3),kam:rata(titik,110),I:2,D0:D,O:2.6,lama:$('lama').value.trim()||'± '+waktu(r.dtk),kota:[]};R.ar=opsi.kendaraan=='pesawat'?25:12;
  // arah hadap tidak bolak-balik di tikungan kecil
  const kr=[];let h=R.titik[n][0]<R.titik[0][0];for(let i=0;i<=n;i++){const d=R.kam[Math.min(n,i+40)][0]-R.kam[Math.max(0,i-40)][0];if(Math.abs(d)*111>r.km*.006)h=d<0;kr.push(h)}R.kiri=m=>kr[jepit(m,0,n)];
  R.kota=await namaKota(R.titik,r.km);
  const bb=R.titik.reduce((q,p)=>q.extend(p),new maplibregl.LngLatBounds(R.titik[0],R.titik[0]));map.jumpTo({pitch:0,bearing:0});const u=map.cameraForBounds(bb,{padding:{top:140,bottom:190,left:48,right:48},maxZoom:12});R.luas={center:maplibregl.LngLat.convert(u.center),zoom:u.zoom};
  const lebar=jepit(r.km*.23,8,420);R.zIkut=Math.max(R.luas.zoom+.35,Math.log2(78271.5*Math.cos(R.titik[0][1]*rad)*360/(lebar*1000)));tempelGps();susunWaktu();daftarFoto()}
async function muatPeta(){const N=26;for(let i=0;i<=N;i++){const K=kamera(R.total*i/N);map.jumpTo({center:K.center,zoom:K.zoom,pitch:K.pitch});map.redraw();await lengkap(6000);st('Memuat peta '+Math.round(i/N*100)+'%')}}
function mainkan(){cancelAnimationFrame(putar);const t0=performance.now();(function f(){const t=Math.min((performance.now()-t0)/1000,R.total-.01);lukis(t);if(t<R.total-.02&&!merekam)putar=requestAnimationFrame(f)})()}
$('form').onsubmit=async e=>{e.preventDefault();if(merekam)return;document.activeElement?.blur();$('sAsal').hidden=$('sTujuan').hidden=true;const b=$('buat');b.disabled=true;berkas=null;$('bagi').hidden=true;$('simpan').textContent='Simpan video';cancelAnimationFrame(putar);
  try{st('Mencari tempat...');await Promise.all([siapPeta,document.fonts.load('800 40px PJ'),document.fonts.load('600 20px PJ')]);await siapkan();await muatPeta();$('hasil').classList.add('ada');st('');mainkan();$('layar').scrollIntoView({behavior:'smooth',block:'center'})}
  catch(x){st(x.message.startsWith('tempat:')?'Tempat "'+x.message.slice(7)+'" tidak ditemukan. Coba tulis nama kotanya.':x.message=='dekat'?'Asal dan tujuannya terlalu dekat. Pilih dua tempat yang berbeda.':x.message=='rute'?'Belum ada jalan darat yang menyambungkan dua tempat ini. Coba pilih Pesawat.':'Peta atau rute gagal dimuat. Cek internet, lalu coba lagi.');console.error(x)}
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
$('bagi').onclick=()=>navigator.share({files:[new File([berkas],namaBerkas(),{type:'video/mp4'})]}).catch(()=>{});
