let logDay='',logQuery='';
const palettes={Titanium:'#cad4df',Pistacchio:'#d0ed83',Vaniglia:'#ead89f'};
function colors(){return `<label class="field">Lingua<select id="language">${['Italiano','English','Français'].map((n,i)=>'<option value="'+i+'" '+(i===Number(state.settings.lang||0)?'selected':'')+'>'+n+'</option>').join('')}</select></label><h3>Colore Fitnex</h3><div class="tones">${Object.entries(palettes).map(([n,c])=>'<button class="btn" aria-pressed="'+((Object.hasOwn(palettes,state.settings.tone)?state.settings.tone:'Titanium')===n)+'" data-tone="'+n+'"><i style="background:'+c+'"></i>'+n+'</button>').join('')}</div>`}
document.addEventListener('change',e=>{if(e.target.id==='language'){state.settings.lang=Number(e.target.value);saveState();location.reload()}})
function historyRows(){return state.workouts.slice().reverse().filter(w=>w.date===(logDay||TODAY())&&w.exercise.toLowerCase().includes(logQuery.toLowerCase())).map(w=>workRow(w,true)).join('')||'Nessun esercizio per questa ricerca.'}
function journal(){return `<section class="span-12 panel panel-pad"><h2>Registro esercizi</h2><label class="field">Giorno<input type="date" id="logDay" value="${logDay||TODAY()}"></label><label class="field">Cerca nel giorno<input id="logQuery" placeholder="Es. squat" value="${escapeHTML(logQuery)}"></label><div id="records" style="max-height:340px;overflow:auto;padding:12px 0">${historyRows()}</div></section>`}
function progress(name){const rows=liftHistory(name);return rows.length?'<b>'+escapeHTML(name)+'</b> · Miglior carico per registrazione<div class="chart-wrap">'+lineChart(rows.slice(-12))+'</div>'+rows.slice(-3).reverse().map(w=>shortDate(w.date)+' · '+escapeHTML(notesSeries(w.sets))).join('<br>'):'Nessuna serie precedente'}

function liftKey(name) {
  return String(name ?? '').trim().replace(/\s+/g,' ').toLowerCase();
}

function liftHistory(name) {
  const key = liftKey(name);
  return key ? state.workouts.filter(w => liftKey(w.exercise) === key && safeArr(w.sets).length).sort(sessionDateSort) : [];
}

function liftDate(day) {
  const locale = ['it-IT','en-GB','fr-FR'][Number(state.settings.lang)||0];
  return escapeHTML(new Date(day+'T12:00:00').toLocaleDateString(locale,{day:'numeric',month:'short'}));
}

function liftPlot(rows, values) {
  const last = values.slice(-10);
  const low = Math.min(...last), high = Math.max(...last);
  const points = last.map((v,i)=>[36 + 238*i/(last.length-1), high===low ? 42 : 73-62*(v-low)/(high-low)]);
  const path = points.map(p=>p.join(',')).join(' ');
  return `<div class="lift-plot">
    <svg viewBox="0 0 280 84" aria-hidden="true">
      <path d="M36 11H274M36 42H274M36 73H274" stroke="currentColor" opacity=".16" stroke-dasharray="3 4"/>
      <g fill="currentColor" font-size="10">
        ${high===low ? `<text x="0" y="45">${fmt(high,2)}</text>` : `<text x="0" y="14">${fmt(high,2)}</text><text x="0" y="76">${fmt(low,2)}</text>`}
      </g>
      <polygon points="36,83 ${path} 274,83" fill="currentColor" opacity=".065"/>
      <polyline points="${path}" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.6" fill="none" pathLength="1"/>
      ${points.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i===last.length-1?4.6:3}" fill="currentColor"><title>${liftDate(rows[rows.length-last.length+i].date)} · ${fmt(last[i],2)}</title></circle>`).join('')}
    </svg>
    <div><span>${liftDate(rows[rows.length-last.length].date)}</span><span>${liftDate(rows[rows.length-1].date)}</span></div>
  </div>`;
}

function liftStats(name) {
  const rows = liftHistory(name);
  if (!rows.length) return `<div class="lift-empty">${ico('trending')}<span>Registra la prima serie per vedere qui i tuoi progressi.</span></div>`;
  // For unweighted exercises, compare the highest rep count in a single set.
  const weighted = rows.some(w=>bestKg(w)>0);
  const values = rows.map(w=>weighted ? bestKg(w) : Math.max(...liftParts(w.sets).map(s=>num(s.reps))));
  const unit = weighted ? 'kg' : 'rep';
  const latest = values[values.length-1];
  const change = rows.length>1 ? Math.round((latest - values[values.length-2])*100)/100 : null;
  const sets = w=>weighted||w.sets.some(s=>safeArr(s.drops).length) ? notesSeries(w.sets) : w.sets.map(s=>fmt(s.reps)).join(' / ')+' rep';
  return `<div class="lift-stats">
    <div class="lift-caption">${weighted?'Carico massimo per registrazione':'Ripetizioni massime per serie'}</div>
    <div class="lift-metrics">
      <div><span>Ultimo</span><strong>${fmt(latest,2)} <small>${unit}</small></strong></div>
      <div><span>Massimo</span><strong>${fmt(Math.max(...values),2)} <small>${unit}</small></strong></div>
      <div><span>Variazione</span><strong>${rows.length<2?'—':`${change>0?'+':''}${fmt(change,2)} <small>${unit}</small>`}</strong></div>
    </div>
    ${rows.length>1 ? liftPlot(rows,values) : '<p class="lift-next">Il grafico apparirà dalla seconda registrazione.</p>'}
    <div class="lift-recent">
      ${rows.slice(-3).reverse().map(w=>`<div><time datetime="${escapeHTML(w.date)}">${liftDate(w.date)}</time><span>${escapeHTML(sets(w))}</span></div>`).join('')}
    </div>
  </div>`;
}

function routineLift(routine,ex,index) {
  const open = view.openLift?.routine === routine.id && view.openLift?.id === ex.id;
  const name = escapeHTML(ex.name), rid = escapeHTML(routine.id), eid = escapeHTML(ex.id);
  return `<div class="lift-item${open?' is-open':''}">
    <div class="exercise-line">
      <button type="button" class="lift-toggle" id="lift-btn-${index}" data-action="toggle-lift" data-exercise="${name}" data-routine="${rid}" data-id="${eid}" aria-expanded="${open}" aria-controls="lift-panel-${index}">
        <span class="lift-label"><span class="exercise-name">${name}</span>
          <span class="exercise-target">${fmt(ex.sets)} × ${escapeHTML(ex.reps)}</span>
        </span>${ico('chevron','lift-arrow')}
      </button>
      <button class="btn sm primary lift-log" data-action="log-work" data-exercise="${name}" data-routine="${rid}">${ico('plus','sm')} Log</button>
    </div>
    <div class="lift-panel" id="lift-panel-${index}" role="region" aria-labelledby="lift-btn-${index}" ${open?'':'inert aria-hidden="true"'}>
      <div class="lift-inner">
        <div class="lift-data">${open?liftStats(ex.name):''}</div>
        <div class="lift-tools">
          <button type="button" data-action="edit-routine-exercise" data-routine="${rid}" data-id="${eid}">${ico('edit','sm')} Modifica esercizio</button>
          <button type="button" data-action="remove-routine-exercise" data-routine="${rid}" data-id="${eid}" aria-label="Rimuovi esercizio">${ico('trash','sm')}</button>
        </div>
      </div>
    </div>
  </div>`;
}

function toggleLift(button) {
  const item = button.closest('.lift-item');
  const current = item.parentElement.querySelector('.lift-item.is-open');
  const panel = item.querySelector('.lift-panel');
  const before = item.getBoundingClientRect().top;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (current) {
    current.querySelector('.lift-toggle').setAttribute('aria-expanded','false');
    const old = current.querySelector('.lift-panel');
    old.setAttribute('inert','');
    old.setAttribute('aria-hidden','true');
    current.classList.remove('is-open');
    view.openLift = null;
    if (item === current) return;
    // Keep the new row anchored under the finger when a panel above it closes.
    old.getAnimations().forEach(a=>a.finish());
    const shift = item.getBoundingClientRect().top - before;
    if (shift) window.scrollBy({top:shift,behavior:'instant'});
  }
  const {exercise,routine,id} = button.dataset;
  view.openLift = {routine,id};
  view.selectedExercise = exercise;
  panel.querySelector('.lift-data').innerHTML = liftStats(exercise);
  panel.removeAttribute('inert');
  panel.removeAttribute('aria-hidden');
  button.setAttribute('aria-expanded','true');
  item.classList.add('is-open');
  // Reveal the graph even when tapping the last exercise just above the tab bar.
  const bounds = button.getBoundingClientRect();
  const bottom = Math.min(innerHeight,$('mobileNav').getBoundingClientRect().top || innerHeight);
  const overflow = bounds.bottom + panel.firstElementChild.scrollHeight + 24 - bottom;
  const delta = Math.min(overflow, bounds.top-24);
  if (delta>0 || bounds.top<0) window.scrollBy({top:bounds.top<0?bounds.top-24:delta,behavior:reduce?'instant':'smooth'});
}

function liftMatches(query='') {
  const key = liftKey(query);
  const names = new Map();
  for (const w of state.workouts) {
    const k = liftKey(w.exercise);
    if (k && k.includes(key) && !names.has(k)) names.set(k,w.exercise.trim());
  }
  return [...names.values()].sort((a,b)=>a.localeCompare(b)).map(n=>`<button type="button" class="btn sm exercise-name" data-lift="${escapeHTML(n)}">${escapeHTML(n)}</button>`).join('');
}

function finder() {
  const inPlan = view.page==='workout' && state.routines.some(r=>safeArr(r.exercises).length);
  if (inPlan && !state.workouts.length) return '';
  const selected = liftHistory(view.selectedExercise).length ? view.selectedExercise : '';
  const content = `<div class="lift-library">
    <label class="field">Cerca esercizio<input type="search" id="findLift" placeholder="Scrivi squat…" value="${escapeHTML(selected)}"></label>
    <div id="matches">${liftMatches()}</div>
    <div id="curve">${selected ? liftStats(selected) : ''}</div>
  </div>`;
  return inPlan ? `<details class="panel panel-pad lift-archive"><summary>Tutti gli esercizi registrati</summary>${content}</details>` :
    `<section class="panel panel-pad"><h2>Progressione dei carichi</h2>${content}</section>`;
}

function balance(day){
 const st=state.settings,n=foodTotals(day).kcal,g=totalSettings('calories'),m=st.adult?totalSettings('maintenance'):null;
 return `<section class="panel panel-pad plus"><h2>Il mio giorno</h2><p>${fmt(n)} kcal registrate ${g?' · '+fmt(Math.abs(g-n))+' kcal '+(g>=n?'al riferimento':'oltre il riferimento'):''}</p>
 ${m?`<p>Obiettivo · ${escapeHTML(st.intent||'Mantenimento')}<br>Rispetto al mantenimento di ${fmt(m)} kcal · ${n===m?'in pari':fmt(Math.abs(n-m))+' kcal '+(n<m?'sotto':'sopra')}</p><small>Confronto indicativo a diario completo. Il mantenimento include il movimento abituale. Non sommiamo di nuovo passi o allenamenti.</small>`:''}
 <form id="stepsForm" data-day="${day}"><label class="field">Passi totali · ${shortDate(day)}<input type="number" min="0" max="200000" required name="steps" value="${Number(state.steps?.[day])||0}"></label><button class="btn">Salva passi</button> <button type="button" class="btn" data-walk>Camminata</button></form>
 <button class="goal-link" data-action="navigate" data-page="settings">Obiettivi →</button></section>`}
function prefs(){let st=state.settings;return `<label><input type="checkbox" name="adult" ${st.adult?'checked':''}> Ho almeno 18 anni e voglio le stime per adulti</label><fieldset id="adultFields" ${st.adult?'':'disabled hidden'}><legend>Confronto facoltativo</legend><label class="field">Obiettivo<select name="intent">${['Mantenimento','Deficit','Surplus'].map(n=>'<option '+(st.intent===n?'selected':'')+'>'+n+'</option>').join('')}</select></label><label class="field">Mantenimento giornaliero stimato, attività inclusa (kcal)<input name="maintenance" type="number" min="1" max="10000" value="${Number(st.maintenance)||''}"></label><label class="field">Peso per stimare la camminata (kg)<input name="mass" type="number" step="any" min="1" max="500" value="${Number(st.mass)||''}"></label><small>Inserisci separatamente il tuo riferimento alimentare. La scelta dell’obiettivo non modifica le calorie.</small></fieldset>`}
function walk(day){
 view.modal={type:'walk'};
 openModal('Camminata',shortDate(day),`<form id="walkForm" class="stack"><label class="field">Dove<select name="place"><option>Fuori</option><option>Tapis roulant</option></select></label><label class="field">Andatura indicativa<select name="pace"><option value="3.5">Lenta</option><option selected value="5">Normale</option><option value="6">Veloce</option></select></label><label class="field">Minuti<input required type="number" name="mins" min="1" max="1440" value="30"></label><label class="field">Velocità modificabile (km/h)<input required type="number" step="any" min=".1" max="10" name="speed" value="5"></label><label class="field">Pendenza (%)<input type="number" name="grade" step="any" min="-30" max="40" value="0"></label><output></output><small>Stima in piano basata sul Compendium 2024 per adulti. Il consumo varia con terreno e persona. La distanza deriva dalla velocità indicata.</small></form>`,'Salva camminata','walkForm');
 const f=$('walkForm'),a=f.elements;
 function calc(){const v=+a.speed.value,t=+a.mins.value,km=v*t/60,met=v>=3.2&&v<4?2.8:v>=4&&v<4.5?3.5:v>=4.5&&v<5.6?3.8:v>=5.6&&v<=6.3?4.8:null;
 const kcal=state.settings.adult&&state.settings.mass&&met&&!Number(a.grade.value)?Math.round((met-1)*state.settings.mass*t/60):null;
 f.querySelector('output').textContent=fmt(km,2)+' km · '+cardioRate('Camminata',km,t*60)+(kcal!==null?' · circa '+kcal+' kcal attive':state.settings.adult?' · kcal non disponibili per questi dati':'');
 return {id:sid(),sport:'Camminata',date:day,km,seconds:t*60,place:a.place.value,grade:+a.grade.value,kcal}}
 f.oninput=e=>{if(e.target===a.pace)a.speed.value=a.pace.value;calc()};calc();
 f.onsubmit=e=>{e.preventDefault();state.activities.push(calc());if(!saveState()){state.activities.pop();return}closeModal();render();showToast('Camminata salvata')}}
document.addEventListener('input',e=>{const x=e.target;
 if(x.name==='adult')$('adultFields').disabled=$('adultFields').hidden=!x.checked;
 if(x.id==='logDay'||x.id==='logQuery'){logDay=$('logDay').value;logQuery=$('logQuery').value;$('records').innerHTML=historyRows()}
 if(x.closest('#workoutForm')&&x.name==='exercise')$('liftPreview').innerHTML=progress(x.value);
 if(x.id==='findLift'){
   $('matches').innerHTML=liftMatches(x.value);
   $('curve').innerHTML=liftHistory(x.value).length?liftStats(x.value):'';
 }
});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.tone){state.settings.tone=b.dataset.tone;saveState();render()}
 if(b.hasAttribute('data-walk'))walk($('stepsForm').dataset.day);
 if(b.dataset.lift){view.selectedExercise=$('findLift').value=b.dataset.lift;$('curve').innerHTML=liftStats(b.dataset.lift)}
});
document.addEventListener('submit',e=>{const f=e.target;if(f.id==='stepsForm'){
   e.preventDefault();
   const previous = state.steps;
   state.steps = {...previous,[f.dataset.day]:Number(f.elements.steps.value)};
   if (saveState()) showToast('Passi salvati');
   else state.steps = previous;
 }
 if(f.id==='settingsForm'){const a=f.elements;Object.assign(state.settings,{adult:a.adult.checked,intent:a.intent.value,maintenance:+a.maintenance.value,mass:+a.mass.value})}},true);

function diaryDates(period) {
  const days = pastDates(7);
  if (period === 'yesterday') return days.slice(-2, -1);
  if (period === 'seven') return days;
  if (period === 'week') {
    const weekday = new Date(days[6] + 'T12:00:00').getDay() || 7;
    return days.slice(-weekday);
  }
  return days.slice(-1);
}

function diaryNutrition(values) {
  const shares = macroShares(values);
  const items = [['protein','Proteine'], ['carbs','Carboidrati'], ['fat','Grassi']];
  return items.map(([key,label]) =>
    label + ' ' + fmt(values[key],1) + ' g (' + shares[key] + ')'
  ).join(' · ');
}

function diaryReport(period) {
  const dates = diaryDates(period);
  const cardio = cleanActivities(state.activities);
  const sum = {kcal:0, protein:0, carbs:0, fat:0};
  const lines = ['FITNEX · Diario personale'];
  let foodDays = 0, stepDays = 0, steps = 0, sets = 0;
  let walkingSeconds = 0, walkingKm = 0, activeCalories = 0, estimates = 0;
  for (const date of dates) {
    const foods = state.foods.filter(entry => entry.date === date);
    const strength = strengthLog(date);
    const lifts = state.workouts.filter(entry => entry.date === date);
    const activities = cardio.filter(entry => entry.date === date);
    const stepCount = state.steps?.[date];
    const label = new Date(date + 'T12:00:00').toLocaleDateString('it-IT',
      {weekday:'long', day:'numeric', month:'long', year:'numeric'});
    lines.push('', label.toUpperCase());
    if (!foods.length && !lifts.length && !strength && !activities.length && stepCount == null) {
      lines.push('Nessuna registrazione');
      continue;
    }
    const meals = new Set(['Colazione','Pranzo','Spuntini','Cena', ...foods.map(f=>f.meal)]);
    for (const meal of meals) {
      const entries = foods.filter(f=>f.meal===meal);
      if (!entries.length) continue;
      lines.push('', (meal || 'Altro') + ' · ' + fmt(mealTotals(date,meal)) + ' kcal');
      for (const food of entries) {
        const grams = num(food.grams);
        const portion = key => fmt(num(food[key])*grams/100,1);
        lines.push('• ' + food.name + ' · ' + fmt(grams,1) + ' ' + foodUnit(food) + ' · ' + portion('kcal') +
          ' kcal · P ' + portion('protein') + ' g · C ' + portion('carbs') + ' g · G ' + portion('fat') + ' g');
        if (food.note) lines.push(food.note);
      }
    }
    if (foods.length) {
      foodDays++;
      const totals = foodTotals(date);
      for (const key of Object.keys(sum)) sum[key] += totals[key];
      lines.push('', 'Totale alimenti · ' + fmt(totals.kcal) + ' kcal', diaryNutrition(totals));
    } else lines.push('Nessun pasto registrato');
    if (lifts.length||strength) lines.push('', 'Allenamento');
    if(strength)lines.push(strengthLine(strength));
    for (const lift of lifts) {
      const series = safeArr(lift.sets);
      sets += series.length;
      const details=series.some(s=>safeArr(s.drops).length)?notesSeries(series):
        series.map(s=>fmt(s.kg,2)+' kg × '+s.reps).join(', ');
      lines.push('• '+lift.exercise+' · '+details);
      if (lift.note) lines.push(lift.note);
    }
    if (stepCount != null || activities.length) lines.push('', 'Movimento');
    if (stepCount != null) {
      stepDays++;
      steps += num(stepCount);
      lines.push('Passi · ' + fmt(stepCount));
    }
    let dailyEnergy = strength?.active||0, count = strength?.active?1:0;
    for (const activity of activities) {
      const a = activity;
      const parts = [a.sport, a.place, cardioClock(a.seconds,true), fmt(a.km,2)+' km',
        fmt(a.km*3600/a.seconds,1)+' km/h'];
      if (a.grade) parts.push('pendenza ' + fmt(a.grade,1) + '%');
      if (a.sport === 'Camminata') {
        walkingSeconds += a.seconds;
        walkingKm += a.km;
      }
      if (Number.isFinite(a.kcal)) {
        dailyEnergy += a.kcal;
        count++;
        parts.push('≈ ' + fmt(a.kcal) + ' kcal attive');
      }
      lines.push('• ' + parts.filter(Boolean).join(' · '));
    }
    activeCalories += dailyEnergy;
    estimates += count;
    if (count) lines.push('Calorie attive stimate · ≈ ' + fmt(dailyEnergy) + ' kcal per ' + count + ' attività con stima');
    if ((lifts.length&&!strength?.active) || activities.some(a=>!Number.isFinite(a.kcal)) || (stepCount != null && !activities.length))
      lines.push('Calorie delle altre attività e dei passi non conteggiate.');
  }
  if (dates.length > 1) {
    lines.push('', 'TOTALI REGISTRATI · ' + foodDays + '/' + dates.length + ' giorni con pasti');
    if (foodDays) lines.push(fmt(sum.kcal) + ' kcal dagli alimenti', diaryNutrition(sum));
    if (stepDays) lines.push(fmt(steps) + ' passi in ' + stepDays + ' giorni con dati');
    if (sets) lines.push(sets + ' serie di allenamento');
    if (walkingSeconds) lines.push('Camminate · ' + cardioClock(walkingSeconds,true) + ' · ' + fmt(walkingKm,2) + ' km');
    if (estimates) lines.push('Calorie attive · ≈ ' + fmt(activeCalories) + ' kcal per le sole attività con stima');
  }
  if (foodDays) lines.push('', 'P = proteine, C = carboidrati, G = grassi. Percentuali sulle calorie dei macro (4/4/9 kcal per grammo).');
  return lines.join('\n');
}

function notesSeries(sets) {
  if(safeArr(sets).some(set=>safeArr(set.drops).length)){
    const format=s=>fmt(s.kg,2)+' kg × '+fmt(s.reps);
    return safeArr(sets).map((set,i)=>{
      const drops=safeArr(set.drops).filter(Boolean).map(d=>'Drop set '+format(d));
      return [foodText('Serie','Set','Série')+' '+(i+1)+' · '+format(set),...drops].join(' → ');
    }).join(' / ');
  }
  const groups = [];
  for (const set of safeArr(sets)) {
    const last = groups[groups.length - 1];
    if (last && last.kg === set.kg) last.reps.push(set.reps);
    else groups.push({kg:set.kg,reps:[set.reps]});
  }
  return groups.map(group => fmt(group.kg,2) + ' kg × ' + group.reps.join('/')).join(' → ');
}

function notesDuration(seconds) {
  return [Math.floor(seconds/60) + ' min', seconds%60 ? seconds%60 + ' sec' : ''].filter(Boolean).join(' ');
}

function iphoneDiary(period) {
  const lines = [];
  const activities = cleanActivities(state.activities);
  for (const date of diaryDates(period)) {
    const title = new Date(date+'T12:00:00').toLocaleDateString('it-IT',
      {weekday:'long',day:'numeric',month:'long',year:'numeric'});
    lines.push(title[0].toUpperCase()+title.slice(1));
    const foods = state.foods.filter(f=>f.date===date);
    const strength = strengthLog(date);
    const lifts = state.workouts.filter(w=>w.date===date);
    const cardio = activities.filter(a=>a.date===date);
    const steps = state.steps?.[date];
    const meals = new Set(['Colazione','Pranzo','Spuntini','Cena',...foods.map(f=>f.meal)]);
    for (const meal of meals) {
      const entries = foods.filter(f=>f.meal===meal);
      if (!entries.length) continue;
      lines.push('',meal === 'Spuntini' ? 'Snack' : meal || 'Pasto');
      for (const food of entries) {
        lines.push(fmt(food.grams,1)+' '+foodUnit(food)+' di '+food.name);
        if (food.note) lines.push(food.note);
      }
    }
    if (lifts.length||strength) lines.push('','Allenamento');
    if(strength)lines.push(strengthLine(strength));
    lifts.forEach((lift,index)=>{
      lines.push('',(index+1)+'. '+lift.exercise,notesSeries(lift.sets));
      if (lift.note) lines.push(lift.note);
    });
    if (cardio.length || steps != null) lines.push('','Movimento');
    for (const activity of cardio) {
      const parts = [activity.sport,activity.place,notesDuration(activity.seconds),fmt(activity.km,2)+' km'];
      if (activity.grade) parts.push('pendenza '+fmt(activity.grade,1)+'%');
      lines.push(parts.filter(Boolean).join(' · '));
    }
    if (steps != null) lines.push(fmt(steps)+' passi');
    const estimates = cardio.filter(a=>Number.isFinite(a.kcal));
    if(strength?.active)estimates.push({kcal:strength.active});
    if (foods.length || lifts.length || strength || cardio.length || steps != null) lines.push('','Riepilogo');
    if (lifts.length) {
      const sets = lifts.reduce((count,lift)=>count+safeArr(lift.sets).length,0);
      lines.push('• 🏋️ Allenamento · '+lifts.length+(lifts.length===1?' esercizio':' esercizi')+' · '+sets+' serie');
    }
    const walks = cardio.filter(a=>a.sport==='Camminata');
    if (walks.length) {
      const seconds = walks.reduce((sum,a)=>sum+a.seconds,0);
      const km = walks.reduce((sum,a)=>sum+a.km,0);
      lines.push('• 🚶 Camminate · '+notesDuration(seconds)+' · '+fmt(km,2)+' km');
    }
    if (foods.length) {
      const totals = foodTotals(date);
      const shares = macroShares(totals);
      lines.push('• 🍽️ Calorie mangiate · '+fmt(totals.kcal)+' kcal');
      for (const [key,label] of [['protein','💪 Proteine'],['carbs','🍚 Carboidrati'],['fat','🫒 Grassi']]) {
        lines.push('• '+label+' · '+fmt(totals[key],1)+' g ('+shares[key]+')');
      }
    }
    if (estimates.length) {
      const kcal = estimates.reduce((total,a)=>total+a.kcal,0);
      lines.push('• 🔥 Calorie attive stimate · ≈ '+fmt(kcal)+' kcal ('+estimates.length+' attività con stima)');
    }
    if (!foods.length && !lifts.length && !strength && !cardio.length && steps == null) lines.push('Nessuna registrazione');
    lines.push('','');
  }
  return lines.join('\n').trim();
}

function notesHTML(text) {
  return text.split('\n').map(line=>{
    const safe = escapeHTML(line);
    if (/^(Lunedì|Martedì|Mercoledì|Giovedì|Venerdì|Sabato|Domenica) \d/.test(line)) return '<h2>'+safe+'</h2>';
    if (/^(Colazione|Pranzo|Snack|Cena|Allenamento|Movimento|Riepilogo)$/.test(line) || line.startsWith('• '))
      return '<div><strong>'+safe+'</strong></div>';
    return '<div>'+(safe || '<br>')+'</div>';
  }).join('');
}

function selectedDiary() {
  const period = $('diary-period').value;
  return $('diary-format').value === 'notes' ? iphoneDiary(period) : diaryReport(period);
}

function diaryPanel() {
  const labels = [
    ['Diario automatico','Oggi','Ieri','Questa settimana','Ultimi 7 giorni','Copia tutto','Nota pronta da copiare'],
    ['Automatic diary','Today','Yesterday','This week','Last 7 days','Copy','Preview'],
    ['Journal automatique','Aujourd’hui','Hier','Cette semaine','7 derniers jours','Copier','Aperçu']
  ][Number(state.settings.lang)||0];
  return `<section class="panel settings-card diary-panel">
    <h2>${labels[0]}</h2>
    <button class="btn note-entry" type="button" data-action="import-meals">${ico('list','sm')}${foodText('Importa da nota','Import from note','Importer une note')}</button>
    <select id="diary-format" aria-label="Formato diario">
      <option value="notes">Note iPhone</option>
      <option value="details">Dettagliato · AI</option>
    </select>
    <div class="diary-controls"><select aria-label="${labels[0]}" id="diary-period">
      ${['today','yesterday','week','seven'].map((key,i)=>`<option value="${key}">${labels[i+1]}</option>`).join('')}
    </select><button type="button" class="btn primary" id="diary-copy">${labels[5]}</button></div>
    <div id="diary-preview">
      <textarea aria-label="${labels[6]}" readonly rows="10" id="diary-text">${escapeHTML(iphoneDiary('today'))}</textarea>
    </div><small role="status" id="diary-status"></small></section>`;
}
function refreshDiary() {
  const text = $('diary-text');
  if (!text) return;
  const report = selectedDiary();
  if (report !== text.value) {
    text.value = report;
    text.scrollTop = 0;
    $('diary-status').textContent = '';
  }
}
function scheduleDiaryRefresh() {
  const midnight = new Date();
  midnight.setHours(24,0,0,100);
  setTimeout(()=>{
    refreshDiary();
    refreshHomeDay();
    scheduleDiaryRefresh();
  },midnight.getTime()-Date.now());
}
scheduleDiaryRefresh();
window.addEventListener('pageshow',refreshDiary);
document.addEventListener('visibilitychange',()=>{
  if (!document.hidden) refreshDiary();
});
document.addEventListener('change',event=>{
  if (['diary-period','diary-format'].includes(event.target.id)) refreshDiary();
});
async function copyDiary(value, formatted) {
  if (formatted && window.ClipboardItem && navigator.clipboard?.write) {
    const item = new ClipboardItem({
      'text/plain': new Blob([value],{type:'text/plain'}),
      'text/html': new Blob([notesHTML(value)],{type:'text/html'})
    });
    await navigator.clipboard.write([item]).catch(()=>navigator.clipboard.writeText(value));
  } else await navigator.clipboard.writeText(value);
}

document.addEventListener('click', async event => {
  const button = event.target.closest('#diary-copy, #home-diary-copy');
  if (!button) return;
  const fromHome = button.id === 'home-diary-copy';
  const value = fromHome ? iphoneDiary('today') : selectedDiary();
  if (!fromHome) $('diary-text').value = value;
  const lang = Number(state.settings.lang)||0;
  try {
    await copyDiary(value,fromHome || $('diary-format').value === 'notes');
    const message = ['Diario copiato','Diary copied','Journal copié'][lang];
    if (fromHome) showToast(message);
    else if ($('diary-status')) $('diary-status').textContent = message;
  } catch {
    if (fromHome) go('settings');
    const text = $('diary-text');
    if (!text) return;
    text.value = value;
    text.focus();
    text.select();
    text.setSelectionRange(0,text.value.length);
    $('diary-status').textContent = ['Tocca il testo selezionato e scegli Copia.','Select Copy for the highlighted text.','Touchez le texte sélectionné et choisissez Copier.'][lang];
  }
});


// One optional device estimate for the day's strength work. Cardio is logged separately.
function strengthLog(day) {
  const entry=state.strengthLogs?.[day];
  const minutes=Number(entry?.minutes),active=Number(entry?.active);
  const duration=Number.isInteger(minutes)&&minutes>0&&minutes<=1440 ? minutes : null;
  const energy=Number.isFinite(active)&&active>0&&active<=20000 ? active : null;
  return duration||energy?{minutes:duration,active:energy}:null;
}
function strengthLine(log) {
  return [foodText('Pesi','Strength','Musculation'),log.minutes?fmt(log.minutes)+' min':'',log.active?`≈ ${fmt(log.active)} ${foodText('kcal attive da dispositivo','active kcal from device','kcal actives de la montre')}`:''].filter(Boolean).join(' · ');
}
function strengthShortcut(day){
  const logs=state.workouts.filter(w=>w.date===day),session=strengthLog(day);
  const sets=logs.reduce((sum,w)=>sum+safeArr(w.sets).length,0);
  return `<button type="button" class="strength-shortcut" data-action="session-notes" data-day="${escapeHTML(day)}">
    ${ico('dumbbell')}<span><b>Allenamento</b><small>${[sets?sets+' '+foodText('serie','sets','séries'):'',session?strengthLine(session):''].filter(Boolean).join(' · ')||foodText('Aggiungi alla giornata','Add to day','Ajouter à la journée')}</small></span>${ico('chevron','sm')}</button>`;
}
function showSessionNotes(day,draft=null){
  const t=foodText,session=draft||strengthLog(day);
  const logs=state.workouts.filter(w=>w.date===day);
  view.modal={type:'strength-summary'};
  openModal('Allenamento',shortDate(day),`<form id="strengthDay" class="stack">
    ${logs.map(w=>`<div class="session-record"><b>${escapeHTML(w.exercise)}</b><small>${escapeHTML(notesSeries(w.sets))}</small></div>`).join('')}
    <button type="button" class="btn" id="sessionExercise">${ico('plus')} Registra esercizio</button>
    <div class="note-fields"><label class="field">${t('Durata pesi (min)','Lifting time (min)','Musculation (min)')}<input type="number" inputmode="numeric" name="minutes" min="1" max="1440" step="1" value="${session?.minutes||''}"></label>
    <label class="field">${t('Kcal attive · pesi','Active kcal · lifting','Kcal actives · musculation')}<input type="number" inputmode="decimal" name="active" step="any" min="0.1" max="20000" value="${session?.active||''}"></label></div>
    <small class="subtle-note">${t('Campi facoltativi. Se hai una stima dall’orologio, inserisci solo le calorie attive dei pesi di questa giornata. Escludi camminate e cardio già registrati.','Optional. Use the watch estimate for lifting only. Exclude walks and cardio logged separately.','Facultatif. Indique uniquement les calories actives de la musculation estimées par ta montre. Exclus la marche et le cardio déjà enregistrés.')}</small>
  </form>`,t('Salva','Save','Enregistrer'),'strengthDay');
  const form=$('strengthDay');
  $('sessionExercise').onclick=()=>{
    if(!form.reportValidity())return;
    const snapshot={day,...Object.fromEntries(new FormData(form))};
    closeModal();
    openWorkModal();
    $('workoutForm').elements.namedItem('date').value=day;
    view.modal.returnDay=snapshot;
  };
  form.onsubmit=e=>{
    e.preventDefault();
    const previous=state.strengthLogs;
    const value=Object.fromEntries(new FormData(form));
    state.strengthLogs={...previous,[day]:{minutes:Number(value.minutes)||null,active:Number(value.active)||null}};
    if(!strengthLog(day))delete state.strengthLogs[day];
    if(!saveState()){state.strengthLogs=previous;return}
    closeModal();render();
    showToast(t('Diario aggiornato','Diary updated','Journal mis à jour'));
  };
}
