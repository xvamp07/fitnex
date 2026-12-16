
// Single-day, local parser for a pasted food note. Unsupported foods remain visible for review.
function parseFoodNote(text, defaultMeal) {
  const rows=[], calendar=new Set();
  const months='gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre'.split(' ');
  let meal=defaultMeal,skip=false;
  const meals=/^(?:(?:per|a|pour|for)\s+)?(colazione|breakfast|petit[- ]déjeuner|pranzo|lunch|déjeuner|snacks?|spuntin[oi]|merenda|goûter|collation|cena|dinner|dîner)\b\s*[:·–,-]?\s*/i;
  const amount=/(\d+(?:[.,]\d+)?)\s*(grammi|grammes?|grams?|kg|gr|g|millilitri|ml|cl|litri|l)(?![a-z])/i;
  for(let raw of text.split(/\r?\n/)){
    let line=raw.trim().replace(/^[•*–\-\s]+/,'').replace(/^\d+[.)]\s+/,'').trim();
    if(!line)continue;
    const date=line.match(/^(?:(?:lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica)\s+)?(\d{1,2})\s+([a-z]+)\s+(\d{4})$/i);
    if(date&&months.includes(date[2].toLowerCase())){
      const m=months.indexOf(date[2].toLowerCase())+1;
      calendar.add(`${date[3]}-${String(m).padStart(2,'0')}-${date[1].padStart(2,'0')}`);skip=false;continue;
    }
    const numericDate=line.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if(numericDate){calendar.add(`${numericDate[3]}-${numericDate[2].padStart(2,'0')}-${numericDate[1].padStart(2,'0')}`);skip=false;continue}
    if(/^\d{4}-\d\d-\d\d$/.test(line)){calendar.add(line);skip=false;continue}
    const relative=line.match(/^(oggi|ieri)\b[\s,:-]*/i);
    if(relative){
      calendar.add(relative[1].toLowerCase()==='oggi'?TODAY():pastDates(2)[0]);
      line=line.slice(relative[0].length).trim();
      skip=false;
      if(!line)continue;
    }
    if(/^(lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica)\s*:?$/i.test(line)){skip=false;continue}
    if(/^(allenamento|movimento|riepilogo|workout|summary|entraînement|sport|totale alimenti)/i.test(line)){skip=true;continue}
    const header=line.match(meals);
    if(header) {
      const key=foodKey(header[1]);
      meal=/^(colazione|breakfast|petit)/.test(key)?'Colazione':
        /^(pranzo|lunch|dejeuner)/.test(key)?'Pranzo':
        /^(cena|dinner|diner)/.test(key)?'Cena':'Spuntini';
      skip=false;
      line=line.slice(header[0].length).trim();
      if(!line || /^(?:· *)?[\d.,]+ *kcal$/i.test(line))continue;
    }
    if(skip||/^(?:passi |camminat[ao]|calorie|proteine|grassi|carboidrati|\d+\s*(?:passi|minuti))/i.test(line))continue;
    line=line.replace(/^(?:ho mangiato|ho preso|ho bevuto|mangio|i ate|i had)\s+/i,'');
    line=line.replace(/(\d+(?:[.,]\d+)?\s*(?:g|ml))\s*·.*$/i,'$1').replace(/(\d),(?=\d)/g,'$1.');
    const parts=line.split(/\s*(?:[;,+•]|\s+(?:e|and|et)\s+(?=\d))\s*/i);
    for(const part of parts){
      if(!part.trim())continue;
      const weight=part.match(amount);
      let value='',unit='g',query=part;
      if(weight){
        const u=weight[2].toLowerCase();
        unit=['ml','millilitri','l','litri','cl'].includes(u)?'ml':'g';
        value=Math.round(Number(weight[1].replace(',','.'))*(['kg','l','litri'].includes(u)?1000:u==='cl'?10:1)*100)/100;
        query=part.replace(weight[0],' ');
      }
      query=query.replace(/^\s*(di |de |of |d['’])/i,'').replace(/^\s*\d+\s+(?:pezzi\s+di\s+)?/i,'').replace(/[·.:\s-]+$/,'').replace(/\s+/g,' ').trim();
      if(!query&&!value)continue;
      rows.push({query:query.slice(0,100),value,unit,meal,original:part.trim()});
    }
  }
  return {rows,dates:[...calendar]};
}
function noteMatches(query) {
  if(!foodKey(query))return [];
  const matches=foodMatches(query).map(x=>x.f).filter(nutritionComplete);
  const exact=matches.filter(f=>foodKey(f.name)===foodKey(query));
  return exact.length ? exact : matches.slice(0,18);
}
function defaultNoteFood(row) {
  if(row.options.length===1)return row.options[0];
  if(/^(caju|cajou|cashews?|anacard[oi]|noix de cajou|kaju)$/.test(foodKey(row.query)))return row.options.find(f=>f.stage==='natural');
  return null;
}


function openNoteImport() {
  const t=foodText;
  const mealOptions=m=>MEALS.map(x=>`<option value="${x}" ${x===m?'selected':''}>${x}</option>`).join('');
  const body=`<form id="noteForm">
    <div class="note-fields">
      <label class="field">${t('Data','Date','Date')}<input type="date" id="noteDay" value="${view.page==='nutrition'?view.nutritionDate:TODAY()}" required></label>
      <label class="field">${t('Pasto predefinito','Default meal','Repas par défaut')}<select id="noteMeal">${mealOptions('Colazione')}</select></label>
    </div>
    <label class="field">${t('Incolla o scrivi i pasti di un giorno','Paste or type one day of meals','Colle ou saisis les repas du jour')}
      <textarea id="noteInput" rows="5" maxlength="8000" placeholder="${t('Colazione\\n150 g di nuggets cotti\\n50 g di oats secchi\\n20 g di caju','Breakfast\\n150 g cooked nuggets\\n50 g dry oats\\n20 g cashews','Petit-déjeuner\\n150 g de nuggets cuits\\n50 g de flocons secs\\n20 g de noix de cajou').replaceAll('\\n','\n')}"></textarea>
    </label>
    <small>${t('La nota resta qui. «Cerca online» invia solo il nome scelto a Open Food Facts.','Your note stays here. Online search sends only the selected name to Open Food Facts.','La note reste ici. La recherche envoie seulement le nom choisi à Open Food Facts.')}</small>
    <p id="noteStatus" role="status"></p>
    <div id="noteItems"></div>
    <div id="noteTotal" aria-live="polite"></div>
  </form>`;
  view.modal={type:'meal-note'};
  openModal(t('Importa da nota','Import from note','Importer une note'),t('Controlla peso e preparazione prima di salvare.','Review weights and preparation before saving.','Vérifie les poids et la préparation avant de valider.'),body,'Aggiungi al diario','noteForm','wide');
  const form=$('noteForm'),input=$('noteInput'),list=$('noteItems'),day=$('noteDay'),submit=document.querySelector('[form="noteForm"]');
  let rows=[],timer,parsed='',dateInText='',saving=false;
  view.modal.close=()=>{clearTimeout(timer);rows.forEach(r=>r.web.cancel())};
  const signature=f=>JSON.stringify([f.date,f.meal,foodKey(f.name),Number(f.grams),foodUnit(f)]);
  function record(r){
    const f=r.food,amount=Number(r.value);
    if(!nutritionComplete(f)||!day.value||!(amount>=.1&&amount<=20000)||!MEALS.includes(r.meal)||r.unit!==foodUnit(f))return null;
    return {name:f.name,...foodMeta(f),grams:amount,meal:r.meal,date:day.value,kcal:+f.kcal,protein:+f.protein,carbs:+f.carbs,fat:+f.fat,photo:null};
  }
  function check(){
    const seen=new Set(state.foods.filter(f=>f.date===day.value).map(signature));
    let kcal=0,p=0,c=0,fat=0,count=0,invalid=0;
    for(const r of rows){
      const f=record(r);
      const duplicate=f&&seen.has(signature(f));
      if(!r.manualCheck)r.check.checked=!duplicate;
      r.card.classList.toggle('skipped',!r.check.checked);
      const result=r.card.querySelector('.note-result');
      result.textContent=duplicate?t('Possibile doppione','Possible duplicate','Doublon possible'):
        !r.food?t('Scegli un alimento','Choose a food','Choisis un aliment'):
        r.unit!==foodUnit(r.food)?t('Controlla l’unità','Check the unit','Vérifie l’unité'):
        !f?t('Inserisci la quantità','Enter the amount','Indique la quantité'):
        `${fmt(f.grams*f.kcal/100)} kcal · P ${fmt(f.grams*f.protein/100,1)} g · C ${fmt(f.grams*f.carbs/100,1)} g · ${t('G','F','L')} ${fmt(f.grams*f.fat/100,1)} g`;
      if(!r.check.checked)continue;
      if(!f){invalid++;continue}
      seen.add(signature(f));
      const x=f.grams/100;
      kcal+=x*f.kcal;p+=x*f.protein;c+=x*f.carbs;fat+=x*f.fat;count++;
    }
    $('noteTotal').textContent=invalid?t(`Da completare · ${invalid}`,`To complete · ${invalid}`,`À compléter · ${invalid}`):
      count?`${t('Totale','Total','Total')} · ${fmt(kcal)} kcal · P ${fmt(p,1)} g · C ${fmt(c,1)} g · ${t('G','F','L')} ${fmt(fat,1)} g`:'';
    submit.disabled=saving||!count||!!invalid||parsed!==input.value;
    submit.textContent=t('Aggiungi al diario','Add to diary','Ajouter au journal')+(count?' · '+count:'');
  }
  function variants(r) {
    const holder=r.card.querySelector('.note-choice');
    const groups=new Set(r.options.filter(f=>f.group).map(f=>f.group));
    const common=groups.size===1?r.options.filter(f=>f.group).sort(prepOrder):[];
    const group=r.food?prepOptions(r.food):common;
    const label=t('Scegli la variante','Choose a match','Choisis la variante');
    holder.innerHTML=(r.options.length>1&&common.length!==r.options.length ?
      `<select class="note-select" aria-label="${label}"><option value="">${label}</option>${r.options.map((f,i)=>`<option value="${i}" ${f===r.food?'selected':''}>${escapeHTML(f.name)} · ${fmt(f.kcal)} kcal/100 ${foodUnit(f)}</option>`).join('')}</select>` :
      `<strong>${escapeHTML(r.food?.name||'')}</strong>`)+prepButtons(group,r.food);
    holder.onclick=e=>{
      const b=e.target.closest('[data-prep]');
      if(b){r.food=group[Number(b.dataset.prep)];variants(r);check()}
    };
    holder.onchange=e=>{
      if(e.target.matches('.note-select')){r.food=r.options[e.target.value];variants(r);check()}
    };
    r.card.querySelector('.note-unit').hidden=!r.food||r.unit===foodUnit(r.food);
  }
  function build(r){
    r.web=productSearch();
    r.options=noteMatches(r.query);
    r.food=defaultNoteFood(r);
    const card=r.card=document.createElement('section');
    card.className='note-row';
    const tryWeb=t('Cerca online','Search online','Chercher en ligne');
    const inputId='note-amount-'+list.childElementCount;
    card.innerHTML=`<label class="note-source"><input type="checkbox" checked><span>${escapeHTML(r.original)}</span></label>
      <div class="note-fields portion-fields">
        <div class="field">
          <label for="${inputId}">${t('Quantità','Amount','Quantité')} (${r.unit})</label>
          ${quantityControls(`<input id="${inputId}" type="number" step="any" inputmode="decimal" min="0.1" max="20000" value="${r.value}" placeholder="—">`)}
        </div>
        <label class="field">${t('Pasto','Meal','Repas')}<select>${mealOptions(r.meal)}</select></label>
      </div>
      <div class="note-choice"></div>
      <button type="button" class="btn sm note-unit" hidden>${t('Cambia unità e reinserisci il peso','Change unit and re-enter amount','Changer l’unité et la quantité')}</button>
      <div class="note-result"></div>
      <details ${r.options.length?'':'open'}><summary>${t('Cambia alimento','Change food','Changer d’aliment')}</summary>
        <input type="search" aria-label="${t('Nome alimento','Food name','Nom')}" maxlength="100" value="${escapeHTML(r.query)}">
        <button type="button" class="btn sm note-online">${tryWeb}</button><small role="status"></small>
      </details>`;
    r.check=card.querySelector('[type=checkbox]');
    r.check.onchange=()=>{r.manualCheck=true;check()};
    const num=card.querySelector('[type=number]');
    bindQuantity(num,()=>r.food&&foodUnit(r.food)===r.unit?r.food:{name:r.query,unit:r.unit});
    num.oninput=()=>{r.value=num.value;check()};
    const meal=card.querySelector('select');
    meal.onchange=()=>{r.meal=meal.value;check()};
    const search=card.querySelector('[type=search]'),status=card.querySelector('[role=status]');
    search.oninput=()=>{
      r.web.cancel();status.textContent='';
      r.query=search.value;r.options=noteMatches(r.query);r.food=defaultNoteFood(r);
      variants(r);check();
    };
    card.querySelector('.note-unit').onclick=()=>{
      r.unit=foodUnit(r.food);r.value=num.value='';
      card.querySelector('label[for]').textContent=t('Quantità','Amount','Quantité')+' ('+r.unit+')';
      variants(r);check();num.focus();
    };
    card.querySelector('.note-online').onclick=()=>{
      search.blur();
      r.web.run(search.value,status,foods=>{
        if(!foods.length)return;
        r.options=foods;r.food=defaultNoteFood(r);
        variants(r);check();
      });
    };
    variants(r);
    list.append(card);
  }
  function parse(){
    clearTimeout(timer);
    rows.forEach(r=>r.web.cancel());list.replaceChildren();rows=[];
    parsed=input.value;
    const data=parseFoodNote(parsed,$('noteMeal').value);
    const error=data.dates.length>1?t('Importa un solo giorno per volta.','Import one day at a time.','Importe une journée à la fois.'):
      data.rows.length>40?t('Dividi la nota in gruppi di 40 alimenti.','Split into groups of 40 foods.','Divise la note en groupes de 40 aliments.'):
      parsed.trim()&&!data.rows.length?t('Scrivi un alimento per riga.','Use one food per line.','Écris un aliment par ligne.'):'';
    if(data.dates[0]&&data.dates[0]!==dateInText)day.value=data.dates[0];
    dateInText=data.dates[0];
    if(!error){rows=data.rows;rows.forEach(build)}
    $('noteStatus').textContent=error||(rows.length?t('Togli la spunta per escludere una riga.','Uncheck to skip an item.','Décoche une ligne pour l’ignorer.'):'');
    check();
  }
  input.oninput=()=>{submit.disabled=true;clearTimeout(timer);timer=setTimeout(parse,280)};
  $('noteMeal').onchange=parse;
  day.onchange=check;
  form.noValidate=true;
  form.onsubmit=e=>{
    e.preventDefault();check();
    if(submit.disabled)return;
    saving=true;submit.disabled=true;
    const previous=state.foods,custom=state.customFoods;
    const selected=rows.filter(r=>r.check.checked).map(record);
    state.foods=previous.concat(selected.map(f=>({...f,id:sid()})));
    state.customFoods=custom.slice();
    for(const f of selected){
      if(f.barcode&&!state.customFoods.some(c=>c.barcode===f.barcode)){
        const {name,kcal,protein,carbs,fat}=f;
        state.customFoods.push({name,kcal,protein,carbs,fat,...foodMeta(f)});
      }
    }
    if(!saveState()){state.foods=previous;state.customFoods=custom;saving=false;check();return}
    view.nutritionDate=day.value;
    closeModal();render();
    showToast(t('Alimenti salvati','Foods saved','Aliments enregistrés')+' · '+selected.length);
  };
  check();
}
