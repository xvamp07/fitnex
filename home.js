const motion = matchMedia('(prefers-reduced-motion: reduce)');

const homeMessages = [
  ['Al tuo ritmo', 'At your own pace', 'À ton rythme'],
  ['Respira e vai', 'Breathe and go', 'Respire et avance'],
  ['Ogni passo conta', 'Every step counts', 'Chaque pas compte'],
  ['Fidati di te', 'Trust yourself', 'Fais-toi confiance'],
  ['Parti da qui', 'Start right here', 'Commence ici'],
  ['Trova il tuo ritmo', 'Find your rhythm', 'Trouve ton rythme'],
  ['Un passo alla volta', 'One step at a time', 'Un pas à la fois'],
  ['La forza è tua', 'Own your strength', 'La force est en toi'],
  ['Credi in te', 'Believe in yourself', 'Crois en toi'],
  ['Oggi è un buon giorno', 'Today is a good day', 'C’est un beau jour'],
  ['Punta in alto', 'Aim high', 'Vise haut'],
  ['La costanza conta', 'Keep showing up', 'Garde le cap']
];
let messageIndex;
function nextHomeMessage() {
  const key = 'fitnex:home-message';
  try {
    if (messageIndex === undefined && sessionStorage.getItem(key) !== null) {
      messageIndex = Number(sessionStorage.getItem(key));
    }
  } catch {
    // Switching pages also works with in-memory state alone.
  }
  messageIndex = Number.isInteger(messageIndex) && messageIndex >= 0
    ? (messageIndex + 1) % homeMessages.length
    : Math.floor(Math.random() * homeMessages.length);
  try {
    sessionStorage.setItem(key, String(messageIndex));
  } catch {
    // The current page still retains its message.
  }
}
nextHomeMessage();

function homeMessage() {
  const phrases = homeMessages[messageIndex];
  return phrases[Number(state.settings.lang)] || phrases[0];
}

const casaDays = [1, 2, 4, 6];


function homePlanFor(day) {
  const weekday = new Date(day + 'T12:00:00').getDay();
  const scheduled = state.routines.filter(plan => /^ul4-dec-[0-3]$/.test(plan.id));
  const dayOf = plan => casaDays[Number(plan.id.slice(-1))];
  const chosen = state.manualPlan?.day === day && state.routines.find(plan => plan.id === state.manualPlan.id);
  if (chosen) return {plan:chosen};
  const today = scheduled.find(plan => dayOf(plan) === weekday);
  if (today) return {plan:today};
  if (!scheduled.length) return {plan:state.routines[0]};
  const distance = plan => (dayOf(plan) - weekday + 7) % 7;
  const next = scheduled.sort((a,b)=>distance(a)-distance(b))[0];
  return {next};
}

function homeWorkout(day) {
  const {plan,next} = homePlanFor(day);
  if (!state.routines.length) {
    return `<section class="today-plan plan-rest">
      <div><div class="plan-title">${ico('dumbbell')}<b>Casa v2</b></div>
        <p>Upper / Lower · <span>4 giorni a settimana</span></p></div>
      <button class="btn primary" data-action="home-casa">${ico('plus','sm')} Aggiungi schede</button>
    </section>`;
  }
  const title = plan?.name || 'Riposo';
  const picker = `
    <label class="plan-picker">
      <span>${escapeHTML(title)}</span>${ico('chevron','sm')}
      <select aria-label="Cambia scheda" id="home-plan-picker">
        <option value="">Programma automatico</option>
        ${state.routines.map(r=>`<option value="${escapeHTML(r.id)}" ${r===plan?'selected':''}>${escapeHTML(r.name)}</option>`).join('')}
      </select>
    </label>`;
  const header = `<div class="plan-title">${ico('dumbbell')}${picker}</div>`;
  const showPlan = routine => `<button class="btn plan-open" data-action="home-plan" data-id="${escapeHTML(routine.id)}">Apri scheda ${ico('arrow','sm')}</button>`;
  const exercises = safeArr(plan?.exercises).filter(exercise=>exercise?.name);
  if (!exercises.length) {
    const preview = next ? `<p><span>Prossima scheda</span> · ${escapeHTML(next.name)}</p>` : '';
    const action = showPlan(next || plan);
    return `<section class="today-plan plan-rest"><div>${header}${preview}</div>${action}</section>`;
  }

  const key = name => String(name || "").trim().toLowerCase();
  const logged = new Map();
  for (const log of state.workouts) {
    if (log.date !== day || (log.routineId && log.routineId !== plan.id)) continue;
    const name = key(log.exercise);
    logged.set(name,(logged.get(name)||0)+safeArr(log.sets).length);
  }
  const slots = exercises.map(exercise=>{
    const name = key(exercise.name);
    const target = Math.min(20,Math.max(1,Math.trunc(Number(exercise.sets))||1));
    const count = Math.min(target,logged.get(name)||0);
    logged.set(name,(logged.get(name)||0)-count);
    return {exercise,target,count};
  });
  const upcoming = slots.find(slot=>slot.count<slot.target);
  const done = slots.filter(slot=>slot.count===slot.target).length;
  const bar = slots.map(slot=>`<span><i style="width:${100*slot.count/slot.target}%"></i></span>`).join('');
  let description = `<h3>${ico('check')} <span>Scheda completata</span></h3>`;
  let logButton = '';
  if (upcoming) {
    const {exercise,target,count} = upcoming;
    const previous = state.workouts.filter(w=>w.date<day && key(w.exercise)===key(exercise.name) && safeArr(w.sets).length)
      .sort(sessionDateSort).at(-1);
    const history = previous ? `<p><span>Ultima volta</span> · ${escapeHTML(notesSeries(previous.sets))}</p>` : '';
    const remaining = target-count;
    description = `<div class="plan-caption">Prossimo esercizio</div>
      <h3>${escapeHTML(exercise.name)}</h3>
      <div class="plan-prescription">${target} × ${escapeHTML(exercise.reps)}${count ? ` · ${count}/${target} <span>serie registrate</span>` : ''}</div>
      ${history}`;
    logButton = `<button class="btn primary" data-action="home-log" data-routine="${escapeHTML(plan.id)}"
      data-exercise="${escapeHTML(exercise.name)}" data-remaining="${remaining}">${ico('plus','sm')} Registra serie</button>`;
  }
  return `<section class="today-plan">
    <div class="plan-head">${header}<span class="plan-count">${done}/${slots.length} <span>esercizi</span></span></div>
    <div class="plan-meter" aria-hidden="true">${bar}</div>
    <div class="plan-body"><div class="plan-exercise">${description}</div>
      <div class="plan-actions">${logButton}${showPlan(plan)}</div>
    </div>
  </section>`;
}

document.addEventListener('change', event=>{
  if (event.target.id !== 'home-plan-picker') return;
  const day = TODAY();
  const previous = state.manualPlan;
  state.manualPlan = event.target.value ? {day,id:event.target.value} : null;
  if (!saveState()) state.manualPlan = previous;
  $('today-plan-slot').innerHTML = homeWorkout(day);
});

function refreshHomeDay() {
  if (!homeStage.hidden && homeStage.dataset.day !== TODAY() && !view.modal) render();
}
document.addEventListener('visibilitychange',()=>{
  if (!document.hidden) refreshHomeDay();
});
window.addEventListener('pageshow',refreshHomeDay);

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
 homeStage.dataset.day = day;
 $('home-stats').innerHTML = `
 <div class="film-copy"><div class="eyeline"><i></i>${fullDate(day)}</div>
 <h1 class="home-message">${homeMessage()}<em>.</em></h1>
 <div class="launch"><button class="btn primary" data-activity="open">${ico('clock')}${state.activityTimer?'Riprendi attività':'Avvia attività'}</button><button class="btn glass" data-action="log-work">${ico('dumbbell')} Registra serie</button></div></div>
 <div class="period">Ultimi 7 giorni</div><div class="pulse">
 ${[[active.size,'/7','Giorni attivi',active.size/7],[fmt(km,1),' km','Distanza',null],[sets,'','Serie',null]].map(([n,u,label,r])=>`<div><strong style="--arc:${r===null?0:r*100}%"><span class="${String(n).length>4?'long':''}">${n}<small>${u}</small></span></strong>${label}</div>`).join('')}
 </div>`;
 return `<div class="daily-title"><h2>Oggi</h2><div><button class="jump" data-action="scan-food" aria-label="Apri scanner alimentare" title="Scansiona alimento">${ico('camera')}</button><button class="btn" data-action="add-food">${ico('plus')} Aggiungi cibo</button></div></div>
 <div id="today-plan-slot">${homeWorkout(day)}</div>
 <div class="daily-grid"><section class="daily-card"><header><h3>${ico('apple')} Nutrizione</h3>${link('nutrition','Apri il diario alimentare')}</header>
 <div class="fuel"><div class="energy" style="--fill:${pct(totals.kcal,goal)}%"><div><strong>${fmt(totals.kcal)}</strong><small>${goal?'di '+fmt(goal)+' ':''}kcal</small></div></div><div class="macros">${macro}</div></div>
 ${!goal?'<button class="goal-link" data-action="navigate" data-page="settings">Imposta obiettivi '+ico('chevron','tiny')+'</button>':''}</section>
 <section class="daily-card"><header><h3>${ico('trending')} Attività</h3>${link('analytics','Apri i progressi')}</header>
 <div class="week-label">Ultimi 7 giorni</div><div class="week">${dates.map(d=>`<div class="${active.has(d)?'done ':''}${d===day?'now':''}" aria-label="${fullDate(d)}, ${active.has(d)?'attività registrata':'nessuna attività'}"><span>${fullDate(d).slice(0,3)}</span><b>${Number(d.slice(-2))}</b></div>`).join('')}</div>
 <div class="figures"><div><b>${active.size}</b> giorni attivi</div><div><b>${fmt(km,2)}</b> km</div><div><b>${sets}</b> serie</div></div></section></div>
 <button type="button" class="home-diary" id="home-diary-copy">${ico('layers')} Copia il diario di oggi</button>
 ${balance(day)}
 <div class="shortcuts"><button data-action="navigate" data-page="workout">${ico('book')} Schede e allenamenti ${ico('chevron','sm')}</button><button data-action="navigate" data-page="nutrition">${ico('list')} Diario e pasti preferiti ${ico('chevron','sm')}</button></div>`;
}

// Keep one player mounted while Fitnex replaces page content and Home statistics.
const homeStage = document.getElementById('home-stage');
const homeVideo = document.getElementById('film');
const filmTail = document.getElementById('film-tail').getContext('2d');
const positionKey = 'fitnex:1206:position';
let resumeAt = 0;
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
    if (homeVideo.ended) {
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
  if (!homeVideo.paused) drawingTimer = setTimeout(drawTail, 125);
}

function syncFilm() {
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
  if (!window.caches || location.protocol === 'file:') return;
  if (homeVideo.src.startsWith('blob:') || (navigator.onLine && !homeVideo.error)) return;
  cachedMovie ??= caches.open('fitnex-film-1206')
    .then(cache => cache.match('./film.mp4'))
    .then(response => response?.blob())
    .finally(() => { cachedMovie = null; });
  const blob = await cachedMovie;
  if (!blob?.size || homeVideo.src.startsWith('blob:')) return;
  resumeAt = homeVideo.currentTime || resumeAt;
  homeVideo.src = URL.createObjectURL(blob);
  homeVideo.load();
}

homeVideo.defaultMuted = homeVideo.muted = true;
homeVideo.addEventListener('loadedmetadata', syncFilm);
homeVideo.addEventListener('playing', drawTail);
homeVideo.addEventListener('seeked', drawTail);
homeVideo.addEventListener('ended', () => {
  // Some mobile players emit ended instead of honoring the loop attribute.
  homeVideo.currentTime = 0;
  syncFilm();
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
