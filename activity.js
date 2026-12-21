/* Elapsed time uses timestamps so background throttling never loses seconds. */
const cardioSports = ['Corsa', 'Camminata', 'Bici'];
function cleanActivities(value) {
  return safeArr(value).filter(a => a && typeof a.id === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(a.date) && cardioSports.includes(a.sport) &&
    Number.isFinite(a.km) && a.km > 0 && a.km <= 5000 &&
    Number.isSafeInteger(a.seconds) && a.seconds > 0 && a.seconds < 360000);
}
const cardioNumber = n => n.toLocaleString('it-IT', {maximumFractionDigits: 2});
function cardioClock(seconds, full = false) {
  const n = Math.max(0, Math.round(seconds));
  const pad = x => String(x).padStart(2, '0');
  return (full || n >= 3600 ? pad(Math.floor(n / 3600)) + ':' : '') +
    pad(Math.floor(n / 60) % 60) + ':' + pad(n % 60);
}
function cardioRate(sport, km, seconds) {
  if (!(km > 0 && seconds > 0)) return '—';
  if (sport === 'Bici') return cardioNumber(km * 3600 / seconds) + ' km/h';
  const pace = Math.round(seconds / km);
  return Math.floor(pace / 60) + ':' + String(pace % 60).padStart(2, '0') + ' min/km';
}
function cardioElapsed(timer, now = Date.now()) {
  return timer ? timer.elapsed + (timer.start ? Math.max(0, now - timer.start) : 0) : 0;
}
function activitySummary() {
  const days = pastDates(7);
  const logs = cleanActivities(state.activities).filter(a => days.includes(a.date));
  const total = (items, key) => items.reduce((sum, a) => sum + a[key], 0);
  const rows = cardioSports.map(sport => {
    const group = logs.filter(a => a.sport === sport);
    const km = total(group, 'km'), seconds = total(group, 'seconds');
    return group.length ? `<div class="fx-run-row"><strong>${sport}</strong><span>${cardioNumber(km)} km · ${cardioRate(sport, km, seconds)}</span></div>` : '';
  }).join('');
  return `<section class="span-12 panel panel-pad fx-run">
    ${sectionHead('Cardio', 'Ultimi 7 giorni', '<button class="btn sm" data-activity="open">Registra</button>')}
    <div class="fx-run-totals"><div><strong>${cardioNumber(total(logs,'km'))}</strong>km</div>
    <div><strong>${cardioClock(total(logs,'seconds'),true)}</strong>Durata totale</div>
    <div><strong>${logs.length}</strong>Attività</div></div>${rows}</section>`;
}
function activityPanel() {
  const logs = cleanActivities(state.activities).slice().reverse().sort((a,b) => b.date.localeCompare(a.date));
  const timer = state.activityTimer;
  const row = a => `<div class="fx-run-row"><div><strong>${a.sport}${a.place?" · "+escapeHTML(a.place):""} · ${cardioNumber(a.km)} km</strong>
    <small>${shortDate(a.date)} ${a.place?" · "+Number(a.grade)+"%":""} ${Number.isFinite(a.kcal)?" · ≈ "+a.kcal+" kcal attive":""} · ${cardioClock(a.seconds)} · ${cardioRate(a.sport,a.km,a.seconds)}</small></div>
    <button class="tiny-btn danger" aria-label="Elimina ${a.sport} del ${shortDate(a.date)}" data-activity="delete" data-id="${escapeHTML(a.id)}">${ico('trash')}</button></div>`;
  return `<section class="span-12 panel panel-pad fx-run">
    ${sectionHead('Cardio', timer ? (timer.start ? 'Cronometro attivo' : 'Attività in pausa') : 'Corsa, camminata e bici',
      `<button class="btn primary" data-activity="open">${timer ? 'Continua' : 'Registra attività'}</button>`)}
    ${logs.slice(0,3).map(row).join('')}
    ${logs.length > 3 ? `<details><summary>Altre attività (${logs.length-3})</summary>${logs.slice(3).map(row).join('')}</details>` : ''}</section>`;
}
let cardioTick;
function openActivity(manualDay=null) {
  if(!manualDay&&view.page==='workout'&&view.nutritionDate!==TODAY()&&!state.activityTimer)manualDay=view.nutritionDate;
  const timer = manualDay ? null : state.activityTimer;
  view.modal = {type:'activity'};
  openModal('Registra attività', manualDay ? fullDate(manualDay) : 'Usa il cronometro o inserisci la durata. Aggiungi i km percorsi per calcolare la media.',
    `<form id="fxRunForm" class="fx-run-form">
      <div class="fx-run-pair"><label class="field">Sport<select name="sport">${cardioSports.map(s => `<option ${s===timer?.sport?'selected':''}>${s}</option>`).join('')}</select></label>
      <label class="field">Data<input type="date" required name="date" max="${TODAY()}" value="${escapeHTML(timer?.date || manualDay || TODAY())}"></label></div>
      <div class="fx-run-watch"><output id="fxRunTime" aria-live="off"></output>
      <div><button type="button" class="btn" data-activity="toggle"></button>
      <button type="button" class="btn" data-activity="reset">Azzera</button></div></div>
      <div class="fx-run-pair"><label class="field">Minuti<input name="minutes" type="number" required min="0" max="5999" step="1" inputmode="numeric" value="0"></label>
      <label class="field">Secondi<input name="seconds" type="number" required min="0" max="59" step="1" inputmode="numeric" value="0"></label></div>
      <label class="field">Distanza (km)<input name="km" type="number" required min="0.001" max="5000" step="0.001" inputmode="decimal" placeholder="Es. 5,25" value="${escapeHTML(timer?.km || '')}"></label>
      <label class="field">${foodText('Kcal attive da dispositivo (facoltative)','Active kcal from device (optional)','Kcal actives de la montre (facultatif)')}<input name="active" type="number" min="0.1" max="20000" step="any" inputmode="decimal" value="${escapeHTML(timer?.active||'')}"></label>
      <div class="fx-run-row"><span id="fxRateLabel"></span><strong id="fxRate"></strong></div>
      <small id="fxRunHint"></small></form>`, 'Salva attività', 'fxRunForm');
  const form = $('fxRunForm'), fields = form.elements;
  if(manualDay)form.querySelector('.fx-run-watch').style.display='none';
  form.closest('.modal').querySelector('.modal-footer [data-action="close-modal"]').textContent = 'Chiudi';
  function seconds() {return Number(fields.minutes.value)*60 + Number(fields.seconds.value)}
  function setDuration(n) {
    fields.minutes.value = Math.floor(n/60);
    fields.seconds.value = n%60;
  }
  function update() {
    if (!form.isConnected) {clearInterval(cardioTick);return}
    const active = !manualDay && Boolean(state.activityTimer?.start);
    if (active) setDuration(Math.floor(cardioElapsed(state.activityTimer)/1000));
    fields.minutes.readOnly = fields.seconds.readOnly = active;
    $('fxRunTime').textContent = cardioClock(seconds(),true);
    form.querySelector('[data-activity="toggle"]').textContent = active ? 'Pausa' : seconds() || state.activityTimer ? 'Riprendi' : 'Avvia';
    $('fxRateLabel').textContent = fields.sport.value === 'Bici' ? 'Velocità media' : 'Passo medio';
    $('fxRate').textContent = cardioRate(fields.sport.value, Number(fields.km.value), seconds());
    $('fxRunHint').textContent = active ? 'Il tempo continua anche se chiudi questa finestra. Salva per terminare.' : 'Puoi modificare la durata prima di salvare.';
  }
  function persist(next) {
    const previous = state.activityTimer;
    state.activityTimer = next;
    if (!saveState()) {state.activityTimer = previous;return false}
    return true;
  }
  const draft = () => ({sport:fields.sport.value, date:fields.date.value, km:fields.km.value,active:fields.active.value});
  form.addEventListener('input',e => {
    const t = state.activityTimer;
    if (!manualDay && t) persist({...t,...draft(),elapsed:['minutes','seconds'].includes(e.target.name) ? seconds()*1000 : t.elapsed});
    update();
  });
  form.addEventListener('click',e => {
    if(manualDay)return;
    const action = e.target.closest('[data-activity]')?.dataset.activity;
    const t = state.activityTimer;
    if (action === 'toggle') {
      const now = Date.now();
      if (!persist({...draft(),start:t?.start ? null : now,elapsed:t ? cardioElapsed(t,now) : seconds()*1000})) return;
      setDuration(Math.floor(cardioElapsed(state.activityTimer)/1000));
    } else if (action === 'reset') {
      if (!confirm('Azzerare il cronometro di questa attività?') || !persist(null)) return;
      setDuration(0);
    } else return;
    update();render();
  });
  form.addEventListener('submit',e => {
    e.preventDefault();update();
    const item = {...draft(),id:sid(),km:Number(fields.km.value),seconds:seconds()};
    delete item.active;
    if(fields.active.value!=='')item.kcal=fields.active.valueAsNumber;
    if (!cleanActivities([item]).length) {showToast('Controlla distanza e durata. Serve almeno un secondo.');return}
    const previous = state.activities, t = state.activityTimer;
    state.activities = [...safeArr(previous),item];if(!manualDay)state.activityTimer = null;
    if (!saveState()) {state.activities = previous;state.activityTimer = t;return}
    if(['nutrition','workout'].includes(view.page))view.nutritionDate=item.date;
    closeModal();render();showToast('Attività salvata.');
  });
  setDuration(Math.floor(cardioElapsed(timer)/1000));update();
  clearInterval(cardioTick);cardioTick = setInterval(update,500);
}
document.addEventListener('click',e => {
  const button = e.target.closest('[data-activity]');
  if (!button) return;
  if (button.dataset.activity === 'open') openActivity();
  if (button.dataset.activity === 'delete' && confirm('Eliminare questa attività dal diario?')) {
    const previous = state.activities;
    state.activities = previous.filter(a => a?.id !== button.dataset.id);
    if (!saveState()) {state.activities = previous;return}
    render();showToast('Attività eliminata.');
  }
});
