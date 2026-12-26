const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const simpan=(k,v)=>{try{localStorage.setItem('teduh.'+k,JSON.stringify(v))}catch{}},muat=(k,d)=>{try{return JSON.parse(localStorage.getItem('teduh.'+k))??d}catch{return d}};
const toast=t=>{$('toast').textContent=t;$('toast').classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>$('toast').classList.remove('on'),3200)};
async function ambil(u,ms=15000){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(u,{signal:c.signal});if(!r.ok)throw Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(t)}}
const med=a=>{a=a.filter(v=>v!=null).sort((p,q)=>p-q);const n=a.length;return n?(n%2?a[n>>1]:(a[n/2-1]+a[n/2])/2):null},bul=Math.round,jj=s=>s.slice(11,16).replace(':','.');
const HARI=['Min','Sen','Sel','Rab','Kam','Jum','Sab'],BLN=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const MODEL=[['ecmwf_ifs025','ECMWF','Eropa','#0c5f74'],['gfs_seamless','GFS','Amerika','#e0592a'],['icon_seamless','ICON','Jerman','#8a4fbf'],['jma_seamless','JMA','Jepang','#d13a6a'],['ukmo_seamless','UKMO','Inggris','#2f8f4e'],['cma_grapes_global','CMA','Tiongkok','#c99700'],['gem_seamless','GEM','Kanada','#4576d8']];
const HUJAN=.1; // mm per jam, ambang sebuah model dihitung "memperkirakan hujan"
let lok=muat('lok',null),D=null,modeJam='kon',ubahSuasana=null;

// ---------- navigasi ----------
function buka(v){document.querySelectorAll('.view').forEach(e=>e.classList.toggle('on',e.id==='v-'+v));document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));if(v!=='peta')window.Peta?.stop();if(v!=='bintang')window.Bintang?.stop();if(v==='peta')Peta.buka();if(v==='bintang')Bintang.buka();if(v==='memori')Memori.buka();scrollTo(0,0)}
document.querySelectorAll('#nav button').forEach(b=>b.onclick=()=>buka(b.dataset.v));
document.querySelectorAll('dialog').forEach(d=>{d.querySelector('.tutup').onclick=()=>d.close();d.addEventListener('click',e=>{if(e.target===d)d.close()})});
const seg=(id,fn)=>$(id).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;$(id).querySelectorAll('button').forEach(q=>q.classList.toggle('on',q===b));fn(b.dataset)});

// ---------- lokasi ----------
let wil=null;
async function wilayah(){if(wil)return wil;const t=await(await fetch('data/wilayah.txt')).text();const o=[],pv={};let r,d;for(const l of t.split('\n')){const i=l.indexOf('|'),a=l.slice(0,i),n=l.slice(i+1);if(a[0]==='P')pv[a.slice(1)]=n;else if(a[0]==='R')r={kode:a.slice(1),n,p:pv[a.slice(1,3)]||''};else if(a[0]==='D'){d={j:'Kecamatan',n,kode:r.kode+'.'+a.slice(1),r,desa:null};o.push(d)}else{const k=d.kode+'.'+a;d.desa??=k;o.push({j:'',n,kode:k,r,d})}}return wil=o}
const norm=s=>(s||'').toLowerCase().replace(/^(kabupaten|kota administrasi|kota|kecamatan|kelurahan|desa)\s+/,'').replace(/[^a-z0-9]/g,'');
async function cariWilayah(q){const w=await wilayah(),t=q.toLowerCase().split(/\s+/).filter(Boolean),o=[];for(const e of w){const nm=e.n.toLowerCase();if(!nm.includes(t[0]))continue;const all=nm+' '+(e.d?.n||'').toLowerCase()+' '+e.r.n.toLowerCase()+' '+e.r.p.toLowerCase();if(!t.every(k=>all.includes(k)))continue;o.push([(nm===q.toLowerCase()?0:nm.startsWith(t[0])?1:2)+(e.d?.4:0),e])}return o.sort((a,b)=>a[0]-b[0]).map(a=>a[1])}
// Alamat api.bmkg.go.id mengalihkan ke www.bmkg.go.id dan sering ditolak browser, jadi alamat tujuannya dicoba dulu.
async function ambilBmkg(k){try{return await ambil('https://www.bmkg.go.id/publik/cuaca/'+k)}catch{return ambil('https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4='+k)}}
async function pilihWilayah(e){
  const adm4=e.d?e.kode:e.desa,nama=e.n,det=(e.d?'Kec. '+e.d.n+', ':'')+e.r.n;$('cariPesan').textContent='Mengambil titik lokasi…';
  let p;try{const j=await ambilBmkg(adm4);p=[+j.lokasi.lat,+j.lokasi.lon]}catch{}
  if(!p||!p[0])try{const j=await ambil('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=id&q='+encodeURIComponent(nama+', '+(e.d?e.d.n+', ':'')+e.r.n));p=[+j[0].lat,+j[0].lon]}catch{}
  if(!p||!isFinite(p[0])){$('cariPesan').textContent='Titik lokasinya belum ketemu. Coba nama kota atau kecamatannya.';return}
  setLok({nama,det,lat:p[0],lon:p[1],adm4});
}
function setLok(l){lok=l;simpan('lok',l);$('dCari').close();buka('cuaca');segarkan()}
const sama=(a,b)=>a&&b&&Math.abs(a.lat-b.lat)<.004&&Math.abs(a.lon-b.lon)<.004;
function gps(){
  if(!navigator.geolocation)return toast('HP ini tidak menyediakan lokasi. Cari tempatnya saja.');
  $('cariPesan').textContent='Membaca lokasi…';toast('Membaca lokasi…');
  navigator.geolocation.getCurrentPosition(async p=>{const lat=+p.coords.latitude.toFixed(4),lon=+p.coords.longitude.toFixed(4);let l={nama:'Lokasi saya',det:lat+', '+lon,lat,lon,gps:true};
    try{const a=await alamat(lat,lon);l={...l,nama:a.desa||a.kec||a.kota||l.nama,det:[a.kec&&a.kec!==a.desa?a.kec:'',a.kota].filter(Boolean).join(', ')||l.det}}catch{}setLok(l)},
    e=>{const m=e.code===1?'Izin lokasi ditolak. Aktifkan di pengaturan browser, atau cari tempatnya.':'Lokasi belum terbaca. Coba lagi atau cari tempatnya.';$('cariPesan').textContent=m;toast(m)},{enableHighAccuracy:true,timeout:15000,maximumAge:3e5})}
async function alamat(lat,lon){const j=await ambil(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=jsonv2&accept-language=id&zoom=16`),a=j.address||{};return{desa:a.village||a.suburb||a.neighbourhood||'',kec:a.district||a.city_district||a.subdistrict||a.municipality||'',kota:a.city||a.county||a.town||a.regency||'',semua:Object.values(a),cc:a.country_code}}
async function cariAdm4(l){ // cocokkan alamat dengan kode wilayah BMKG
  if(l.adm4)return l.adm4;const a=await alamat(l.lat,l.lon);if(a.cc!=='id')return null;const w=await wilayah(),set=new Set(a.semua.map(norm));
  const cocok=w.filter(e=>e.d&&set.has(norm(e.n))&&set.has(norm(e.d.n))&&set.has(norm(e.r.n)))[0]||w.filter(e=>e.d&&set.has(norm(e.n))&&set.has(norm(e.r.n)))[0]||w.filter(e=>!e.d&&set.has(norm(e.n))&&set.has(norm(e.r.n)))[0];
  if(!cocok)return null;l.adm4=cocok.d?cocok.kode:cocok.desa;if(l===lok)simpan('lok',l);return l.adm4}
function daftarSimpan(){const t=muat('tempat',[]);$('hasil').innerHTML=t.length?'<h3>Tempat tersimpan</h3>'+t.map((l,i)=>`<div class="hs"><button class="g" data-i="${i}">${esc(l.nama)}<small>${esc(l.det)}</small></button><button data-x="${i}" aria-label="Hapus ${esc(l.nama)}">×</button></div>`).join(''):'';
  $('hasil').querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>setLok(t[b.dataset.i]));$('hasil').querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{t.splice(b.dataset.x,1);simpan('tempat',t);daftarSimpan();tandai()})}
function tandai(){const t=muat('tempat',[]);$('btnSimpan').classList.toggle('on',t.some(l=>sama(l,lok)));$('btnSimpan').hidden=!lok}
$('btnSimpan').onclick=()=>{let t=muat('tempat',[]);const i=t.findIndex(l=>sama(l,lok));if(i>=0)t.splice(i,1);else t.push(lok);simpan('tempat',t);tandai();toast(i>=0?'Dihapus dari tempat tersimpan':'Tempat disimpan')};
function bukaCari(){$('q').value='';$('cariPesan').textContent='';daftarSimpan();$('dCari').showModal();$('q').focus();wilayah().catch(()=>{})}
$('btnLok').onclick=$('awalCari').onclick=bukaCari;$('gps').onclick=$('awalGps').onclick=gps;
let ct,no=0;$('q').oninput=()=>{clearTimeout(ct);ct=setTimeout(async()=>{const q=$('q').value.trim(),n=++no;if(q.length<3)return daftarSimpan();$('cariPesan').textContent='Mencari…';
  const[g,w]=await Promise.all([ambil('https://geocoding-api.open-meteo.com/v1/search?count=8&language=id&name='+encodeURIComponent(q)).then(j=>j.results||[]).catch(()=>[]),cariWilayah(q).catch(()=>[])]);if(n!==no)return;
  const kota=g.filter(e=>e.country_code!=='ID'||/^PPL(C|A2?)$/.test(e.feature_code)||(!w.length)).slice(0,5);
  $('cariPesan').textContent=kota.length+w.length?(w.length>20?`Masih ada ${w.length-20} tempat lain. Tambahkan nama kecamatan atau kotanya.`:''):'Tidak ketemu. Cek ejaannya.';
  $('hasil').innerHTML=[...kota.map((e,i)=>[e.name,[e.admin2,e.admin1,e.country_code!=='ID'?e.country:''].filter(Boolean).join(', '),'k'+i]),...w.slice(0,20).map((e,i)=>[e.n,(e.d?'Kec. '+e.d.n+', ':'Kecamatan, ')+e.r.n+', '+e.r.p,'w'+i])].map(a=>`<div class="hs"><button class="g" data-a="${a[2]}">${esc(a[0])}<small>${esc(a[1])}</small></button></div>`).join('');
  $('hasil').querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{const a=b.dataset.a,i=+a.slice(1);if(a[0]==='k'){const e=kota[i];setLok({nama:e.name,det:[e.admin1,e.country_code!=='ID'?e.country:''].filter(Boolean).join(', '),lat:e.latitude,lon:e.longitude})}else pilihWilayah(w[i])})},300)};

// ---------- mengambil data ----------
function urlModel(l){return`https://api.open-meteo.com/v1/forecast?latitude=${l.lat}&longitude=${l.lon}&models=${MODEL.map(m=>m[0])}&hourly=temperature_2m,precipitation,weather_code,cloud_cover,relative_humidity_2m,wind_speed_10m&forecast_days=8&timezone=auto`}
function urlKini(l){return`https://api.open-meteo.com/v1/forecast?latitude=${l.lat}&longitude=${l.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m&hourly=uv_index,visibility,cape&daily=sunrise,sunset,uv_index_max&forecast_days=8&timezone=auto`}
let giliran=0;
async function segarkan(){
  if(!lok)return;const n=++giliran,l=lok;$('namaLok').textContent=l.nama+(l.det?', '+l.det:'');$('awal').hidden=true;tandai();
  $('stJudul').textContent='Mengambil data…';$('stIsi').textContent='Menggabungkan 7 model cuaca dunia.';$('cek').hidden=$('pilihKoreksi').hidden=true;if(!sama(D?.l,l)){$('data').hidden=true;$('btnBagi').hidden=true;$('suhu').textContent='';$('kondisi').textContent='Memuat';$('ringkas').textContent=''}
  try{
    const[m,k]=await Promise.all([ambil(urlModel(l),25000),ambil(urlKini(l),25000)]);if(n!==giliran)return;
    const P={l,m,k,ambil:Date.now()};simpan('akhir',P);D=olah(P);tampil();
  }catch(e){if(n!==giliran)return;const P=muat('akhir',null);if(P&&sama(P.l,l)){D=olah(P);tampil();toast('Tidak ada koneksi. Ini data '+new Date(P.ambil).toLocaleString('id-ID',{weekday:'short',hour:'2-digit',minute:'2-digit'}))}
    else{$('stJudul').textContent='Data belum bisa diambil';$('stIsi').textContent='Cek koneksi internet, lalu ketuk Coba lagi.';$('awal').hidden=false;$('awalGps').textContent='Coba lagi';$('awalGps').onclick=()=>{$('awalGps').textContent='Pakai lokasi saya';$('awalGps').onclick=gps;segarkan()}}return}
  radar(l).then(r=>{if(n===giliran&&r){D.radar=r;tampilKini()}}).catch(e=>{if(n===giliran){D.radarGagal=true;diag()}});
  udara(l,n);gempa(l);if(modeJam==='bmkg')tampilJam();
}
// Pakai jam lokasi (zona waktu tempat itu), bukan jam HP.
const jamLok=k=>new Date(Date.now()+k.utc_offset_seconds*1e3).toISOString();
function kondJam(rasio,mm,awan,petir,kabut){if(petir>=2&&rasio>=.5)return'badai';if(rasio>=.5)return mm>=10?'hujanlebat':mm>=5?'hujansedang':'hujanringan';if(kabut)return'kabut';return awan==null||awan<25?'cerah':awan<70?'cerahberawan':'berawan'}
function olah(P){
  const h=P.m.hourly,t=h.time,ada=MODEL.filter(m=>h['temperature_2m_'+m[0]]?.some(v=>v!=null)),kini=jamLok(P.k).slice(0,13);
  let i0=t.findIndex(s=>s.slice(0,13)===kini);if(i0<0)i0=0;const K=P.k.daily;
  const siang=s=>{const d=K.time.indexOf(s.slice(0,10));return d<0?+s.slice(11,13)>5&&+s.slice(11,13)<18:s>=K.sunrise[d].slice(0,13)+':30'&&s<K.sunset[d]};
  const jam=t.map((w,i)=>{const g=v=>ada.map(m=>h[v+'_'+m[0]]?.[i]),hu=g('precipitation'),n=hu.filter(v=>v!=null).length,ya=hu.filter(v=>v>=HUJAN),kd=g('weather_code'),aw=med(g('cloud_cover')),mm=ya.length?ya.reduce((a,b)=>a+b)/ya.length:0,rasio=n?ya.length/n:0;
    return{w,t:med(g('temperature_2m')),rh:med(g('relative_humidity_2m')),an:med(g('wind_speed_10m')),aw,mm,ya:ya.length,n,rasio,siang:siang(w),k:kondJam(rasio,mm,aw,kd.filter(v=>v>=95).length,kd.filter(v=>v===45||v===48).length*2>n),hu}});
  const hari=[...new Set(t.map(s=>s.slice(0,10)))].slice(0,7).map(d=>{const ix=t.map((s,i)=>s.startsWith(d)?i:-1).filter(i=>i>=0),per=ada.map(m=>{const T=ix.map(i=>h['temperature_2m_'+m[0]][i]).filter(v=>v!=null),R=ix.map(i=>h['precipitation_'+m[0]]?.[i]).filter(v=>v!=null);return T.length>=20?{mx:Math.max(...T),mn:Math.min(...T),r:R.reduce((a,b)=>a+b,0)}:null}).filter(Boolean),ya=per.filter(p=>p.r>=1),ras=per.length?ya.length/per.length:0,mm=med(ya.map(p=>p.r))||0,sg=ix.filter(i=>jam[i].siang),aw=med(sg.map(i=>jam[i].aw));
    return{d,mx:med(per.map(p=>p.mx)),mn:med(per.map(p=>p.mn)),ras,n:per.length,k:ras>=.5?(mm>=50?'hujanlebat':mm>=20?'hujansedang':'hujanringan'):aw<25?'cerah':aw<70?'cerahberawan':'berawan'}}).filter(d=>d.mx!=null);
  return{...P,ada,jam,i0,hari,c:P.k.current}}
// Baca warna radar tepat di atas lokasi. Hanya dipakai kalau pikselnya bisa dibaca.
async function radar(l){
  const j=await ambil('https://api.rainviewer.com/public/weather-maps.json'),f=j.radar.past.at(-1),z=7,n=2**z,X=(l.lon+180)/360*n,s=Math.sin(l.lat*Math.PI/180),Y=(.5-Math.log((1+s)/(1-s))/(4*Math.PI))*n,tx=Math.floor(X),ty=Math.floor(Y),px=Math.floor((X-tx)*256),py=Math.floor((Y-ty)*256);
  const baca=async u=>{const r=await fetch(u);if(!r.ok)throw Error(r.status);const b=await createImageBitmap(await r.blob()),c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(b,0,0,256,256);const a=Math.max(0,Math.min(253,px-1)),e=Math.max(0,Math.min(253,py-1));return g.getImageData(a,e,3,3).data};
  const[d,cv]=await Promise.all([baca(`${j.host}${f.path}/256/${z}/${tx}/${ty}/2/0_0.png`),baca(`${j.host}/v2/coverage/0/256/${z}/${tx}/${ty}/0/0_0.png`).catch(()=>null)]);
  let kuat=0;for(let i=0;i<d.length;i+=4){const[r,g,b,a]=[d[i],d[i+1],d[i+2],d[i+3]];if(a<120)continue;kuat=Math.max(kuat,r>200&&b<120?3:r<60&&b<190?2:b>150&&r<170?1:0)}
  const luar=cv?[...cv].filter((v,i)=>i%4===3&&v>40).length>4:true;return{kuat,luar,umur:Math.max(0,bul((Date.now()/1e3-f.time)/60))}}
async function udara(l,n){try{const j=await ambil(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${l.lat}&longitude=${l.lon}&current=pm2_5,pm10&timezone=auto`);if(n!==giliran)return;D.pm=j.current.pm2_5;tampilUbin()}catch{}}
function aqi(p){const T=[[0,9,0,50],[9.1,35.4,51,100],[35.5,55.4,101,150],[55.5,125.4,151,200],[125.5,225.4,201,300],[225.5,500,301,500]];p=Math.floor(p*10)/10;const r=T.find(r=>p<=r[1])||T[5],v=bul((r[3]-r[2])/(r[1]-r[0])*(p-r[0])+r[2]);return[v,v<=50?'Baik':v<=100?'Sedang':v<=150?'Kurang baik untuk kelompok sensitif':v<=200?'Tidak sehat':'Sangat tidak sehat']}
const jarak=(a,b,c,d)=>{const r=Math.PI/180,q=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;return 12742*Math.asin(Math.sqrt(q))};
async function gempa(l){let g;for(const u of['https://www.bmkg.go.id/publik/gempa','https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json'])try{g=(await ambil(u)).Infogempa.gempa;break}catch{}if(!g){$('gempa').hidden=true;return}const[a,b]=g.Coordinates.split(',').map(Number);$('gempa').hidden=false;$('gempa').innerHTML=`<div class="kepala"><h2>Gempa terbaru</h2><b>M ${esc(g.Magnitude)}</b></div><p>${esc(g.Wilayah)}</p><p class="cat">${esc(g.Tanggal)} ${esc(g.Jam)}. Kedalaman ${esc(g.Kedalaman)}, sekitar ${bul(jarak(l.lat,l.lon,a,b)).toLocaleString('id-ID')} km dari lokasimu.${g.Dirasakan?' Dirasakan: '+esc(g.Dirasakan)+'.':''} <a href="https://www.bmkg.go.id/gempabumi/gempabumi-terkini">Info BMKG</a></p>`}

// ---------- tampilan ----------
function kondKini(){ // urutan kepercayaan: koreksi pengguna, radar, lalu gabungan model
  const j=D.jam[D.i0],kor=muat('koreksi',null);if(kor&&sama(kor,D.l)&&Date.now()-kor.t<72e5)return{k:kor.k,dari:'koreksimu'};
  const r=D.radar;if(r&&r.umur<=30){if(r.kuat)return{k:['','hujanringan','hujansedang','hujanlebat'][r.kuat],dari:'radar'};if(!r.luar&&j.rasio>=.5)return{k:j.aw<70?'cerahberawan':'berawan',dari:'radar'}}
  return{k:j.k,dari:'model'}}
function tampilKini(){
  const c=D.c,kn=kondKini(),hj=/hujan|badai/.test(kn.k),h0=D.hari[0],J=D.jam.slice(D.i0,D.i0+25);D.kn=kn;
  $('suhu').textContent=bul(c.temperature_2m)+'°';$('kondisi').textContent=KOND[kn.k];$('ringkas').textContent=`Terasa ${bul(c.apparent_temperature)}°. Hari ini ${bul(Math.min(h0.mn,c.temperature_2m))} sampai ${bul(Math.max(h0.mx,c.temperature_2m))}°.`;
  suasana();
  let ju,is;if(hj){const r=J.findIndex((j,i)=>i>0&&j.rasio<.5);ju='Sedang hujan';is=r<0?'Model memperkirakan hujan bertahan sampai besok.':`Kemungkinan reda sekitar pukul ${jj(J[r].w)}.`}
  else{const r=J.findIndex((j,i)=>i>0&&j.rasio>=.5);if(r>0&&r<=12){ju=`Siap-siap hujan pukul ${jj(J[r].w)}`;is=`${J[r].ya} dari ${J[r].n} model memperkirakannya.`}else{const mx=Math.max(...J.slice(1,13).map(j=>j.ya));ju=mx>=2?'Kemungkinan besar kering':'Kering sampai 12 jam ke depan';is=mx>=2?`Paling banyak ${mx} dari ${J[0].n} model memperkirakan hujan di jam yang sama.`:'Hampir semua model sepakat tidak ada hujan.'}}
  if(kn.dari==='radar')is+=` Kondisi kini dari radar ${D.radar.umur} menit lalu.`;if(kn.dari==='koreksimu')is+=' Kondisi kini memakai koreksimu (berlaku 2 jam).';
  $('stJudul').textContent=ju;$('stIsi').textContent=is;$('cek').hidden=kn.dari==='koreksimu';$('cekTeks').textContent=`Di luar ${KOND[kn.k].toLowerCase()}, betul?`;diag();tampilUbin();kegiatan()}
function suasana(){const c=D.c,w=jamLok(D.k),d=D.k.daily.time.indexOf(w.slice(0,10)),mn=s=>+s.slice(11,13)*60+ +s.slice(14,16),a=mn(D.k.daily.sunrise[Math.max(0,d)]),b=mn(D.k.daily.sunset[Math.max(0,d)]),m=mn(w),sg=m>=a&&m<b,nm=1440-b+a;
  let o={k:D.kn.k,siang:sg,mata:sg?(m-a)/(b-a):((m-b+1440)%1440)/nm,angin:c.wind_speed_10m};if(ubahSuasana)o={...o,...ubahSuasana};Langit.set(o)}
const SU={Otomatis:null,Cerah:{k:'cerah',siang:true,mata:.6},Berawan:{k:'berawan',siang:true},Senja:{k:'cerahberawan',siang:true,mata:.95},Malam:{k:'cerah',siang:false,mata:.7},Kabut:{k:'kabut',siang:true,mata:.3},Hujan:{k:'hujansedang',siang:true},Petir:{k:'badai',siang:false}};
$('suasana').innerHTML=Object.keys(SU).map((k,i)=>`<button${i?'':' class="on"'}>${k}</button>`).join('');$('suasana').onclick=e=>{if(e.target.tagName!=='BUTTON')return;[...$('suasana').children].forEach(b=>b.classList.toggle('on',b===e.target));ubahSuasana=SU[e.target.textContent];suasana();scrollTo({top:0,behavior:'smooth'})};
$('pilihKoreksi').innerHTML=Object.entries(KOND).map(([k,n])=>`<button data-k="${k}">${n}</button>`).join('');
$('cekYa').onclick=()=>{$('cek').hidden=true;toast('Sip, datanya cocok')};$('cekKoreksi').onclick=()=>{$('pilihKoreksi').hidden=false};
$('pilihKoreksi').onclick=e=>{const k=e.target.dataset.k;if(!k)return;simpan('koreksi',{k,lat:D.l.lat,lon:D.l.lon,t:Date.now()});$('pilihKoreksi').hidden=true;tampilKini()};
function diag(){const u=new Date(D.ambil).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'}),r=D.radar;$('diag').textContent=`Diambil ${u}. Model aktif ${D.ada.length} dari 7. Radar: ${r?(r.luar&&!r.kuat?'di luar jangkauan':r.umur+' menit lalu'):D.radarGagal?'tidak terbaca':'menunggu'}.`}
function kegiatan(){
  const J=D.jam.slice(D.i0,D.i0+13),mx=Math.max(...J.map(j=>j.rasio)),hj=/hujan|badai/.test(D.kn.k),pb=J.find(j=>j.rasio>=.5);
  const pay=hj?['Bawa','sedang hujan']:mx>=.5?['Bawa','hujan sekitar '+jj(pb.w)]:mx>=.25?['Jaga-jaga','peluang kecil']:['Tak perlu','kering 12 jam'];
  const jam=+D.jam[D.i0].w.slice(11,13),hr=jam>=14?1:0,tg=D.hari[hr]?.d,S=D.jam.filter(j=>j.w.startsWith(tg)&&+j.w.slice(11,13)>=Math.max(9,hr?0:jam)&&+j.w.slice(11,13)<=15),sr=Math.max(0,...S.map(j=>j.rasio)),aw=med(S.map(j=>j.aw));
  const jem=[sr>=.5||(!hr&&hj)?'Tunda dulu':sr>=.25?'Berisiko':aw>85?'Kering lambat':'Aman',(hr?'besok':'hari ini')+' 09–15'];
  const O=D.jam.slice(D.i0,D.i0+24).filter(j=>{const h=+j.w.slice(11,13);return(h>=5&&h<=8)||(h>=16&&h<=20)}).map(j=>[j.rasio*20+Math.max(0,j.t-22)+Math.max(0,(j.rh-75)/10),j]).sort((a,b)=>a[0]-b[0])[0];
  const or=O?[jj(O[1].w),`${bul(O[1].t)}°, hujan ${O[1].ya} dari ${O[1].n}`]:['–',''];
  $('kegiatan').innerHTML=[['Payung',pay],['Jemur',jem],['Lari',or]].map(([a,b])=>`<div><span>${a}</span><b>${b[0]}</b><span>${b[1]}</span></div>`).join('')}
function tampil(){$('data').hidden=false;$('btnBagi').hidden=false;tampilKini();tampilJam();tampilModel();tampilHari();malam();kenapa()}
const warna=v=>getComputedStyle(document.documentElement).getPropertyValue(v);
function strip(a){ // a: [{w,t,k,siang,p,teks}]
  const c=60,W=a.length*c,T=a.map(e=>e.t),mn=Math.min(...T),mx=Math.max(...T),y=t=>62-(t-mn)/Math.max(1,mx-mn)*34,X=i=>i*c+c/2;
  return`<svg width="${W}" height="184" viewBox="0 0 ${W} 184"><polyline points="${a.map((e,i)=>X(i)+','+y(e.t).toFixed(1)).join(' ')}" stroke="var(--warm)" stroke-width="3"/>${a.map((e,i)=>`<text x="${X(i)}" y="${(y(e.t)-10).toFixed(1)}" text-anchor="middle" font-size="16" font-weight="600">${bul(e.t)}°</text><g transform="translate(${X(i)-16} 76)">${ikon(e.k,e.siang)}</g><rect x="${X(i)-5}" y="${148-30*e.p}" width="10" height="${30*e.p}" rx="3" fill="var(--rain)" stroke="none"/><text x="${X(i)}" y="163" text-anchor="middle" font-size="13" style="fill:var(--rain)">${e.teks}</text><text x="${X(i)}" y="180" text-anchor="middle" font-size="13" style="fill:var(--mut)">${i===0&&e.kini?'Kini':jj(e.w)}</text>`).join('')}</svg>`}
async function tampilJam(){
  const J=D.jam.slice(D.i0,D.i0+24),m=modeJam;
  if(m==='kon'){$('jam').innerHTML=strip(J.map((j,i)=>({...j,p:j.rasio,teks:bul(j.rasio*100)+'%',kini:1,k:i?j.k:D.kn.k})));const c=J.find(j=>j.ya&&j.ya<j.n)||J[0];$('catJam').textContent=`${bul(c.ya/c.n*100)}% artinya ${c.ya} dari ${c.n} model memperkirakan hujan di jam itu.`}
  else if(m==='mod'){const h=D.m.hourly,ix=J.map((_,i)=>D.i0+i);$('jam').innerHTML=`<table style="width:${90+ix.length*48}px"><tr><th>Model</th>${J.map((j,i)=>`<th>${i?jj(j.w).slice(0,2):'Kini'}</th>`).join('')}</tr>${D.ada.map(q=>`<tr><td><b style="color:${q[3]}">${q[1]}</b></td>${ix.map(i=>{const t=h['temperature_2m_'+q[0]][i],p=h['precipitation_'+q[0]]?.[i];return`<td>${t==null?'–':bul(t)+'°'}<small style="${p>=HUJAN?'color:var(--rain);font-weight:600':''}">${p>=HUJAN?(p<1?p.toFixed(1):bul(p)):'·'}</small></td>`}).join('')}</tr>`).join('')}</table>`;$('catJam').textContent='Angka biru adalah hujan dalam mm per jam. Titik berarti kering.'}
  else{$('jam').innerHTML='';$('catJam').textContent='Mengambil prakiraan BMKG…';const d=D;try{const a=await cariAdm4(d.l);if(!a)throw Error('luar');const j=await ambilBmkg(a);if(modeJam!=='bmkg'||d!==D)return;const kini=jamLok(D.k).slice(0,13).replace('T',' '),K={0:'cerah',1:'cerahberawan',2:'cerahberawan',3:'berawan',4:'berawan',5:'berawan',10:'kabut',45:'kabut',17:'badai',60:'hujanringan',61:'hujanringan',63:'hujansedang',65:'hujanlebat',80:'hujanringan',95:'badai',97:'badai'};
      const o=j.data[0].cuaca.flat().filter(e=>{const w=new Date(e.datetime).getTime();return w>Date.now()-108e5}).map(e=>{const w=e.local_datetime.replace(' ','T'),b=e.weather>=60||e.weather===17,k=K[e.weather]||'berawan',h=+w.slice(11,13);return{w,t:e.t,k:e.weather===1?'cerah':k,siang:h>5&&h<18,p:b?.8:0,teks:b?'Hujan':''}});if(!o.length)throw Error('kosong');$('jam').innerHTML=strip(o);const L=j.lokasi;$('catJam').textContent=`Prakiraan resmi BMKG tiap 3 jam untuk ${L.desa}, Kec. ${L.kecamatan}. Analisis ${o.length} titik waktu ke depan.`.replace(/ Analisis.*/,'')}
    catch(e){if(modeJam==='bmkg'&&d===D)$('catJam').textContent=e.message==='luar'?'Prakiraan BMKG hanya ada untuk wilayah Indonesia, atau kelurahannya belum cocok. Coba pilih kelurahan lewat pencarian.':'BMKG sedang tidak bisa dihubungi. Tab Gabungan tetap jalan.'}}}
seg('segJam',d=>{modeJam=d.m;if(D)tampilJam()});
function tampilModel(){
  const h=D.m.hourly,a=D.i0,r=(id,x,y)=>h['precipitation_'+id]?.slice(x,y).filter(v=>v!=null)||[],T=D.ada.map(m=>({m,y3:r(m[0],a,a+3).some(v=>v>=HUJAN),p:r(m[0],a,a+24)})).filter(e=>e.p.length),ya=T.filter(e=>e.y3).length;
  $('psen').textContent=(T.length?bul(ya/T.length*100):0)+'%';$('suaraTeks').textContent=`${ya} dari ${T.length} model memperkirakan hujan`;$('titik').innerHTML=T.map(e=>`<i class="${e.y3?'y':''}" title="${e.m[1]}"></i>`).join('');
  const W=$('grafik').clientWidth||340,H=150,mx=Math.max(1,...T.flatMap(e=>e.p))*1.1,X=i=>30+i/23*(W-38),Y=v=>H-24-v/mx*(H-36);$('grafik').setAttribute('viewBox',`0 0 ${W} ${H}`);
  $('grafik').innerHTML=`<rect x="${X(0)}" y="6" width="${X(3)-X(0)}" height="${H-30}" fill="var(--soft)" stroke="none"/><path d="M30 ${H-24}H${W-8}" stroke="var(--line)"/><text x="0" y="16" font-size="13" style="fill:var(--mut)">${mx.toFixed(mx<10?1:0)}</text><text x="0" y="${H-24}" font-size="13" style="fill:var(--mut)">mm</text>`+T.map(e=>`<polyline points="${e.p.map((v,i)=>X(i).toFixed(1)+','+Y(v).toFixed(1)).join(' ')}" stroke="${e.m[3]}" stroke-width="2"/>`).join('')+[0,6,12,18,23].map(i=>`<text x="${X(i)}" y="${H-6}" font-size="13" text-anchor="${i?i===23?'end':'middle':'start'}" style="fill:var(--mut)">${i?jj(D.jam[a+i].w):'Kini'}</text>`).join('');
  $('legenda').innerHTML=T.map(e=>`<span><i style="background:${e.m[3]}"></i>${e.m[1]}</span>`).join('');
  $('tabelModel').innerHTML=`<table><tr><th>24 jam</th><th>Suhu</th><th>Hujan</th><th>Mulai</th></tr>${T.map(e=>{const s=h['temperature_2m_'+e.m[0]].slice(a,a+24).filter(v=>v!=null),i=e.p.findIndex(v=>v>=HUJAN);return`<tr><td><b>${e.m[1]}</b><small>${e.m[2]}</small></td><td>${bul(Math.min(...s))}–${bul(Math.max(...s))}°</td><td>${e.p.reduce((x,y)=>x+y,0).toFixed(1)} mm</td><td>${i<0?'kering':i===0?'kini':jj(D.jam[a+i].w)}</td></tr>`}).join('')}</table>`}
let lebar=innerWidth;addEventListener('resize',()=>{if(D&&innerWidth!==lebar){lebar=innerWidth;tampilModel()}});
function tampilHari(){const H=D.hari,a=Math.min(...H.map(h=>h.mn)),b=Math.max(...H.map(h=>h.mx)),s=b-a||1;$('hari').innerHTML=H.map((h,i)=>{const d=new Date(h.d+'T12:00Z');return`<div class="hr"><b>${i?HARI[d.getUTCDay()]+' '+d.getUTCDate():'Hari ini'}</b>${ikon(h.k)}<span class="p">${bul(h.ras*100)}%</span><span class="mn">${bul(h.mn)}°</span><span class="bar"><i style="left:${(h.mn-a)/s*100}%;right:${(b-h.mx)/s*100}%"></i></span><b>${bul(h.mx)}°</b></div>`}).join('')}
function malam(){const h=+D.jam[D.i0].w.slice(11,13);let s=D.i0;while(D.jam[s]&&!(+D.jam[s].w.slice(11,13)>=21||+D.jam[s].w.slice(11,13)<5))s++;const J=[];for(let i=s;D.jam[i]&&J.length<9;i++){const q=+D.jam[i].w.slice(11,13);if(q<21&&q>5)break;J.push(D.jam[i]);if(q===5)break}
  const a=Math.min(...J.map(j=>j.t)),b=Math.max(...J.map(j=>j.t)),t=med(J.map(j=>j.t)),rh=med(J.map(j=>j.rh)),an=med(J.map(j=>j.an)),hu=Math.max(...J.map(j=>j.rasio)),g=t+(rh-70)*.05,L=g<19?['Dingin','Siapkan selimut tebal.']:g<22?['Sejuk','Enak buat tidur, selimut cukup.']:g<25.5?['Nyaman','Kipas angin pelan sudah cukup.']:g<27.500?['Agak gerah','Kipas angin bakal terpakai.']:['Gerah','AC atau kipas kencang bakal membantu.'];
  $('mSuhu').textContent=`${bul(a)}–${bul(b)}°`;$('mLabel').textContent=L[0];$('mTeks').textContent=`${L[1]} Kelembapan ${bul(rh)}%, angin ${bul(an)} km/j. ${hu>=.5?'Ada kemungkinan hujan, tutup jendela.':hu>=.25?'Peluang hujan kecil.':'Diperkirakan kering.'}`}
const TAHU=[['Kenapa hujan di Bandung sering turun sore?','Matahari memanaskan lereng gunung sejak pagi. Udara lembap naik, mendingin, lalu jadi awan tebal menjelang sore.'],['Kenapa satelit bisa melihat awan di malam hari?','Satelit membaca suhu, bukan cahaya. Puncak awan badai sangat dingin, jadi terlihat jelas walau gelap.'],['Kenapa malam cerah lebih dingin?','Awan menahan panas dari tanah seperti selimut. Tanpa awan, panasnya lepas ke langit.'],['Kenapa ada 7 model cuaca?','Tiap negara menghitung atmosfer dengan cara sendiri. Kalau banyak yang sepakat, prakiraannya lebih bisa dipercaya.'],['Berapa jauh petirnya?','Hitung detik antara kilat dan guntur, lalu bagi tiga. Hasilnya kira-kira jarak dalam kilometer.']];let ti=new Date().getDate()%TAHU.length;
function kenapa(){const J=D.jam.slice(D.i0,D.i0+24),b=+D.jam[D.i0].w.slice(5,7),id=D.l.lat>-11.500&&D.l.lat<6.500&&D.l.lon>94&&D.l.lon<142,K=D.k.hourly,ci=K.time.findIndex(t=>t.slice(0,13)===D.jam[D.i0].w.slice(0,13)),cape=Math.max(0,...K.cape.slice(ci,ci+18).filter(v=>v!=null)),hj=J.filter(j=>j.rasio>=.5),sore=hj.filter(j=>{const h=+j.w.slice(11,13);return h>=13&&h<=20}).length,rh=med(J.map(j=>j.rh)),aw=med(J.map(j=>j.aw)),p=[];
  if(hj.length&&sore/hj.length>=.6&&cape>=800)p.push('Hujannya tipe sore: tanah panas mendorong udara lembap naik sampai jadi awan tebal. Biasanya deras tapi sebentar.');else if(hj.length>=8)p.push('Hujannya cenderung lama dan merata. Lapisan awannya luas, bukan satu awan yang lewat.');else if(hj.length)p.push('Ada hujan singkat. Awannya setempat, jadi kampung sebelah bisa saja tetap kering.');else if(aw<40)p.push('Udara cukup stabil dan awannya sedikit, jadi hujan sulit terbentuk.');else p.push('Awan cukup banyak, tapi model menilai belum cukup tebal untuk jadi hujan.');
  if(id)p.push(b===12||b<=2?'Sekarang musim angin baratan. Angin dari Asia membawa banyak uap air, jadi hujan memang lebih sering.':b>=6&&b<=8?'Sekarang musim angin timuran dari Australia yang kering, jadi hujan lebih jarang di sebagian besar Jawa.':'Sekarang masa peralihan musim. Pagi sering cerah, lalu hujan mendadak dan berangin di sore hari.');
  const t=TAHU[ti%TAHU.length];$('kenapa').innerHTML=p.map(s=>`<p>${s}</p>`).join('')+`<p class="bukti">Dasarnya: ${hj.length} jam berpotensi hujan dalam 24 jam, energi badai (CAPE) sampai ${bul(cape)} J/kg, kelembapan ${bul(rh)}%, awan ${bul(aw)}%.</p><div class="tahu"><b>${t[0]}</b><p>${t[1]}</p><button>Fakta lain</button></div>`;$('kenapa').querySelector('button').onclick=()=>{ti++;kenapa()}}
const ARAH=['Utara','Timur Laut','Timur','Tenggara','Selatan','Barat Daya','Barat','Barat Laut'];
function tampilUbin(){const c=D.c,K=D.k,w=D.jam[D.i0].w,i=Math.max(0,K.hourly.time.findIndex(t=>t.slice(0,13)===w.slice(0,13))),d=Math.max(0,K.daily.time.indexOf(w.slice(0,10))),uv=K.daily.uv_index_max[d]??0,U=K.hourly.uv_index.map((v,q)=>K.hourly.time[q].startsWith(w.slice(0,10))?v??-1:-1),pu=U.indexOf(Math.max(...U)),vis=K.hourly.visibility[i],a=D.pm!=null?aqi(D.pm):null;
  $('ubin').innerHTML=[['Kelembapan',c.relative_humidity_2m+'%',c.relative_humidity_2m>85?'Lembap sekali':c.relative_humidity_2m>=45?'Wajar':'Kering, banyak minum'],['Angin',bul(c.wind_speed_10m)+' km/j',`Dari ${ARAH[bul(c.wind_direction_10m/45)%8]}, hembusan ${bul(c.wind_gusts_10m)}`],['UV sekarang',bul(K.hourly.uv_index[i]??0),`Puncak ${bul(uv)} pukul ${jj(K.hourly.time[pu])}. ${uv>=8?'Wajib tabir surya':uv>=3?'Pakai topi atau tabir surya':'Aman'}`],['Udara (AQI)',a?a[0]:'–',a?`${a[1]}. PM2.5 ${D.pm} µg/m³, perkiraan model`:'Belum terbaca'],['Matahari terbit',jj(K.daily.sunrise[d]),'Terbenam '+jj(K.daily.sunset[d])],['Terasa seperti',bul(c.apparent_temperature)+'°',c.apparent_temperature-c.temperature_2m>1.500?'Lembap, jadi terasa lebih panas':c.temperature_2m-c.apparent_temperature>1.500?'Angin membuat lebih sejuk':'Mirip suhu aslinya'],['Tekanan',bul(c.pressure_msl)+' hPa',c.pressure_msl<1006?'Agak rendah':'Normal'],['Jarak pandang',vis==null?'–':vis>=1e4?'>10 km':(vis/1e3).toFixed(1)+' km','Awan '+c.cloud_cover+'%']].map(e=>`<div><span>${e[0]}</span><b>${esc(e[1])}</b><small>${esc(e[2])}</small></div>`).join('')}

// ---------- bagikan ----------
$('btnBagi').onclick=async()=>{const c=document.createElement('canvas');c.width=1080;c.height=1350;const x=c.getContext('2d'),s=Langit.cv,r=Math.max(1080/s.width,900/s.height);x.fillStyle='#14324a';x.fillRect(0,0,1080,1350);x.save();x.rect(0,0,1080,900);x.clip();x.drawImage(s,(1080-s.width*r)/2,(900-s.height*r)/2,s.width*r,s.height*r);x.restore();x.fillStyle='#fff';x.shadowColor='#0a1a2899';x.shadowBlur=24;const F=(w,p)=>x.font=`${w} ${p}px Onest,system-ui,sans-serif`;F(800,300);x.fillText($('suhu').textContent,60,620);F(800,78);x.fillText($('kondisi').textContent,72,730);F(500,42);x.fillText(D.l.nama.slice(0,40),72,110);x.shadowBlur=0;x.fillStyle='#f4f1ea';x.fillRect(0,900,1080,450);x.fillStyle='#14212b';F(800,50);x.fillText($('stJudul').textContent,72,1000,936);F(500,34);
  D.hari.slice(1,5).forEach((h,i)=>{const d=new Date(h.d+'T12:00Z'),X=72+i*240;x.fillStyle='#5a6771';x.fillText(HARI[d.getUTCDay()]+' '+d.getUTCDate(),X,1090);x.fillStyle='#14212b';F(800,46);x.fillText(`${bul(h.mn)}–${bul(h.mx)}°`,X,1150);F(500,34);x.fillStyle='#1f7fb5';x.fillText('hujan '+bul(h.ras*100)+'%',X,1200)});x.fillStyle='#5a6771';F(500,28);x.fillText('Teduh · '+new Date().toLocaleString('id-ID',{dateStyle:'long',timeStyle:'short'})+' · data Open-Meteo',72,1300);
  c.toBlob(async b=>{const f=new File([b],'cuaca-teduh.png',{type:'image/png'});try{if(navigator.canShare?.({files:[f]})){await navigator.share({files:[f]});return}}catch(e){if(e.name==='AbortError')return}const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5e3);toast('Gambar disimpan')},'image/png')};

if(lok)segarkan();
setInterval(()=>{if(!document.hidden&&D&&Date.now()-D.ambil>9e5)segarkan()},6e4);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&D&&Date.now()-D.ambil>9e5)segarkan()});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
