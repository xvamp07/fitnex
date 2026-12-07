let logDay='',logQuery='';
const palettes={Titanium:'#cad4df',Pistacchio:'#d0ed83',Vaniglia:'#ead89f'};
function colors(){return `<label class="field">Lingua<select id="language">${['Italiano','English','Français'].map((n,i)=>'<option value="'+i+'" '+(i===Number(state.settings.lang||0)?'selected':'')+'>'+n+'</option>').join('')}</select></label><h3>Colore Fitnex</h3><div class="tones">${Object.entries(palettes).map(([n,c])=>'<button class="btn" aria-pressed="'+((Object.hasOwn(palettes,state.settings.tone)?state.settings.tone:'Titanium')===n)+'" data-tone="'+n+'"><i style="background:'+c+'"></i>'+n+'</button>').join('')}</div>`}
document.addEventListener('change',e=>{if(e.target.id==='language'){state.settings.lang=Number(e.target.value);saveState();location.reload()}})
function historyRows(){return state.workouts.slice().reverse().filter(w=>w.date===(logDay||TODAY())&&w.exercise.toLowerCase().includes(logQuery.toLowerCase())).map(w=>workRow(w,true)).join('')||'Nessun esercizio per questa ricerca.'}
function journal(){return `<section class="span-12 panel panel-pad"><h2>Registro esercizi</h2><label class="field">Giorno<input type="date" id="logDay" value="${logDay||TODAY()}"></label><label class="field">Cerca nel giorno<input id="logQuery" placeholder="Es. squat" value="${escapeHTML(logQuery)}"></label><div id="records" style="max-height:340px;overflow:auto;padding:12px 0">${historyRows()}</div></section>`}
function progress(name){const rows=state.workouts.filter(w=>w.exercise.trim().toLowerCase()===name.trim().toLowerCase()).sort(sessionDateSort);return rows.length?'<b>'+escapeHTML(name)+'</b> · Miglior carico per registrazione<div class="chart-wrap">'+lineChart(rows.slice(-12))+'</div>'+rows.slice(-3).reverse().map(w=>shortDate(w.date)+' · '+w.sets.map(s=>fmt(s.kg,1)+' kg × '+fmt(s.reps)).join(', ')).join('<br>'):'Nessuna serie precedente'}
function finder(){return `<section class="panel panel-pad"><h2>Progressione dei carichi</h2><label class="field">Cerca esercizio<input type="search" id="findLift" placeholder="Scrivi squat…" value="${escapeHTML(view.selectedExercise)}"></label><div id="matches"></div><div id="curve">${progress(view.selectedExercise)}</div></section>`}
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
 if(x.id==='findLift'){$('matches').innerHTML=exerciseNames().filter(n=>n.toLowerCase().includes(x.value.toLowerCase())).map(n=>'<button class="btn" data-lift="'+escapeHTML(n)+'">'+escapeHTML(n)+'</button>').join('');$('curve').innerHTML=progress(x.value)}
});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.tone){state.settings.tone=b.dataset.tone;saveState();render()}
 if(b.hasAttribute('data-walk'))walk($('stepsForm').dataset.day);
 if(b.dataset.lift){view.selectedExercise=$('findLift').value=b.dataset.lift;$('matches').replaceChildren();$('curve').innerHTML=progress(b.dataset.lift)}
});
document.addEventListener('submit',e=>{const f=e.target;if(f.id==='stepsForm'){e.preventDefault();(state.steps??={})[f.dataset.day]=+f.elements.steps.value;if(saveState())showToast('Passi salvati')}
 if(f.id==='settingsForm'){const a=f.elements;Object.assign(state.settings,{adult:a.adult.checked,intent:a.intent.value,maintenance:+a.maintenance.value,mass:+a.mass.value})}},true);
