// A pending food is a saved portion, never a zero-calorie item.
function waitingFoods(day,meal){
  return safeArr(state.queuedFoods).filter(f=>(!day||f.date===day)&&(!meal||f.meal===meal));
}
function mealEntries(day,meal){
  return [...state.foods.filter(f=>f.date===day&&f.meal===meal),...waitingFoods(day,meal)];
}
function validateQueue(items){
  return safeArr(items).filter(f=>f?.pending===true&&typeof f.id==='string'&&typeof f.name==='string'&&f.name.trim()&&
    /^\d{4}-\d\d-\d\d$/.test(f.date)&&MEALS.includes(f.meal)&&['g','ml'].includes(f.unit)&&(f.needsWeight===true&&f.grams===null||Number.isFinite(f.grams)&&f.grams>0&&f.grams<=20000))
    .map(f=>({id:f.id,name:f.name.slice(0,100),date:f.date,meal:f.meal,unit:f.unit,grams:f.grams,pending:true,review:!!f.review||f.grams==null,
      note:String(f.note||'').slice(0,500),importKey:f.importKey,needsWeight:f.grams==null,original:String(f.original||'').slice(0,500),
      choice:f.grams==null&&typeof f.choice?.name==='string'&&nutritionComplete(f.choice)?f.choice:null}));
}
function needsOnlineFood(f){
  return !f.needsWeight&&f.grams>0&&!(isBeefSausage(f.name)&&foodUnit(f)==='g');
}
function waitingLabel(f){
  const t=foodText;
  if(f.needsWeight)return t('Bozza · inserisci il peso','Draft · enter weight','Brouillon · indiquer le poids');
  if(!needsOnlineFood(f))return t('Stima disponibile · verifica il peso cotto','Estimate available · check cooked weight','Estimation disponible · vérifier le poids cuit');
  if(f.review)return t('Da verificare','Review','À vérifier');
  return navigator.onLine?t('Ricerca in attesa','Lookup pending','Recherche en attente'):t('Salvato offline','Saved offline','Enregistré hors ligne');
}
function queuePanel(day){
  const t=foodText,items=waitingFoods(day);
  if(!items.length){
    const others=waitingFoods().filter(f=>f.date!==day&&f.date<=TODAY()).sort((a,b)=>a.date.localeCompare(b.date));
    if(!others.length)return '';
    return `<button type="button" class="btn sm" data-day-pick="${escapeHTML(others[0].date)}">${t('Valori in attesa','Pending values','Valeurs en attente')} · ${shortDate(others[0].date)} ${ico('chevron','sm')}</button>`;
  }
  return `<section class="queue-list" aria-live="polite">
    <strong>${t('Valori da completare','Missing values','Valeurs à compléter')} · ${items.length}</strong>
    <small>${t('Totali parziali. Tocca una voce per modificarla o scegliere un risultato.','Partial totals. Tap an item to edit or choose a result.','Totaux partiels. Touche un aliment pour le modifier ou choisir un résultat.')}</small>
    ${items.map(f=>`<div class="queue-item">
      <button type="button" data-queue-edit="${escapeHTML(f.id)}"><b>${escapeHTML(f.name)}${f.needsWeight?'':' · '+fmt(f.grams,2)+' '+foodUnit(f)}</b>
      <small>${escapeHTML(f.meal)} · ${waitingLabel(f)}</small></button>
      <button type="button" data-queue-remove="${escapeHTML(f.id)}" aria-label="${t('Elimina','Delete','Supprimer')}">${ico('trash','sm')}</button>
    </div>`).join('')}
    ${items.some(f=>f.review&&needsOnlineFood(f))?`<button type="button" class="btn sm" data-queue-retry>${t('Riprova ricerca','Retry search','Relancer la recherche')}</button>`:''}
    <small>Open Food Facts · ODbL</small>
  </section>`;
}
function canQueue(r){
  return !r.food&&foodKey(r.query).length>=2&&r.query.length<=100&&r.value>=.1&&r.value<=20000&&MEALS.includes(r.meal);
}
function queuedRecord(r,day){
  const name=r.query.trim();
  const old=r.source?.pending&&!r.source.needsWeight&&r.source.name===name&&r.source.unit===r.unit?r.source:null;
  return {pending:true,name,grams:Number(r.value),unit:r.unit,meal:r.meal,date:day,
    review:old?.review||r.options.some(f=>!f.usav),choices:old?.choices};
}
function searchNotice(){
  return foodText('Salvo la quantità. Se manca l’alimento, quando sei online invio solo il nome a Open Food Facts. I totali restano parziali.',
    'Portions are saved. Only unknown names are sent to Open Food Facts when online. Totals stay partial until resolved.',
    'La quantité est enregistrée. Seuls les noms inconnus sont envoyés à Open Food Facts en ligne. Totaux partiels en attendant.');
}
function catalogSource(){
  return '<a href="https://valorinutritivi.ch/it/downloads/" target="_blank" rel="noopener noreferrer">USAV · Banca dati svizzera dei valori nutritivi 7.1</a>';
}
function exactWebFood(item,results){
  const key=s=>foodKey(s).split(' ').sort().join(' ');
  // A brand alone or a single fuzzy search hit does not identify a recipe.
  if(/\b(casa|casaling\w*|maison|homemade|fatto|fatta|ricetta)\b/.test(foodKey(item.name)))return null;
  const exact=results.filter(f=>f.unit===item.unit&&nutritionComplete(f)&&key(f.name)===key(item.name)&&
    f.kcal>0&&f.protein+f.fat+f.carbs<=101&&f.protein+f.fat+f.carbs>0);
  if(!exact.length)return null;
  const unique=new Set(exact.map(f=>foodFields.map(([k])=>f[k]).join('|')));
  return unique.size===1?exact[0]:null;
}
function applyFoodLookup(item,results){
  if(!needsOnlineFood(item)||!state.queuedFoods.includes(item)||diaryChangedElsewhere)return;
  const previous={queuedFoods:state.queuedFoods,foods:state.foods,customFoods:state.customFoods};
  const match=exactWebFood(item,results);
  if(match){
    const {id,date,meal,grams}=item;
    const {name,kcal,protein,carbs,fat}=match;
    const product={name,kcal,protein,carbs,fat,...foodMeta(match)};
    state.foods=[...state.foods,{...product,id,date,meal,grams,photo:null,note:item.note,importKey:item.importKey}];
    state.queuedFoods=state.queuedFoods.filter(f=>f!==item);
    if(!state.customFoods.some(c=>c.barcode===match.barcode))state.customFoods=[...state.customFoods,product];
  }else{
    const choices=results.filter(f=>foodUnit(f)===item.unit).slice(0,6);
    state.queuedFoods=state.queuedFoods.map(f=>f===item?{...f,review:true,choices}:f);
  }
  if(!saveState()){Object.assign(state,previous);return false}
  render();
  if(match)showToast(foodText('Valori aggiornati','Updated','Valeurs mises à jour')+' · '+match.name);
  return true;
}
let diaryChangedElsewhere=false;
window.addEventListener('storage',e=>{
  if(e.key===STORAGE_KEY||e.key===null)diaryChangedElsewhere=true;
});
let lookupBusy=false,lookupTimer,lookupAfter=0,lookupFailures=0;
function scheduleLookup(ms=0){
  clearTimeout(lookupTimer);
  lookupTimer=setTimeout(runFoodQueue,ms);
}
async function runFoodQueue(){
  if(lookupBusy||diaryChangedElsewhere||!navigator.onLine||document.hidden)return;
  const item=waitingFoods().filter(f=>!f.review&&needsOnlineFood(f)).sort((a,b)=>(a.failedAt||0)-(b.failedAt||0))[0];
  if(!item)return;
  if(view.modal||document.querySelector('#modalHost .modal')||document.activeElement?.matches('input,textarea,select')){scheduleLookup(2000);return}
  if(Date.now()<lookupAfter){scheduleLookup(lookupAfter-Date.now());return}
  lookupBusy=true;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),12000);
  try{
    const results=await findOnlineFoods(item.name,controller.signal);
    lookupFailures=0;
    lookupAfter=Date.now()+6500;
    if(!view.modal&&!document.hidden&&!document.querySelector('#modalHost .modal')&&!document.activeElement?.matches('input,textarea,select')){
      if(applyFoodLookup(item,results)===false)lookupAfter=Date.now()+60000;
    }
  }catch{
    if(state.queuedFoods.includes(item))item.failedAt=Date.now();
    lookupAfter=Date.now()+Math.min(300000,10000*2**Math.min(5,lookupFailures++));
  }finally{
    clearTimeout(timer);lookupBusy=false;
    if(waitingFoods().some(f=>!f.review&&needsOnlineFood(f)))scheduleLookup(Math.max(100,lookupAfter-Date.now()));
  }
}
window.addEventListener('online',()=>{if(lookupFailures)lookupAfter=0;scheduleLookup()});
window.addEventListener('pageshow',()=>scheduleLookup());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleLookup()});
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-queue-edit],[data-queue-remove],[data-queue-retry]');
  if(!btn)return;
  const t=foodText,before=state.queuedFoods;
  const item=before.find(f=>f.id===(btn.dataset.queueEdit||btn.dataset.queueRemove));
  if(btn.hasAttribute('data-queue-retry')){
    for(const f of waitingFoods(view.nutritionDate))onlineFoods.delete(normalizeMeat(f.name).slice(0,80).trim());
    state.queuedFoods=before.map(f=>f.date===view.nutritionDate&&needsOnlineFood(f)?{...f,review:false}:f);
  }else if(!item)return;
  else if(btn.dataset.queueEdit){openNoteImport(item.meal,true,'',item.id);return}
  else{
    if(!confirm(t('Eliminare','Delete','Supprimer')+' '+item.name+'?'))return;
    state.queuedFoods=before.filter(f=>f!==item);
  }
  if(!saveState()){state.queuedFoods=before;return}
  render();scheduleLookup();
});
