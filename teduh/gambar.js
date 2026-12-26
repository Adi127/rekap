// Ikon cuaca dan pemandangan langit di bagian atas.
// Jenis kondisi: cerah, cerahberawan, berawan, kabut, hujanringan, hujansedang, hujanlebat, badai
const KOND={cerah:'Cerah',cerahberawan:'Cerah Berawan',berawan:'Berawan',kabut:'Kabut',hujanringan:'Hujan Ringan',hujansedang:'Hujan Sedang',hujanlebat:'Hujan Lebat',badai:'Hujan Petir'};
function ikon(k,siang=true){
  const sun=siang?'<circle cx="12" cy="12" r="6.500" fill="#f6a623" stroke="none"/>':'<path d="M16 15A7.500 7.500 0 0 1 9 5a7.500 7.500 0 1 0 7 10z" fill="#c9b458" stroke="none"/>';
  const aw=(c,y=0)=>`<path transform="translate(0 ${y})" d="M9 24h14a5.500 5.500 0 0 0 .6-11A8 8 0 0 0 8.200 15 4.600 4.600 0 0 0 9 24z" fill="${c}" stroke="none"/>`;
  const tt=n=>Array.from({length:n},(_,i)=>`<path d="M${(16-(n-1)*2.5+i*5).toFixed(1)} 24l-1.600 5" stroke="#2b8fca" stroke-width="2.200"/>`).join('');
  const m={cerah:siang?'<circle cx="16" cy="16" r="7" fill="#f6a623" stroke="none"/><path d="M16 3v3M16 26v3M3 16h3M26 16h3M7 7l2 2M23 23l2 2M7 25l2-2M23 9l2-2" stroke="#f6a623" stroke-width="2.200"/>':`<g transform="translate(4 4)">${sun}</g>`,
    cerahberawan:sun+aw('#9fb4c2',2),berawan:'<g transform="translate(5 -3)">'+aw('#c3cfd6')+'</g>'+aw('#8fa5b4',2),kabut:'<path d="M5 11h22M8 16h20M4 21h20M9 26h15" stroke="#8fa5b4" stroke-width="2.600"/>',
    hujanringan:aw('#8fa5b4',-3)+tt(1),hujansedang:aw('#7990a1',-3)+tt(2),hujanlebat:aw('#5f7687',-3)+tt(3),badai:aw('#5f7687',-3)+'<path d="M17 19l-4 6h5l-3 5" stroke="#f0a020" stroke-width="2.400"/>'};
  return `<svg viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="${KOND[k]}">${m[k]}</svg>`;
}
const Langit=(()=>{
  const cv=document.getElementById('langit'),x=cv.getContext('2d');
  let W=0,H=0,s={k:'cerahberawan',mata:.6,siang:true,angin:6},awan=[],tetes=[],bint=[],kilat=0,last=0;
  const diam=matchMedia('(prefers-reduced-motion:reduce)').matches;
  let seed=7;const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(let i=0;i<9;i++)awan.push({x:r(),y:.12+r()*.4,s:.5+r()*.8,v:.4+r()*.6});
  for(let i=0;i<150;i++)tetes.push({x:r(),y:r(),v:.7+r()*.6});
  for(let i=0;i<90;i++)bint.push({x:r(),y:r()*.6,s:.4+r()*1.300});
  const PAL={siang:['#1e78b8','#7fc4e4','#d9eef0'],senja:['#33467f','#d96b5c','#f9c274'],malam:['#070f26','#132452','#2c3f70'],mendung:['#526b7c','#8399a5','#b9c5c8'],hujan:['#24384a','#456073','#7b929d'],mhujan:['#0a1420','#1a2b3a','#304556']};
  function pal(){const w=/hujan|badai/.test(s.k),m=/^berawan|kabut/.test(s.k);if(!s.siang)return w||m?PAL.mhujan:PAL.malam;if(w)return PAL.hujan;if(m)return PAL.mendung;return s.mata<.09||s.mata>.91?PAL.senja:PAL.siang}
  function gunung(y,a,f,c,o){x.fillStyle=c;x.beginPath();x.moveTo(0,H);for(let i=0;i<=W+6;i+=6){const t=i/Math.max(W,420)*f+o;x.lineTo(i,y-a*(Math.sin(t)*.5+Math.sin(t*2.300+1)*.28+Math.abs(Math.sin(t*.7+2))*.7))}x.lineTo(W,H);x.fill()}
  function gumpal(cx,cy,q,c){x.fillStyle=c;x.beginPath();for(const[a,b,rr]of[[-50,6,24],[-20,-10,34],[20,-4,30],[52,8,22]])x.moveTo(cx+a*q+rr*q,cy+b*q),x.arc(cx+a*q,cy+b*q,rr*q,0,7);x.rect(cx-52*q,cy+4*q,104*q,26*q);x.fill()}
  function gambar(t){
    if(!W)return;const p=pal(),g=x.createLinearGradient(0,0,0,H);p.forEach((c,i)=>g.addColorStop(i/2,c));x.fillStyle=g;x.fillRect(0,0,W,H);
    const hujan=/hujan|badai/.test(s.k),banyak={cerah:0,cerahberawan:3,berawan:8,kabut:4,hujanringan:7,hujansedang:9,hujanlebat:9,badai:9}[s.k];
    if(!s.siang&&banyak<5){x.fillStyle='#fff';for(const b of bint){x.globalAlpha=.4+.5*Math.abs(Math.sin(t/1400+b.x*40));x.beginPath();x.arc(b.x*W,b.y*H,b.s,0,7);x.fill()}x.globalAlpha=1}
    if(banyak<7){const m=Math.min(1,Math.max(0,s.mata)),sx=W*(.12+.76*m),sy=H*(.58-.36*Math.sin(Math.PI*m)),R=Math.min(W,520)*.1;
      if(s.siang){const h=x.createRadialGradient(sx,sy,R*.6,sx,sy,R*4);h.addColorStop(0,'#fff3c4b0');h.addColorStop(1,'#fff3c400');x.fillStyle=h;x.fillRect(0,0,W,H);x.fillStyle='#ffd65c'}else x.fillStyle='#f3ecd0';
      x.beginPath();x.arc(sx,sy,s.siang?R:R*.75,0,7);x.fill()}
    const ca=hujan?(s.siang?'#5d7483':'#263a4a'):s.siang?(/^berawan/.test(s.k)?'#a9b8be':'#f7fbfb'):'#2c3e60';
    for(let i=0;i<banyak;i++){const a=awan[i],q=a.s*Math.min(W,620)/430,X=((a.x+t*a.v*(.3+s.angin/14)*4e-6)%1)*(W+240*q)-120*q;x.globalAlpha=hujan?.82:.88;gumpal(X,a.y*H,q,ca)}x.globalAlpha=1;
    const gl=!s.siang?['#141d3a','#0f1730','#0a1022']:hujan?['#3b5361','#2c414d','#1d2f39']:['#4f8794','#2f6672','#17434e'];
    gunung(H*.80,H*.13,5,gl[0],.4);gunung(H*.87,H*.10,7.500,gl[1],2);gunung(H*.95,H*.07,10,gl[2],5);
    if(s.k==='kabut'){x.fillStyle='#e8eeee';for(let i=0;i<4;i++){x.globalAlpha=.28;const o=Math.sin(t/5000+i)*30;x.fillRect(-40+o,H*(.42+i*.12),W+80,H*.07)}x.globalAlpha=1}
    if(hujan){const n={hujanringan:45,hujansedang:95,hujanlebat:150,badai:140}[s.k],L={hujanringan:9,hujansedang:15,hujanlebat:22,badai:20}[s.k],mi=Math.min(.6,s.angin/60);x.strokeStyle='#d5ebf7';x.globalAlpha=.55;x.lineWidth=1.300;x.beginPath();for(let i=0;i<n;i++){const d=tetes[i],y=((d.y+t*d.v*.0011)%1)*(H+30)-20,X=((d.x-y/H*mi+2)%1)*W;x.moveTo(X,y);x.lineTo(X-L*mi,y+L)}x.stroke();x.globalAlpha=1}
    if(s.k==='badai'&&!diam){if(Math.random()<.004)kilat=1;if(kilat>.05){x.fillStyle=`rgba(255,255,255,${kilat*.35})`;x.fillRect(0,0,W,H);kilat*=.85}}
  }
  function ukur(){const d=Math.min(2,devicePixelRatio||1);W=cv.clientWidth;H=cv.clientHeight;cv.width=W*d;cv.height=H*d;x.setTransform(d,0,0,d,0,0);gambar(performance.now())}
  new ResizeObserver(ukur).observe(cv);
  function putar(t){if(t-last>32&&!document.hidden&&W&&scrollY<H){last=t;gambar(t)}requestAnimationFrame(putar)}
  if(!diam)requestAnimationFrame(putar);
  return{set(o){Object.assign(s,o);gambar(performance.now())},cv,get s(){return s}};
})();
