const motion = matchMedia('(prefers-reduced-motion: reduce)');

function renderOverview(){
 const day=TODAY(), totals=foodTotals(day), goal=totalSettings('calories'), dates=pastDates(7);
 const cardio=cleanActivities(state.activities).filter(a=>dates.includes(a.date));
 const strength=state.workouts.filter(w=>dates.includes(w.date));
 const active=new Set([...cardio,...strength].map(x=>x.date));
 const km=cardio.reduce((sum,a)=>sum+a.km,0);
 const sets=strength.reduce((sum,w)=>sum+safeArr(w.sets).length,0);
 const shares=macroShares(totals);
 const macro=[['protein','Proteine'],['carbs','Carboidrati'],['fat','Grassi']].map(([key,label])=>{
  return `<div class="macro"><span>${label}</span><b>${fmt(totals[key],1)} g · ${shares[key]}</b><i><em style="width:${shares.total?shares[key]:'0%'}"></em></i></div>`;
 }).join('');
 const link=(page,label)=>`<button class="jump" data-action="navigate" data-page="${page}" aria-label="${label}">${ico('arrow')}</button>`;
 $('home-stats').innerHTML = `
 <div class="film-copy"><div class="eyeline"><i></i>${fullDate(day)}</div>
 <h1>In movimento<em>.</em></h1>
 <div class="launch"><button class="btn primary" data-activity="open">${ico('clock')}${state.activityTimer?'Riprendi attività':'Avvia attività'}</button><button class="btn glass" data-action="log-work">${ico('dumbbell')} Registra serie</button></div></div>
 <div class="period">Ultimi 7 giorni</div><div class="pulse">
 ${[[active.size,'/7','Giorni attivi',active.size/7],[fmt(km,1),' km','Distanza',null],[sets,'','Serie',null]].map(([n,u,label,r])=>`<div><strong style="--arc:${r===null?0:r*100}%"><span class="${String(n).length>4?'long':''}">${n}<small>${u}</small></span></strong>${label}</div>`).join('')}
 </div>`;
 return `<div class="daily-title"><h2>Oggi</h2><div><button class="jump" data-action="scan-food" aria-label="Apri scanner alimentare" title="Scansiona alimento">${ico('camera')}</button><button class="btn" data-action="add-food">${ico('plus')} Aggiungi cibo</button></div></div>
 ${balance(day)}<div class="daily-grid"><section class="daily-card"><header><h3>${ico('apple')} Nutrizione</h3>${link('nutrition','Apri il diario alimentare')}</header>
 <div class="fuel"><div class="energy" style="--fill:${pct(totals.kcal,goal)}%"><div><strong>${fmt(totals.kcal)}</strong><small>${goal?'di '+fmt(goal)+' ':''}kcal</small></div></div><div class="macros">${macro}</div></div>
 ${!goal?'<button class="goal-link" data-action="navigate" data-page="settings">Imposta obiettivi '+ico('chevron','tiny')+'</button>':''}</section>
 <section class="daily-card"><header><h3>${ico('trending')} Attività</h3>${link('analytics','Apri i progressi')}</header>
 <div class="week-label">Ultimi 7 giorni</div><div class="week">${dates.map(d=>`<div class="${active.has(d)?'done ':''}${d===day?'now':''}" aria-label="${fullDate(d)}, ${active.has(d)?'attività registrata':'nessuna attività'}"><span>${fullDate(d).slice(0,3)}</span><b>${Number(d.slice(-2))}</b></div>`).join('')}</div>
 <div class="figures"><div><b>${active.size}</b> giorni attivi</div><div><b>${fmt(km,2)}</b> km</div><div><b>${sets}</b> serie</div></div></section></div>
 <div class="shortcuts"><button data-action="navigate" data-page="workout">${ico('book')} Schede e allenamenti ${ico('chevron','sm')}</button><button data-action="navigate" data-page="nutrition">${ico('list')} Diario e pasti preferiti ${ico('chevron','sm')}</button></div>`;
}

// Keep one player mounted while Fitnex replaces page content and Home statistics.
const homeStage = document.getElementById('home-stage');
const homeVideo = document.getElementById('film');
const filmTail = document.getElementById('film-tail').getContext('2d');
const positionKey = 'fitnex:1206:position';
let resumeAt = 0;
let finished = false;
let drawingTimer;
let cachedMovie;

try {
  const saved = Number(sessionStorage.getItem(positionKey));
  if (Number.isFinite(saved) && saved > 0) resumeAt = saved;
} catch {
  // The mounted player retains its position even if browser storage is disabled.
}

function rememberFilm() {
  try {
    if (finished || homeVideo.ended) {
      sessionStorage.removeItem(positionKey);
    } else if (homeVideo.currentTime > 0 && !resumeAt) {
      sessionStorage.setItem(positionKey, String(homeVideo.currentTime));
    }
  } catch {
    // Saving a playback position is optional.
  }
}

function pauseFilm() {
  homeVideo.pause();
  clearTimeout(drawingTimer);
  rememberFilm();
}

function drawTail() {
  clearTimeout(drawingTimer);
  if (!filmTail || homeStage.hidden || document.hidden) return;
  if (homeVideo.readyState >= 2) filmTail.drawImage(homeVideo, 0, 0, 160, 90);
  if (!homeVideo.paused && !finished) drawingTimer = setTimeout(drawTail, 125);
}

function syncFilm() {
  if (finished || homeVideo.ended) return;
  if (homeStage.hidden || document.hidden || motion.matches) {
    pauseFilm();
    return;
  }
  const rect = homeVideo.getBoundingClientRect();
  if (rect.bottom <= 0 || rect.top >= innerHeight || !rect.height) {
    pauseFilm();
    return;
  }
  if (resumeAt) {
    if (homeVideo.readyState < 1) return;
    if (resumeAt < homeVideo.duration) homeVideo.currentTime = resumeAt;
    resumeAt = 0;
  }
  if (homeVideo.paused && !homeVideo.error) {
    // On iOS a normal user gesture can retry a blocked start at the same frame.
    homeVideo.play().catch(() => {});
  }
}

async function localFilm() {
  if (finished || homeVideo.ended || !window.caches || location.protocol === 'file:') return;
  if (homeVideo.src.startsWith('blob:') || (navigator.onLine && !homeVideo.error)) return;
  cachedMovie ??= caches.open('fitnex-film-1206')
    .then(cache => cache.match('./film.mp4'))
    .then(response => response?.blob())
    .finally(() => { cachedMovie = null; });
  const blob = await cachedMovie;
  if (!blob?.size || finished || homeVideo.ended || homeVideo.src.startsWith('blob:')) return;
  resumeAt = homeVideo.currentTime || resumeAt;
  homeVideo.src = URL.createObjectURL(blob);
  homeVideo.load();
}

homeVideo.defaultMuted = homeVideo.muted = true;
homeVideo.addEventListener('loadedmetadata', syncFilm);
homeVideo.addEventListener('playing', drawTail);
homeVideo.addEventListener('seeked', drawTail);
homeVideo.addEventListener('ended', () => {
  finished = true;
  rememberFilm();
  drawTail();
});
homeVideo.addEventListener('error', () => localFilm().catch(() => {}));
window.addEventListener('offline', () => localFilm().catch(() => {}));
window.addEventListener('pagehide', pauseFilm);
window.addEventListener('pageshow', syncFilm);
document.addEventListener('visibilitychange', syncFilm);
motion.addEventListener?.('change', syncFilm);
for (const event of ['touchend','click','keydown']) {
  document.addEventListener(event, () => {
    if (homeVideo.paused && !homeStage.hidden) syncFilm();
  }, {capture:true, passive:true});
}
if ('IntersectionObserver' in window) {
  new IntersectionObserver(syncFilm).observe(homeVideo);
} else {
  window.addEventListener('scroll', syncFilm, {passive:true});
}
localFilm().catch(() => {});
