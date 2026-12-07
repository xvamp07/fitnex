const motion = matchMedia('(prefers-reduced-motion: reduce)');

function renderOverview(){
 const day=TODAY(), totals=foodTotals(day), goal=totalSettings('calories'), dates=pastDates(7);
 const cardio=cleanActivities(state.activities).filter(a=>dates.includes(a.date));
 const strength=state.workouts.filter(w=>dates.includes(w.date));
 const active=new Set([...cardio,...strength].map(x=>x.date));
 const km=cardio.reduce((sum,a)=>sum+a.km,0);
 const sets=strength.reduce((sum,w)=>sum+safeArr(w.sets).length,0);
 const macro=[['protein','Proteine'],['carbs','Carboidrati'],['fat','Grassi']].map(([key,label])=>{
  const target=totalSettings(key);
  return `<div class="macro"><span>${label}</span><b>${fmt(totals[key],1)}${target?' / '+fmt(target):''} g</b><i><em style="width:${pct(totals[key],target)}%"></em></i></div>`;
 }).join('');
 const link=(page,label)=>`<button class="jump" data-action="navigate" data-page="${page}" aria-label="${label}">${ico('arrow')}</button>`;
 return `<section class="cinema" aria-label="Allenamento">
 <video id="film" autoplay muted playsinline webkit-playsinline loop preload="auto" poster="./film.jpg" src="./film.mp4" aria-hidden="true"></video>
 <div class="film-copy"><div class="eyeline"><i></i>${fullDate(day)}</div>
 <h1>In movimento<em>.</em></h1>
 <div class="launch"><button class="btn primary" data-activity="open">${ico('clock')}${state.activityTimer?'Riprendi attività':'Avvia attività'}</button><button class="btn glass" data-action="log-work">${ico('dumbbell')} Registra serie</button></div></div>
 <div class="period">Ultimi 7 giorni</div><div class="pulse">
 ${[[active.size,'/7','Giorni attivi',active.size/7],[fmt(km,1),' km','Distanza',null],[sets,'','Serie',null]].map(([n,u,label,r])=>`<div><strong style="--arc:${r===null?0:r*100}%"><span class="${String(n).length>4?'long':''}">${n}<small>${u}</small></span></strong>${label}</div>`).join('')}
 </div></section>
 <div class="daily-title"><h2>Oggi</h2><div><button class="jump" data-action="scan-food" aria-label="Apri scanner alimentare" title="Scansiona alimento">${ico('camera')}</button><button class="btn" data-action="add-food">${ico('plus')} Aggiungi cibo</button></div></div>
 ${balance(day)}<div class="daily-grid"><section class="daily-card"><header><h3>${ico('apple')} Nutrizione</h3>${link('nutrition','Apri il diario alimentare')}</header>
 <div class="fuel"><div class="energy" style="--fill:${pct(totals.kcal,goal)}%"><div><strong>${fmt(totals.kcal)}</strong><small>${goal?'di '+fmt(goal)+' ':''}kcal</small></div></div><div class="macros">${macro}</div></div>
 ${!goal?'<button class="goal-link" data-action="navigate" data-page="settings">Imposta obiettivi '+ico('chevron','tiny')+'</button>':''}</section>
 <section class="daily-card"><header><h3>${ico('trending')} Attività</h3>${link('analytics','Apri i progressi')}</header>
 <div class="week-label">Ultimi 7 giorni</div><div class="week">${dates.map(d=>`<div class="${active.has(d)?'done ':''}${d===day?'now':''}" aria-label="${fullDate(d)}, ${active.has(d)?'attività registrata':'nessuna attività'}"><span>${fullDate(d).slice(0,3)}</span><b>${Number(d.slice(-2))}</b></div>`).join('')}</div>
 <div class="figures"><div><b>${active.size}</b> giorni attivi</div><div><b>${fmt(km,2)}</b> km</div><div><b>${sets}</b> serie</div></div></section></div>
 <div class="shortcuts"><button data-action="navigate" data-page="workout">${ico('book')} Schede e allenamenti ${ico('chevron','sm')}</button><button data-action="navigate" data-page="nutrition">${ico('list')} Diario e pasti preferiti ${ico('chevron','sm')}</button></div>`;
}



let movieURL,readingMovie;
async function localFilm(){
 if(!window.caches||location.protocol==='file:')return;
 if(!movieURL){
  readingMovie??=caches.open('fitnex-film-1206').then(c=>c.match('./film.mp4')).then(async r=>{
   if(!r)return;
   const blob=await r.blob();
   if(blob.size)movieURL=URL.createObjectURL(blob);
  }).finally(()=>{readingMovie=null});
  await readingMovie;
 }
 const v=$('film');
 if(v&&movieURL&&v.src!==movieURL&&(v.paused||!navigator.onLine||v.error)){
  const position=v.currentTime;
  if(position>0)v.addEventListener('loadedmetadata',()=>{v.currentTime=position},{once:true});
  v.src=movieURL;v.load();syncFilm();
 }
}
window.addEventListener('offline',()=>localFilm().catch(()=>{}));
function syncFilm(){
 const v=$('film');if(!v)return;
 v.muted=v.defaultMuted=v.playsInline=v.loop=true;
 if(!v.dataset.ready){
  v.dataset.ready='1';
  const fallback=()=>{if(!motion.matches&&v.isConnected)v.parentElement.classList.add('film-fallback')};
  v.addEventListener('playing',()=>v.parentElement?.classList.remove('film-fallback'));
  v.addEventListener('error',fallback);
  v.addEventListener('waiting',()=>setTimeout(()=>{if(v.readyState<3)fallback()},900));
  v.addEventListener('pause',()=>{if(!document.hidden)fallback()});
  setTimeout(()=>{if(v.readyState<3||v.paused)fallback()},1800);
  localFilm().catch(()=>{});
  const alt=document.createElement('div');alt.className='mobile-film';alt.setAttribute('aria-hidden','true');v.after(alt);
  const layer=document.createElement('canvas');
  layer.className='film-tail';layer.width=160;layer.height=90;
  layer.setAttribute('aria-hidden','true');v.after(layer);
  const ctx=layer.getContext('2d');
  let timer;
  function draw(){
   clearTimeout(timer);
   if(!v.isConnected||document.hidden||v.paused)return;
   if(ctx&&v.readyState>=2)ctx.drawImage(v,0,0,160,90);
   timer=setTimeout(draw,125);
  }
  v.addEventListener('playing',draw);
  if(!v.paused)draw();
 }
 if(document.hidden||motion.matches){v.pause();v.parentElement.classList.remove('film-fallback');return}
 if(v.paused)v.play().catch(()=>{if(v.paused&&!motion.matches&&v.isConnected&&!document.hidden)v.parentElement.classList.add('film-fallback')});
}
for(const event of ['visibilitychange','touchend','click','keydown'])
 document.addEventListener(event,syncFilm,{capture:true,passive:true});
window.addEventListener('pageshow',syncFilm);
motion.addEventListener?.('change',syncFilm);
