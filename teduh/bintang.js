window.Bintang=(()=>{
  const el=id=>document.getElementById(id),cv=el('bintang'),x=cv.getContext('2d'),R=Math.PI/180;
  let W,H,dat=null,az=0,alt=35,fov=80,T=new Date(),hari0,garis=1,nama=1,kota=0,gy=0,benda=[],rot,aktif=0,obs,antre=0,pilih=null;
  const PL=[['Moon','Bulan','#f4eccf',9],['Venus','Venus','#fff6d8',5],['Jupiter','Jupiter','#ffe0b0',5],['Mars','Mars','#ff9470',4],['Saturn','Saturnus','#f3dc9c',4],['Mercury','Merkurius','#d8d8d8',3],['Sun','Matahari','#ffd65c',12]];
  const vek=(ra,de)=>[Math.cos(de*R)*Math.cos(ra*R),Math.cos(de*R)*Math.sin(ra*R),Math.sin(de*R)];
  const skrip=u=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=no;document.body.append(s)});
  async function siap(){if(!window.Astronomy)await skrip('lib/astronomy.min.js');if(!dat){const j=await(await fetch('data/bintang.json')).json();j.s=j.s.map(s=>({v:vek(s[0],s[1]),m:s[2],c:s[3]>1.2?'#ffc9a0':s[3]>.6?'#ffeccb':s[3]<0?'#c4d8ff':'#f4f6ff',n:s[4]}));j.l=j.l.map(g=>g.map(p=>vek(...p)));j.c=j.c.map(c=>({n:c[0],v:vek(c[1],c[2])}));dat=j}}
  const siang12=d=>{const q=new Date(d);if(q.getHours()<12)q.setDate(q.getDate()-1);q.setHours(12,0,0,0);return q};
  async function buka(){aktif=1;const l=lok||{lat:-6.92,lon:107.61,nama:'Bandung'};el('bInfo').textContent='Memuat bintang…';try{await siap()}catch{el('bInfo').textContent='Peta bintang belum bisa dimuat. Cek koneksi.';return}
    obs=new Astronomy.Observer(l.lat,l.lon,0);ukur();const n=new Date();hari0=siang12(n);const m=Astronomy.Horizon(n,obs,...rd('Sun',n)).altitude;T=m>-8?new Date(new Date(n).setHours(19,0,0,0)):n;if(T<n&&m>-8&&n.getHours()>=19)T=n;hari0=siang12(T);hitung();const t=benda.find(b=>b.alt>15&&b.id!=='Sun');if(t){az=t.az;alt=Math.min(70,t.alt)}perbarui()}
  const rd=(b,t)=>{const e=Astronomy.Equator(b,t,obs,true,true);return[e.ra,e.dec]};
  function hitung(){const r=Astronomy.Rotation_EQJ_HOR(Astronomy.MakeTime(T),obs).rot;rot=v=>{const a=r[0][0]*v[0]+r[1][0]*v[1]+r[2][0]*v[2],b=r[0][1]*v[0]+r[1][1]*v[1]+r[2][1]*v[2],c=r[0][2]*v[0]+r[1][2]*v[1]+r[2][2]*v[2];return[a,-b,c]};
    benda=PL.map(p=>{const h=Astronomy.Horizon(T,obs,...rd(p[0],T),'normal');return{id:p[0],n:p[1],c:p[2],r:p[3],az:h.azimuth,alt:h.altitude,h:[Math.cos(h.altitude*R)*Math.cos(h.azimuth*R),Math.cos(h.altitude*R)*Math.sin(h.azimuth*R),Math.sin(h.altitude*R)]}})}
  const mata=s=>{const k=['utara','timur laut','timur','tenggara','selatan','barat daya','barat','barat laut'];return k[Math.round(s/45)%8]};
  function perbarui(){hitung();const up=benda.filter(b=>b.alt>5&&b.id!=='Sun'),su=benda.find(b=>b.id==='Sun').alt;let s=su>-6?'Langit masih terang di jam ini.':up.length?up.map(b=>b.n+' di '+mata(b.az)).join(', ')+'.':'Tidak ada planet terang di jam ini.';
    if(typeof D!=='undefined'&&D){const j=D.jam.find(j=>Math.abs(new Date(j.w+':00Z')-D.k.utc_offset_seconds*1e3-T)<18e5);if(j)s+=` Prakiraan awan ${Math.round(j.aw)}%${j.aw>70?', kemungkinan tertutup':j.aw<35?', cocok buat lihat bintang':''}.`}
    if(!pilih)el('bInfo').textContent=s;el('bJam').textContent=T.toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});el('bGeser').value=Math.round((T-hari0)/6e4);
    el('bBenda').innerHTML=up.map(b=>`<button data-b="${b.id}">${b.n}</button>`).join('');gambar()}
  function ukur(){const d=Math.min(2,devicePixelRatio||1);W=cv.clientWidth;H=cv.clientHeight;cv.width=W*d;cv.height=H*d;x.setTransform(d,0,0,d,0,0)}
  function gambar(){if(!antre&&aktif){antre=1;requestAnimationFrame(()=>{antre=0;lukis()})}}
  function lukis(){if(!dat||!rot||!W)return;const cA=Math.cos(az*R),sA=Math.sin(az*R),cH=Math.cos(alt*R),sH=Math.sin(alt*R),f=[cH*cA,cH*sA,sH],r=[-sA,cA,0],u=[-sH*cA,-sH*sA,cH],S=Math.min(W,H)/2/(2*Math.tan(fov*R/4));
    const pr=h=>{const d=1+h[0]*f[0]+h[1]*f[1]+h[2]*f[2];if(d<.35)return null;return[W/2+2*(h[0]*r[0]+h[1]*r[1])/d*S,H/2-2*(h[0]*u[0]+h[1]*u[1]+h[2]*u[2])/d*S]};
    const su=benda.find(b=>b.id==='Sun').alt,g=x.createLinearGradient(0,0,0,H);(su>-1?['#1b4f86','#5b93bd']:su>-12?['#0a1636','#3b3f6e']:kota?['#10142a','#3a3040']:['#030713','#0e1a3a']).forEach((c,i)=>g.addColorStop(i,c));x.fillStyle=g;x.fillRect(0,0,W,H);
    const lim=su>-1?1:su>-12?3:kota?3.2:5.2;
    if(garis){x.strokeStyle='#6f8fd088';x.lineWidth=1;x.beginPath();for(const s of dat.l){let p=null;for(const v of s){const q=pr(rot(v));if(p&&q){x.moveTo(...p);x.lineTo(...q)}p=q}}x.stroke()}
    const zoom=Math.sqrt(80/fov);kena=[];for(const s of dat.s){if(s.m>lim)break;const h=rot(s.v);if(h[2]<-.02)continue;const p=pr(h);if(!p||p[0]<-5||p[0]>W+5||p[1]<-5||p[1]>H+5)continue;x.globalAlpha=Math.min(1,1.15-s.m*.13);x.fillStyle=s.c;x.beginPath();x.arc(p[0],p[1],Math.max(.6,(2.9-s.m*.45)*zoom),0,7);x.fill();if(s.n){kena.push([p,s.n,h]);if(nama&&s.m<1.7){x.globalAlpha=.85;x.font='13px Onest,sans-serif';x.fillText(s.n,p[0]+8,p[1]+4)}}}x.globalAlpha=1;
    if(nama&&garis){x.font='600 14px Onest,sans-serif';x.fillStyle='#9db6f0';x.textAlign='center';for(const c of dat.c){const h=rot(c.v);if(h[2]<.05)continue;const p=pr(h);if(p)x.fillText(c.n,...p)}x.textAlign='left'}
    for(const b of benda){if(b.alt<-1)continue;const p=pr(b.h);if(!p)continue;const gl=x.createRadialGradient(...p,b.r*.5,...p,b.r*3);gl.addColorStop(0,b.c+'88');gl.addColorStop(1,b.c+'00');x.fillStyle=gl;x.beginPath();x.arc(...p,b.r*3,0,7);x.fill();x.fillStyle=b.c;x.beginPath();x.arc(...p,b.r,0,7);x.fill();
      if(b.id==='Moon'){const ph=Astronomy.MoonPhase(T);b.ph=ph}x.font='600 15px Onest,sans-serif';x.fillText(b.n,p[0]+b.r+6,p[1]+5);kena.push([p,b.n,b.h,b])}
    x.fillStyle='#05080f';x.beginPath();let a0=1;for(let a=-88;a<=88;a+=4){const q=(az+a)*R,b=.018*(1+Math.sin(q*9)*.5+Math.sin(q*23)*.3),p=pr([Math.cos(q),Math.sin(q),b]);if(!p)continue;a0?x.moveTo(-9999,p[1]):0;a0=0;x.lineTo(...p)}if(!a0){x.lineTo(9999,H*4);x.lineTo(-9999,H*4);x.fill()}
    x.font='800 16px Onest,sans-serif';x.fillStyle='#ffb59a';x.textAlign='center';['U','TL','T','TG','S','BD','B','BL'].forEach((n,i)=>{const p=pr([Math.cos(i*45*R),Math.sin(i*45*R),-.03]);if(p)x.fillText(n,p[0],p[1]+6)});x.textAlign='left'}
  let kena=[];const jari=new Map();let ger=0,jr=0;
  cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);jari.set(e.pointerId,[e.clientX,e.clientY]);if(jari.size===1)ger=0;jr=0};
  cv.onpointermove=e=>{const p=jari.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];ger+=Math.abs(dx)+Math.abs(dy);jari.set(e.pointerId,[e.clientX,e.clientY]);if(jari.size===2){const[a,b]=[...jari.values()],j=Math.hypot(a[0]-b[0],a[1]-b[1]);if(jr)zum(jr/j);jr=j}else{if(gy&&ger>12)gyro(0);if(!gy){const k=fov/Math.min(W,H);az=(az-dx*k/Math.max(.35,Math.cos(alt*R))+360)%360;alt=Math.max(-8,Math.min(89,alt+dy*k))}}gambar()};
  const zum=k=>{fov=Math.max(18,Math.min(120,fov*k));gambar()};
  cv.onpointerup=cv.onpointercancel=e=>{jari.delete(e.pointerId);jr=0;if(e.type==='pointerup'&&ger<8){let b=null,m=30;for(const k of kena){const d=Math.hypot(k[0][0]-e.offsetX,k[0][1]-e.offsetY);if(d<m){m=d;b=k}}info(b)}};
  cv.addEventListener('wheel',e=>{e.preventDefault();zum(e.deltaY>0?1.1:.9)},{passive:false});
  function info(b){pilih=b;if(!b)return perbarui();const h=b[2],A=(Math.atan2(h[1],h[0])/R+360)%360;let s=`${b[1]}: arah ${mata(A)}, tinggi ${Math.round(Math.asin(h[2])/R)}° dari ufuk.`;
    if(b[3]){const f=(d,n)=>{const t=Astronomy.SearchRiseSet(b[3].id,obs,d,hari0,1);return t?` ${n} ${t.date.toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})}.`:''};s+=f(1,'Terbit')+f(-1,'Terbenam');if(b[3].id==='Moon'){const i=Astronomy.Illumination('Moon',T).phase_fraction;s+=` Tersinari ${Math.round(i*100)}%.`}}el('bInfo').textContent=s}
  el('bBenda').onclick=e=>{const b=benda.find(q=>q.id===e.target.dataset.b);if(!b)return;gyro(0);az=b.az;alt=Math.min(85,b.alt);gambar();info([0,b.n,b.h,b])};
  el('bGeser').oninput=e=>{pilih=null;T=new Date(+hari0+e.target.value*6e4);perbarui()};
  const geser=n=>()=>{pilih=null;T=new Date(+T+n*864e5);hari0=siang12(T);perbarui()};el('bMundur').onclick=geser(-1);el('bMaju').onclick=geser(1);el('bKini').onclick=()=>{pilih=null;T=new Date();hari0=siang12(T);perbarui()};
  const tg=(id,fn)=>el(id).onclick=()=>{fn();el(id).classList.toggle('on');gambar()};tg('bGaris',()=>garis^=1);tg('bNama',()=>nama^=1);tg('bKota',()=>kota^=1);
  let dapat=0;function arah(e){if(e.alpha==null||(!e.absolute&&e.webkitCompassHeading==null))return;dapat=1;const al=(e.webkitCompassHeading!=null?360-e.webkitCompassHeading:e.alpha)*R,b=e.beta*R,g=e.gamma*R,E=-(Math.cos(al)*Math.sin(g)+Math.sin(al)*Math.sin(b)*Math.cos(g)),N=-(Math.sin(al)*Math.sin(g)-Math.cos(al)*Math.sin(b)*Math.cos(g)),U=-Math.cos(b)*Math.cos(g),na=(Math.atan2(E,N)/R+360)%360,nh=Math.asin(Math.max(-1,Math.min(1,U)))/R;az=(az+((na-az+540)%360-180)*.2+360)%360;alt=Math.max(-20,Math.min(89,alt+(nh-alt)*.2));gambar()}
  const EV='ondeviceorientationabsolute'in window?'deviceorientationabsolute':'deviceorientation';
  async function gyro(on){if(!on){if(gy){gy=0;removeEventListener(EV,arah);el('bGyro').classList.remove('on')}return}try{if(window.DeviceOrientationEvent?.requestPermission&&await DeviceOrientationEvent.requestPermission()!=='granted')throw 0}catch{return toast('Izin sensor arah ditolak')}gy=1;dapat=0;el('bGyro').classList.add('on');addEventListener(EV,arah);setTimeout(()=>{if(gy&&!dapat){gyro(0);toast('Sensor kompas tidak terbaca di perangkat ini')}},2500)}
  el('bGyro').onclick=()=>gyro(!gy);
  new ResizeObserver(()=>{if(aktif&&cv.clientWidth){ukur();gambar()}}).observe(cv);
  return{buka,stop(){aktif=0;gyro(0)}};
})();
