// Local, additive diary imports. Never replace a day or load a backup as a diary.
function activityDetails(a){
  const parts=[a.place];
  if(a.km>0)parts.push(fmt(a.km,2)+' km',fmt(a.km*3600/a.seconds,1)+' km/h');
  if(Number.isFinite(a.level))parts.push(foodText('livello ','level ','niveau ')+a.level);
  if(Number.isFinite(a.grade))parts.push(fmt(a.grade,1)+'%');
  if(Number.isFinite(a.reportedKcal))parts.push('≈ '+fmt(a.reportedKcal)+' kcal '+foodText('sul display','on display','affichées'));
  return parts.filter(Boolean).join(' · ');
}
function diaryAssert(test){
  if(!test)throw Error('Invalid diary entry');
}
function diaryMovement(date,activity){
  const {training,sport,seconds,place,speed,level,reportedKcal,km}=activity;
  if(training){
    diaryAssert(typeof training==='string'&&/^(Upper|Lower) [AB]$/.test(training));
    return {date,training,title:training,duplicate:!!strengthLog(date)?.training};
  }
  diaryAssert(['Camminata','In piedi'].includes(sport)&&Number.isSafeInteger(seconds)&&seconds>0&&seconds<=86400);
  diaryAssert(place==null||typeof place==='string'&&place.length<=120);
  for(const [x,max] of [[speed,30],[level,100],[reportedKcal,20000]])diaryAssert(x==null||Number.isFinite(x)&&x>=0&&x<=max);
  diaryAssert(km==null||Number.isFinite(km)&&km>0&&km<=5000);
  const a={id:sid(),date,sport,seconds,place,speed,level,reportedKcal,km:km??(speed?speed*seconds/3600:null)};
  const duplicate=cleanActivities(state.activities).some(old=>old.date===date&&old.sport===sport&&old.seconds===seconds);
  return {date,activity:a,duplicate,title:[sport,notesDuration(seconds),activityDetails(a)].filter(Boolean).join(' · ')};
}
function mergeMovement(items){
  const {activities,strengthLogs}=state;
  for(const x of items){
    if(x.duplicate)continue;
    if(x.training)state.strengthLogs={...state.strengthLogs,[x.date]:{...state.strengthLogs?.[x.date],training:x.training}};
    if(x.activity)state.activities=[...safeArr(state.activities),x.activity];
  }
  return ()=>{Object.assign(state,{activities,strengthLogs})};
}
function previewMovement(text,date,holder){
  const items=[];
  const lines=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  for(const [i,line] of lines.entries()){
    if(/^(?:upper|lower) [ab]$/i.test(line)){
      items.push(diaryMovement(date,{training:line[0].toUpperCase()+line.slice(1,-1).toLowerCase()+line.slice(-1).toUpperCase()}));
      continue;
    }
    const walk=/^camminat[ao]\b/i.test(line),work=/^(?:sono stato|per .{1,35}) in piedi\b/i.test(line);
    if(!walk&&!work)continue;
    let s=line;
    if(walk&&/^(?:inclinazione|\d+\s*(?:min|mimuti))/i.test(lines[i+1]))s+=' '+lines[i+1];
    if(walk&&/^ho bruciato/i.test(lines[i+2])&&s!==line)s+=' '+lines[i+2];
    s=s.toLowerCase().replace(/due ore/,'2 ore').replace(/(\d),(\d)/g,'$1.$2');
    const seconds=3600*Number(s.match(/(\d+)\s*or[ae]\b/)?.[1]||0)+60*Number(s.match(/(\d+)\s*(?:min(?:ut[oi])?|mimuti)\b/)?.[1]||0)+Number(s.match(/(\d+)\s*sec(?:ond[oi])?\b/)?.[1]||0);
    if(!(seconds>0&&seconds<=86400))continue;
    const treadmill=/inclinazione|tapis roulant/.test(s);
    const speed=Number(s.match(/velocit[aà]\s*(\d+(?:\.\d+)?)\s*km\/h/)?.[1]);
    const level=Number(s.match(/livello\s*(\d+)/)?.[1]);
    const kcal=Number(s.match(/(\d+)\s*(?:kcal|calorie)/)?.[1]);
    const place=work?'Lavoro':treadmill?'Tapis roulant':s.includes('veloce')?'Veloce':'';
    items.push(diaryMovement(date,{sport:work?'In piedi':'Camminata',seconds,place,
      speed:speed>0&&speed<=30?speed:null,level:level<=100?level:null,reportedKcal:kcal<=20000?kcal:null}));
  }
  holder.hidden=!items.length;
  holder.replaceChildren();
  for(const x of items){
    const row=document.createElement('label');
    row.className='day-choice';
    const box=x.check=document.createElement('input');
    box.type='checkbox';box.checked=!x.duplicate;box.disabled=!!x.duplicate;
    row.append(box,x.title+(x.duplicate?' · '+foodText('Già presente','Already saved','Déjà enregistré'):''));
    holder.append(row);
  }
  return items;
}

function diaryPortion(date,entry,seen){
  const {meal,name,grams,values,note='',review=false,unit='g'}=entry;
  diaryAssert(['g','ml'].includes(unit));
  diaryAssert(MEALS.includes(meal)&&typeof name==='string'&&name.trim()&&name.length<=100);
  diaryAssert(typeof note==='string'&&note.length<=400&&Number.isFinite(grams)&&grams>=.1&&grams<=20000);
  const key=foodKey(name),prefix=[date,meal,key,unit].join('|');
  const ordinal=(seen.get(prefix)||0)+1;
  seen.set(prefix,ordinal);
  const importKey=prefix+'|'+ordinal;
  const f={id:sid(),name,date,meal,grams,note,importKey,unit,photo:null};
  if(review===true){
    Object.assign(f,{pending:true,review:true,original:note||name});
  }else{
    if(entry.barcode!=null){
      diaryAssert(values&&typeof entry.barcode==='string'&&packReader.valid(entry.barcode));
      Object.assign(f,foodMeta({barcode:entry.barcode,unit,pack:entry.pack,serving:entry.serving}));
    }
    const source=values||FOOD_LIBRARY.find(item=>item.name===name&&foodUnit(item)===unit);
    diaryAssert(source&&nutritionComplete({...source,name}));
    for(const k of ['kcal','protein','carbs','fat']){
      diaryAssert(Number.isFinite(source[k])&&source[k]>=0&&source[k]<=(k==='kcal'?1000:100));
      f[k]=source[k];
    }
  }
  const old=mealEntries(date,meal);
  const duplicate=old.some(o=>o.importKey===importKey||(foodKey(o.name)===key||f.barcode&&o.barcode===f.barcode)&&o.grams===grams&&foodUnit(o)===unit);
  const conflict=!duplicate&&old.find(o=>{
    if(foodKey(o.name)===key||f.barcode&&o.barcode===f.barcode||o.grams===grams&&foodUnit(o)===unit)return true;
    if(!o.pending)return false;
    const tokens=searchTerms(o.name);
    return searchTerms(name).some(w=>w.length>=4&&!['crudo','cotto','senza','secco'].includes(w)&&tokens.includes(w));
  });
  return {date,food:f,duplicate,conflict,title:meal+' · '+fmt(grams,2)+' '+unit+' '+name,note};
}
function previewDiary(data){
  diaryAssert(data?.format==='fitnex-diary-1'&&Array.isArray(data.days)&&data.days.length>0&&data.days.length<=31);
  const seen=new Map(),dates=new Set(),entries=[];
  const t=foodText;
  const html=data.days.map(({date,foods,movement=[]})=>{
    diaryAssert(typeof date==='string'&&/^\d{4}-\d\d-\d\d$/.test(date)&&date>='1900-01-01'&&date<=TODAY()&&moveDate(date,0)===date&&!dates.has(date));
    dates.add(date);
    diaryAssert(Array.isArray(foods)&&Array.isArray(movement)&&foods.length+movement.length<=80);
    diaryAssert(movement.filter(x=>x.training).length<=1);
    const rows=[...foods.map(e=>diaryPortion(date,e,seen)),...movement.map(a=>diaryMovement(date,a))];
    const title=new Date(date+'T12:00:00').toLocaleDateString(['it-IT','en-GB','fr-FR'][Number(state.settings.lang)||0],{weekday:'long',day:'numeric',month:'long',year:'numeric'});
    return '<details class="day-preview" open><summary>'+escapeHTML(title)+'</summary>'+rows.map(r=>{
      const i=entries.push(r)-1;
      const status=r.duplicate?t('Già presente','Already saved','Déjà enregistré'):r.conflict?
        t('Controlla la voce esistente','Check existing item','Vérifie l’entrée existante')+' · '+r.conflict.name+' '+(r.conflict.grams||'—')+' '+foodUnit(r.conflict):
        r.food?.pending?t('Da verificare · escluso dai totali','Review · excluded from totals','À vérifier · hors totaux'):'';
      return '<label class="day-choice"><input type="checkbox" value="'+i+'" '+(r.duplicate?'disabled':r.conflict?'':'checked')+'><span>'+escapeHTML(r.title)+
        (r.note?'<small>'+escapeHTML(r.note)+'</small>':'')+(status?'<small class="day-flag">'+escapeHTML(status)+'</small>':'')+'</span></label>';
    }).join('')+'</details>';
  }).join('');
  diaryAssert(entries.length>0);
  view.modal={type:'diary-import'};
  openModal(t('Importa giornate','Import days','Importer des journées'),t('Solo le voci selezionate verranno aggiunte. Il diario esistente resta intatto.','Only selected items will be added. Your diary is preserved.','Seules les entrées cochées seront ajoutées. Ton journal est conservé.'),
    '<form id="daysForm"><p id="daysCount" role="status"></p>'+html+'</form>',t('Salva','Save','Enregistrer'),'daysForm');
  const form=$('daysForm'),submit=document.querySelector('[form="daysForm"]');
  const selected=()=>[...form.querySelectorAll('input:checked:not(:disabled)')].map(b=>entries[Number(b.value)]);
  function update(){
    const items=selected(),foods=items.filter(x=>x.food);
    $('daysCount').textContent=[foods.length+' '+t('alimenti','foods','aliments'),(items.length-foods.length)+' '+t('attività','activities','activités'),foods.filter(x=>x.food.pending).length+' '+t('da verificare','to review','à vérifier')].join(' · ');
    submit.disabled=!items.length;
    submit.textContent=items.length?t('Aggiungi','Add','Ajouter')+' · '+items.length:t('Nessuna selezione','None selected','Aucune sélection');
  }
  form.onchange=update;update();
  form.onsubmit=e=>{
    e.preventDefault();
    const items=selected();
    if(!items.length||submit.disabled)return;
    if(diaryChangedElsewhere||items.some(x=>x.food&&mealEntries(x.date,x.food.meal).some(f=>f.importKey===x.food.importKey))){showToast(t('Riapri Fitnex per aggiornare il diario','Reopen Fitnex to refresh','Rouvre Fitnex pour actualiser'));return}
    submit.disabled=true;
    const previous={foods:state.foods,queuedFoods:state.queuedFoods};
    const restore=mergeMovement(items);
    const foods=items.map(x=>x.food).filter(Boolean);
    state.foods=state.foods.concat(foods.filter(f=>!f.pending));
    state.queuedFoods=state.queuedFoods.concat(foods.filter(f=>f.pending));
    if(!saveState()){restore();Object.assign(state,previous);update();return}
    closeModal();pickDiaryDay(items[0].date);
    showToast(t('Voci aggiunte','Items added','Entrées ajoutées')+' · '+items.length);
  };
}
document.addEventListener('change',async e=>{
  if(e.target.id!=='importDays')return;
  const file=e.target.files?.[0];
  e.target.value='';
  if(!file)return;
  try{
    diaryAssert(file.size<=1024*1024);
    const data=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
    previewDiary(data);
  }catch{
    showToast(foodText('File giornate non valido. Nessun dato aggiunto.','Invalid diary file. No data added.','Fichier invalide. Aucun ajout.'));
  }
});
