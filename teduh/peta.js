window.Peta=(()=>{
  let map,lap='ir',fr=[],tl=[],i=0,tm=null,dot,no=0;const el=id=>document.getElementById(id);
  const KET={ir:'Abu-abu gelap: cerah atau awan rendah. Terang sampai berwarna: awan makin tinggi dan dingin, bisa jadi badai.',vis:'Foto cahaya tampak dari Himawari-9. Gelap di malam hari.',radar:'Biru muda ringan, biru tua sedang, kuning sampai merah lebat. Sebagian wilayah tidak terjangkau radar.'};
  const G={ir:['Himawari_AHI_Band13_Clean_Infrared',6],vis:['Himawari_AHI_Band3_Red_Visible_1km',7]};
  let lib;const pustaka=()=>window.L?Promise.resolve():lib??=new Promise((ok,no)=>{const s=document.createElement('script');s.src='lib/leaflet.js';s.onload=ok;s.onerror=()=>{lib=null;no()};document.body.append(s)});
  async function buka(){
    try{await pustaka()}catch{return toast('Peta belum bisa dimuat')}
    const c=lok?[lok.lat,lok.lon]:[-6.9,107.6];
    if(!map){map=L.map('peta',{zoomControl:false,minZoom:4,maxZoom:11}).setView(c,7);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap',maxZoom:19}).addTo(map);dot=L.circleMarker(c,{radius:8,color:'#fff',weight:3,fillColor:'#e0592a',fillOpacity:1}).addTo(map);muat()}
    else{map.invalidateSize();if(!dot.getLatLng().equals(c)){dot.setLatLng(c);map.setView(c,7)}muat()}}
  async function muat(){
    stop();const n=++no;tl.forEach(t=>t&&map.removeLayer(t));tl=[];el('petaKet').textContent=KET[lap];el('petaJam').textContent='…';
    if(lap==='radar'){try{const j=await ambil('https://api.rainviewer.com/public/weather-maps.json');if(n!==no)return;fr=j.radar.past.slice(-9).map(f=>({t:f.time*1e3,u:`${j.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png`,z:7,a:'Radar © RainViewer'}))}catch{if(n===no){el('petaJam').textContent='–';el('petaKet').textContent='Radar belum bisa diambil. Coba lagi sebentar.'}return}}
    else{const b=Math.floor((Date.now()-50*6e4)/6e5)*6e5;fr=Array.from({length:9},(_,q)=>{const t=b-(8-q)*18e5,s=new Date(t).toISOString().slice(0,19)+'Z',[nm,z]=G[lap];return{t,z,u:`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${nm}/default/${s}/GoogleMapsCompatible_Level${z}/{z}/{y}/{x}.png`,a:'Himawari-9 via NASA GIBS'}})}
    el('frame').max=fr.length-1;tampil(fr.length-1)}
  function lapis(q){const f=fr[q];return tl[q]??=L.tileLayer(f.u,{maxNativeZoom:f.z,maxZoom:11,opacity:0,attribution:f.a,zIndex:5}).addTo(map)}
  function tampil(q){i=q;lapis(q);tl.forEach((t,k)=>t&&t.setOpacity(k===q?(lap==='radar'?.75:.8):0));el('frame').value=q;el('petaJam').textContent=new Date(fr[q].t).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})}
  function stop(){clearInterval(tm);tm=null;el('putar').textContent='Putar'}
  el('putar').onclick=()=>{if(tm)return stop();if(!fr.length||!map)return;fr.forEach((_,q)=>lapis(q));el('putar').textContent='Henti';tm=setInterval(()=>tampil((i+1)%fr.length),700)};
  el('frame').oninput=e=>{stop();if(fr.length&&map)tampil(+e.target.value)};
  seg('segPeta',d=>{lap=d.l;if(map)muat()});
  return{buka,stop};
})();
