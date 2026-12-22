
// USDA SR Legacy FDC 171413 lists 13.5 g of olive oil per tablespoon.
const STANDARD_HALF_SPOON=6.75;
function oliveHalfSpoon(){
  const custom=Number(state.settings.oliveHalfSpoon);
  return custom>=0.1&&custom<=50?custom:STANDARD_HALF_SPOON;
}
function oliveGrams(spoons){
  return Math.round(oliveHalfSpoon()*2*spoons*1000)/1000;
}
function oliveSpoons(text){
  // Accept only explicit tablespoons. Approximate amounts and teaspoons require review.
  const s=text.toLowerCase().replace(/\s+/g,' ').trim();
  if(/\b(quasi|circa|poco|scarso|abbondante|po|meno|più)\b|[~≈+−-]/.test(s))return null;
  const spoon=s.match(/(?:^|\s)(un mezzo|mezzo|mezza|un|uno|due|tre quarti|½|¾|¼|\d+\s*\/\s*\d+|\d+(?:\.\d+)?)\s+cucchi(?:aio|ai|ao)\b/g);
  if(spoon?.length!==1)return null;
  const amount=spoon[0].trim().replace(/\s+cucch\w+$/,'').replace(/\s/g,'');
  const n=({unmezzo:.5,mezzo:.5,mezza:.5,un:1,uno:1,due:2,trequarti:.75,'½':.5,'1/2':.5,'¾':.75,'3/4':.75,'¼':.25,'1/4':.25})[amount]??Number(amount);
  return n>0&&n<=10?n:null;
}

// Rebuild editable text from the current diary, including manual foods and later corrections.
function mealNoteLine(grams,unit,name){
  if(grams==null)return name.replace(/[\r\n]+/g,' ');
  return String(grams).replace('.',',')+' '+unit+' '+name.replace(/[\r\n]+/g,' ');
}
function readMealChanges(text,meal,existing){
  const rows=[],available=new Set(existing);
  for(const raw of text.split(/\r?\n/)){
    const line=raw.trim();
    if(!line)continue;
    const draft=[...available].find(f=>f.needsWeight&&f.name===line);
    if(draft){
      available.delete(draft);
      rows.push({source:draft,known:draft.choice,query:draft.name,original:draft.original||line,meal,value:'',unit:foodUnit(draft)});
      continue;
    }
    const simple=line.match(/^(\d+(?:[.,]\d+)?)\s*(g|ml)\s+(?:di\s+)?(.+)$/i);
    if(simple){
      const grams=Number(simple[1].replace(',','.')),unit=simple[2].toLowerCase();
      const matches=existing.filter(f=>foodUnit(f)===unit&&f.name.replace(/[\r\n]+/g,' ').trim()===simple[3]);
      const source=matches.find(f=>available.has(f)&&+f.grams===grams)||matches.find(f=>available.has(f));
      const food=source||matches[0];
      if(food){
        available.delete(source);
        rows.push({source,known:food.pending?food.choice:food,query:food.name,original:line,meal,value:grams,unit});
        continue;
      }
    }
    const result=parseFoodNote(line,meal);
    // Never silently drop lines or move an edited meal to another date.
    if(result.dates.length||!result.rows.length||result.rows.some(r=>r.meal!==meal))return {rows:[],dates:[],invalidLine:true};
    rows.push(...result.rows);
  }
  return {rows,dates:[]};
}

// Join a label to the preceding ingredient. Serving examples are metadata, never portions eaten.
function noteLabelLines(text){
  const out=[];
  let label=null,serving=false;
  for(const raw of text.split(/\r?\n/)){
    const line=raw.replace(/^\s*[-–•*#]*\s*/,'').trim();
    if(!line)continue;
    const basis=line.match(/^per\s+(?:ogni\s+)?100\s*(g|ml)\s*:?\s*$/i);
    if(basis){
      label=out.at(-1);
      serving=false;
      if(label)label.facts=' per 100 '+basis[1].toLowerCase();
      continue;
    }
    const example=line.match(/^per\s+(?:1|una?)?\s*(?:porzione|misurino|dose|serving)\s*(?:\(([\d.,]+)\s*(g|ml)\))?\s*:?\s*$/i);
    if(example){
      serving=true;
      if(label&&example[1]&&label.facts.toLowerCase().startsWith(' per 100 '+example[2].toLowerCase()))
        label.serving=Number(example[1].replace(',','.'));
      continue;
    }
    const barcode=line.match(/^(?:codice a barre|barcode|ean)\s*:?\s*([\d -]+)$/i);
    if(barcode){
      const code=packReader.clean(barcode[1]);
      if(out.length&&packReader.valid(code))out.at(-1).barcode=code;
      continue;
    }
    if(/^(?:energia|valore energetico|calorie|proteine|carboidrati|(?:di cui )?zuccheri|grassi(?: saturi)?|(?:di cui )?acidi grassi saturi|fibre(?: alimentari)?|sale|sodio)\s*:/i.test(line)){
      if(label&&!serving)label.facts+=' '+line;
      continue;
    }
    serving=false;label=null;
    out.push({raw,facts:''});
  }
  return out;
}
function noteProduct(r){
  if(!r.nutritionLabel)return null;
  const pairs=[...r.nutritionLabel.matchAll(/\b(calorie|proteine|carboidrati|grassi)\s*:\s*(\d+(?:[.,]\d+)?)\s*(kcal|g)\b/gi)];
  const facts=Object.fromEntries(pairs.filter(m=>m[3].toLowerCase()===(m[1].toLowerCase()==='calorie'?'kcal':'g')).map(m=>[m[1].toLowerCase(),Number(m[2].replace(',','.'))]));
  const f={name:r.query,unit:r.unit,kcal:facts.calorie,protein:facts.proteine,carbs:facts.carboidrati,fat:facts.grassi};
  if(pairs.length!==4||!nutritionComplete(f)||!new RegExp('100\\s*'+r.unit+'\\b','i').test(r.nutritionLabel))return null;
  const pack=r.query.match(/\s+[-–—]\s*([\d.,]+)\s*(g|ml)$/i);
  if(pack&&pack[2].toLowerCase()===r.unit){
    f.pack=Number(pack[1].replace(',','.'));
    f.name=r.query.slice(0,pack.index).trim();
  }
  if(r.barcode)Object.assign(f,{barcode:r.barcode,serving:r.serving,source:'label'});
  return f;
}
// Reuse a single unambiguous label later in this note, never across different products.
function noteLabelMatches(rows){
  const labels=new Map();
  const normalized=s=>foodKey(s).replace(/\b(?:mayonese|mayonnaise)\b/g,'maionese');
  for(const r of rows){
    if(r.nutritionLabel){
      r.known=noteProduct(r);
      const name=normalized(r.known?.name||r.query);
      const aliases=[name];
      const sauces=name.match(/\b(?:ketchup|maionese)\b/g)||[];
      if(new Set(sauces).size===1)aliases.push(sauces[0]);
      for(const alias of aliases){
        const prev=labels.get(alias);
        if(!labels.has(alias))labels.set(alias,r.known);
        else if(!prev||!r.known||prev.barcode!==r.known.barcode||prev.name!==r.known.name||foodFields.some(([k])=>prev[k]!==r.known[k]))labels.set(alias,null);
      }
    }else{
      const match=labels.get(normalized(r.query));
      if(match&&match.unit===r.unit){r.known=match;r.reusedLabel=true}
    }
  }
}

// Single-day, local parser for a pasted food note. Unsupported foods remain visible for review.
function parseFoodNote(text, defaultMeal) {
  const rows=[],calendar=new Set(),weekdays=new Set();
  const months='gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre'.split(' ');
  let meal=defaultMeal,skip=false,period='';
  const meals=/^(?:(?:per|a|pour|for)\s+)?(colazione|breakfast|petit[- ]déjeuner|pranzo|lunch|déjeuner|snacks?|spuntin[oi]|merenda|(?:pre|post)[ -]?workout|goûter|collation|cena|dinner|dîner)\b\s*[:·–,-]?\s*/i;
  const amount=/(\d+(?:[.,]\d+)?)\s*(grammi|grammes?|grams?|kg|gr|g|millilitri|ml|cl|litri|l)(?![a-z])/i;
  // A signed amount with no food name changes the previous quantity on that line.
  const signed=/\s*([+−-])\s*(\d+(?:\.\d+)?)\s*(kg|grammi|gr|g|ml|cl|l)(?=\s*(?:$|[+−,;•-]))/gi;
  // A measured weight on the line after a spoon description supersedes the spoon.
  text=text.replace(/^([^\n]*cucchi[^\n]*)\r?\n\s*(?:e )?ho misurato e (?:equivale a|sono)\s*(\d+(?:[.,]\d+)?)\s*g\s*$/gim,
    (all,desc,g)=>/\bmiele\b/i.test(desc)&&!/\d\s*g\b/i.test(desc)?g+' g miele':all);
  const joined=text.replace(/\r?\n\s*(?=[+−-]\s*\d+(?:[.,]\d+)?\s*(?:g|gr|ml)\s*(?:$|\r?\n))/gi,' ');
  for(const {raw,facts,serving,barcode} of noteLabelLines(joined)){
    let line=raw.trim().replace(/^[#•*–\-\s]+/,'').replace(/^\d+[.)]\s+/,'').trim();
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
    if(/^(lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica)\s*:?$/i.test(line)){weekdays.add(foodKey(line));skip=false;continue}
    if(/^(allenamento|movimento|riepilogo|workout|summary|entraînement|sport|totale alimenti)/i.test(line)){skip=true;continue}
    const header=line.match(meals);
    if(header) {
      const key=foodKey(header[1]);
      period=key.replace(/ /g,'')==='preworkout'?'Pre workout':key.replace(/ /g,'')==='postworkout'?'Post workout':'';
      meal=/^(colazione|breakfast|petit)/.test(key)?'Colazione':
        /^(pranzo|lunch|dejeuner)/.test(key)?'Pranzo':
        /^(cena|dinner|diner)/.test(key)?'Cena':'Spuntini';
      skip=false;
      line=line.slice(header[0].length).trim();
      if(!line || /^(?:· *)?[\d.,]+ *kcal$/i.test(line))continue;
    }
    if(/^(?:(?:upper|lower)(?: body)? [ab]$|(?:sono stato|per .{1,35}) in piedi\b|inclinazione\b|ho bruciato\b|\d+\s*(?:mimuti|minuti|min)\b)/i.test(line))continue;
    if(!/\d/.test(line)&&/^(?:ho mangiato a casa |non vole\w+ cenare )/i.test(line))continue;
    line=line.replace(/^e\s+(?=\d)/i,'').replace(/\blenticche\b/gi,'lenticchie').replace(/^di pollo quasi (\d+\s*g) di pollo$/i,'$1 pollo');
    if(skip||/^(?:passi |camminat[ao]|calorie|proteine|grassi|carboidrati|\d+\s*(?:passi|minuti))/i.test(line))continue;
    line=line.replace(/^(?:ho mangiato|ho preso|ho bevuto|mangio|i ate|i had)\s+/i,'');
    line=line.replace(/(\d+(?:[.,]\d+)?\s*(?:g|ml))\s*·.*$/i,'$1').replace(/(\d),(?=\d)/g,'$1.');
    line=line.replace(/\s+(?:con|e)\s+(?:un\s+po[’']?\s+(?:di\s+)?)?(?=(?:(?:quasi\s+|circa\s+)?(?:\d+(?:[./]\d+)?|[½¾¼]|un|due|(?:un )?mezzo|tre quarti)\s*(?:g|ml|cucch\w*)\s+(?:di\s+|d[’'])?)?olio\b)/i,';');
    // Keep trailing weight adjustments on a food with a long spoken description.
    line=line.replace(/^(\d+(?:\.\d+)?\s*g\s+(?:di )?(?:carne di )?(?:pancia|trippa) (?:di |della )?pecora)\s+diciamo\b.*?((?:[+−-]\s*\d+(?:\.\d+)?\s*g\s*)+)$/i,'$1 $2');
    const label=line.match(/\s+(?:che\s+)?per (?:ogni )?100\s*(?:g|ml)\b.*$/i)?.[0]||'';
    if(label)line=line.slice(0,-label.length);
    const parts=line.split(/\s*(?:[;,•]|\+(?!\s*\d+(?:\.\d+)?\s*(?:kg|grammi|gr|g|ml|cl|l)\s*(?:$|[+−,;•-]))|\s+(?:e|and|et)\s+(?=\d))\s*/i);
    for(let part of parts){
      if(!part.trim())continue;
      const last=part===parts[parts.length-1];
      const nutritionLabel=last?(facts||label):'';
      const original=part.trim()+nutritionLabel;
      const skin=/[−-]\s*\d+(?:\.\d+)?\s*g\s+(?:(?:di|della)\s+)?pelle\b/i.test(part);
      part=part.replace(/([−-]\s*\d+(?:\.\d+)?\s*(?:g|gr|grammi))\s+(?:(?:di|della|delle|dell['’])\s*)?(?:oss[oa]|pelle|buccia|gusci[oa])(?=\s*(?:$|[+−-]))/gi,'$1');
      // Keep the original line visible, but repair a missing space or a stray v in "43gvdi".
      part=part.replace(/(\d)\s*(grammi|grams?|kg|gr|g|ml)\s*v?di(?=\s|uov[ao]\b)/gi,'$1 $2 di ')
        .replace(/(\d)(kg|gr|g|ml)(?=uov[oa]\b|riso\b|carne\b|salsicc(?:ia|e)\b|cipoll[ae]\b|pollo\b|pomodor[oi]\b|pasta\b)/gi,'$1 $2 ');
      const additions=[];
      part=part.replace(signed,(_,sign,number,unit)=>{
        additions.push({sign:sign==='+'?1:-1,n:Number(number),unit:unit.toLowerCase()});
        return '';
      });
      // A joined two-digit egg weight with a signed gram adjustment can omit the first unit.
      const inferredGrams=additions.length>0&&additions.every(a=>a.unit==='g')&&/^\d{2,4}uov[ae]\b/i.test(part);
      if(inferredGrams)part=part.replace(/^(\d+)/,'$1 g ');
      const weight=part.match(amount);
      let value='',unit='g',query=part;
      if(weight){
        const u=weight[2].toLowerCase();
        unit=['ml','millilitri','l','litri','cl'].includes(u)?'ml':'g';
        value=Math.round(Number(weight[1].replace(',','.'))*(['kg','l','litri'].includes(u)?1000:u==='cl'?10:1)*100)/100;
        query=part.replace(weight[0],' ');
        for(const change of additions){
          const changeUnit=['l','cl','ml'].includes(change.unit)?'ml':'g';
          if(changeUnit!==unit){value='';break}
          const factor=change.unit==='kg'||change.unit==='l'?1000:change.unit==='cl'?10:1;
          value=Math.round((value+change.sign*change.n*factor)*1000)/1000;
        }
        if(value<=0)value='';
      }
      query=query.replace(/^\s*(di |de |of |d['’])/i,'').replace(/^\s*\d+\s+(?:pezzi\s+di\s+)?/i,'').replace(/[·.:\s-]+$/,'').replace(/\s+/g,' ').trim();
      if(!query&&!value)continue;
      // Identify the ingredient independently of a spoon description or a typo.
      const ingredient=foodKey(query).replace(/\b(?:quasi|circa|un|uno|una|po|mezzo|mezza|poco|due|tre quarti|cucch\w*|\d+)\b/g,' ').replace(/\s+/g,' ').trim();
      let spoons=null;
      if(/^(?:(?:di|d) )?olio (?:extra ?vergine )?(?:(?:di |d )?oliva|evo)$/.test(ingredient)){
        query='Olio d’oliva';
        if(!weight&&!additions.length)spoons=oliveSpoons(original);
        if(spoons)value=oliveGrams(spoons);
      }
      if(skin&&/^ali di pollo(?: cott[oe])?$/i.test(query))query+=' senza pelle';
      rows.push({query:query.slice(0,100),value,unit,meal,original,spoons,period,nutritionLabel,inferredGrams,barcode:last?barcode:null,serving:last?serving:null});
    }
  }
  noteLabelMatches(rows);
  return {rows,dates:[...calendar],weekdays:[...weekdays]};
}
function noteMatches(query) {
  if(!foodKey(query))return [];
  const key=searchTerms(query).join(' ');
  if(/^(?:carne )?(?:pancia|trippa) pecora cotto$/.test(key))query='Trippa di pecora (cotta)';
  if(/^(?:carne )?(?:pancia|trippa) pecora$/.test(key))return FOOD_LIBRARY.filter(f=>f.name==='Trippa di pecora (cotta)');
  if(/^(?:pomodor[oi] )+(?:fresc[ohi]+|crudo)$/.test(key))query='Pomodoro';
  if(/^pollo petto( cotto| crudo)?$/.test(key))query='Petto di pollo'+key.slice('pollo petto'.length);
  if(/^uov[ao] crudo$/.test(key))query='Uovo intero (senza guscio)';
  if(/^uov[ao] strapazzat[oaie]$/.test(key))query='Uova strapazzate (senza grassi aggiunti)';
  if(/^manzo macinato (cotto|crudo)$/.test(key))query='Manzo macinato 10% grassi ('+key.split(' ').pop()+')';
  if(/^(salsiccia )?merguez cotto$/.test(key))query='Merguez (cotta)';
  let matches=foodMatches(query).map(x=>x.f).filter(nutritionComplete);
  if(/^(pollo (cotto|arrosto)|cooked chicken|poulet cuit)$/.test(foodKey(query))){
    matches=matches.filter(f=>[171054,171477].includes(f.fdc));
  }
  const exact=matches.filter(f=>foodKey(f.name)===foodKey(query));
  return exact.length ? exact : matches.slice(0,18);
}
function defaultNoteFood(row) {
  if(/\b(?:pancia|trippa)\b.*\bpecora\b/.test(foodKey(row.query))&&!/\b(?:cott[oa]|bollit[oa])\b/.test(foodKey(row.query)))return null;
  if(row.options.length===1){
    const food=row.options[0];
    if(food.usav&&foodKey(food.name)!==foodKey(row.query))return null;
    return food;
  }
  const terms=searchTerms(row.query);
  if(terms.length===1&&/^(cachi|caco|kaki|caki|khaki|persimmon)$/.test(terms[0]))return row.options.find(f=>f.fdc===169941);
  if(/^(pollo (cotto|arrosto)|cooked chicken|poulet cuit)$/.test(foodKey(row.query)))return row.options.find(f=>f.fdc===171054);
  if(/^riso (cott[oa]|crud[oa])$/.test(foodKey(row.query)))return row.options.find(f=>f.name.startsWith('Riso bianco'));
  if(/^(caju|cajou|cashews?|anacard[oi]|noix de cajou|kaju)$/.test(foodKey(row.query)))return row.options.find(f=>f.stage==='natural');
  return null;
}


function mealPastePanel(day){
  const t=foodText;
  const meals=['Colazione','Spuntini','Pranzo','Cena'];
  return `<section class="span-12 panel panel-pad paste-panel">
    <div><h2>${t('I miei pasti','My meals','Mes repas')}</h2>
    <button class="paste-all" data-action="import-meals">${t('Tutto il giorno','Whole day','Journée entière')} ${ico('chevron','sm')}</button></div>
    <div class="paste-meals">${meals.map(meal=>{
      const entries=mealEntries(day,meal),count=entries.length;
      return `<button data-action="import-meals" data-meal="${meal}"><b>${meal==='Spuntini'?'Snack':meal}</b><span>${entries.some(f=>f.pending)?t("In attesa","Pending","En attente"):count?fmt(mealTotals(day,meal))+' kcal':ico('plus','sm')}</span><small>${count?t('Modifica','Edit','Modifier'):t('Incolla','Paste','Coller')}</small></button>`;
    }).join('')}</div>
    <label class="btn" id="importDaysLabel">${ico('download','sm')} ${t('Importa giornate','Import days','Importer des journées')}<input type="file" id="importDays" accept=".json,application/json" hidden></label>
    ${queuePanel(day)}
    ${strengthShortcut(day)}
  </section>`;
}

function openNoteImport(defaultMeal='Colazione',showSaved=false,prefill='',focusId='') {
  const t=foodText;
  const date=view.page==='nutrition'?view.nutritionDate:TODAY();
  const existing=showSaved?mealEntries(date,defaultMeal):[];
  const editing=existing.length>0;
  const mealOptions=m=>MEALS.map(x=>`<option value="${x}" ${x===m?'selected':''}>${x}</option>`).join('');
  const body=`<form id="noteForm">
    <div id="noteEntry">
    <div class="note-fields" ${editing?'hidden':''}>
      <label class="field">${t('Data','Date','Date')}<input type="date" id="noteDay" value="${view.page==='nutrition'?view.nutritionDate:TODAY()}" required></label>
      <label class="field">${t('Pasto','Meal','Repas')}<select id="noteMeal">${mealOptions(defaultMeal)}</select></label>
    </div>
    <div class="paste-input"><label for="noteInput">${editing?t('Nota del pasto','Meal note','Note du repas'):t('La tua nota','Your note','Ta note')}</label><button type="button" class="btn sm" id="readNote">${editing?t('+ Aggiungi da nota','+ Add from note','+ Ajouter une note'):t('Incolla','Paste','Coller')}</button></div>
    <label class="field">
      <textarea id="noteInput" rows="3" maxlength="8000" placeholder="${t('180 g di riso cotto +20 g\n100 g di pollo cotto','180 g cooked rice +20 g\n100 g cooked chicken','180 g de riz cuit +20 g\n100 g de poulet cuit')}"></textarea>
    </label>
    <small id="pasteHint"></small>
    </div>
    <div id="noteSaved" role="status" hidden></div>
    <div id="noteTotal" aria-live="polite"></div>
    <button id="reviewMissing" type="button" class="btn sm" hidden></button>
    <p id="noteStatus" role="status"></p>
    <div id="noteMovement" hidden></div>
    <div id="noteItems"></div>
  </form>`;
  view.modal={type:'meal-note'};
  const title=editing?(defaultMeal==='Spuntini'?'Snack':defaultMeal):t('Importa da nota','Import from note','Importer une note');
  const subtitle=editing?shortDate(date)+' · '+t('Modifica il testo o tocca un alimento.','Edit the text or tap a food.','Modifie le texte ou touche un aliment.'):t('Controlla peso e preparazione prima di salvare.','Review weights and preparation before saving.','Vérifie les poids et la préparation avant de valider.');
  openModal(title,subtitle,body,'Aggiungi al diario','noteForm','wide');
  const form=$('noteForm'),input=$('noteInput'),list=$('noteItems'),day=$('noteDay'),submit=document.querySelector('[form="noteForm"]');
  $('readNote').onclick=async()=>{
    if(editing){
      if(dirty&&!confirm(t('Scartare le modifiche non salvate e aggiungere altri alimenti?','Discard unsaved changes and add more foods?','Abandonner les modifications et ajouter des aliments ?')))return;
      closeModal();openNoteImport(defaultMeal);return;
    }
    const previous=input.value;
    try {
      const text=await navigator.clipboard.readText();
      if(!input.isConnected || savedCount || previous!==input.value)return;
      if(!text.trim()||text.length>input.maxLength)throw Error('paste');
      input.value=text;
      $('pasteHint').textContent='';
      parse();
    }catch{
      if(!input.isConnected)return;
      input.focus();input.select();
      $('pasteHint').textContent=t('Tieni premuto nella nota e scegli Incolla.','Press and hold in the note, then tap Paste.','Appuie dans la note puis choisis Coller.');
    }
  };
  let rows=[],timer,parsed='',dateInText='',saving=false,savedCount=0,dirty=false;
  view.modal.close=()=>{clearTimeout(timer);rows.forEach(r=>r.web.cancel())};
  const signature=f=>JSON.stringify([f.date,f.meal,isBeefSausage(f.name)?'salsiccia manzo cotta':foodKey(f.name),Number(f.grams),foodUnit(f)]);
  let activityRows=[];
  function record(r){
    const attrs={note:r.source?.note||r.period||'',importKey:r.source?.importKey};
    if(r.nutritionLabel&&!r.food)attrs.note=[attrs.note,r.nutritionLabel.trim()].filter(Boolean).join(' · ');
    const entry=foodRecord(r);
    return entry?{...entry,...attrs}:null;
  }
  function foodRecord(r){
    const f=r.food,amount=Number(r.value);
    if(day.value&&MEALS.includes(r.meal)&&r.value===''&&(f?.name||r.query.trim())){
      const choice=nutritionComplete(f)?{name:f.name,unit:foodUnit(f),fdc:f.fdc,usav:f.usav,...foodMeta(f),kcal:+f.kcal,protein:+f.protein,carbs:+f.carbs,fat:+f.fat}:null;
      return {pending:true,needsWeight:true,review:true,grams:null,meal:r.meal,date:day.value,
        name:f?.name||r.query.trim(),unit:r.unit,original:r.original,choice};
    }
    if(!f&&day.value&&canQueue(r))return {...queuedRecord(r,day.value),...(r.nutritionLabel?{review:true,original:r.original}:{})};
    if(!nutritionComplete(f)||!day.value||!(amount>=.1&&amount<=20000)||!MEALS.includes(r.meal)||r.unit!==foodUnit(f))return null;
    if(r.source&&!r.source.pending&&f===r.stored)return {...r.source,grams:amount,meal:r.meal};
    return {name:f.name,...foodMeta(f),grams:amount,meal:r.meal,date:day.value,kcal:+f.kcal,protein:+f.protein,carbs:+f.carbs,fat:+f.fat,photo:null};
  }
  function check(){
    const seen=new Set([...state.foods,...waitingFoods()].filter(f=>f.date===day.value).map(signature));
    const ready=[],pending=[];
    let kcal=0,p=0,c=0,fat=0;
    for(const r of rows){
      const f=record(r);
      const duplicate=!editing&&f&&seen.has(signature(f));
      if(!r.manualCheck)r.check.checked=!duplicate;
      r.card.classList.toggle('skipped',!r.check.checked);
      r.card.querySelector('.note-name').textContent=r.food?.name||r.query;
      r.card.querySelector('.note-weight').textContent=r.value?(r.spoons?'≈ ':'')+fmt(r.value,3)+' '+r.unit:'—';
      r.card.querySelector('.note-meal').textContent=r.meal==='Spuntini'?(r.period||'Snack'):r.meal;
      r.card.classList.toggle('incomplete',(!f||!!f.pending) && r.check.checked);
      const result=r.card.querySelector('.note-result');
      result.textContent=duplicate?t('Possibile doppione','Possible duplicate','Doublon possible'):
        f?.needsWeight?t('Bozza · aggiungi il peso ora o più tardi','Draft · add weight now or later','Brouillon · ajoute le poids maintenant ou plus tard'):
        f?.pending?t('Quantità salvabile · valori in attesa','Save portion · values pending','Quantité à enregistrer · valeurs en attente'):
        !r.food?t('Scegli un alimento','Choose a food','Choisis un aliment'):
        r.unit!==foodUnit(r.food)?t('Controlla l’unità','Check the unit','Vérifie l’unité'):
        !f?t('Inserisci la quantità','Enter the amount','Indique la quantité'):
        `${fmt(f.grams*f.kcal/100)} kcal · P ${fmt(f.grams*f.protein/100,1)} g · C ${fmt(f.grams*f.carbs/100,1)} g · ${t('G','F','L')} ${fmt(f.grams*f.fat/100,1)} g`;
      const estimate=r.card.querySelector('.note-estimate');
      estimate.textContent=r.food?.fdc===174618?beefEstimateLabel():r.food?.usav?'USAV · Banca dati svizzera dei valori nutritivi 7.1':r.food?.fdc===171054?t('Stima per pollo arrosto senza pelle. Tocca per scegliere il petto.','Estimate for skinless roast chicken. Tap to select breast.','Estimation pour du poulet rôti sans peau. Touche pour choisir le blanc.'):
        r.food?.fdc===170050?t('Stima per pomodoro cotto semplice. Registra a parte olio e altri ingredienti.','Plain cooked tomato estimate. Log oil and other ingredients separately.','Estimation pour la tomate cuite nature. Ajoute séparément l’huile et les autres ingrédients.'):'';
      if(r.inferredGrams)estimate.textContent=t('Grammi dedotti dalla somma. Controlla il peso.','Grams inferred from the addition. Check weight.','Grammes déduits de la somme. Vérifie le poids.');
      if(r.reusedLabel&&r.food===r.stored)estimate.textContent=t('Stessa etichetta della nota','Same label from this note','Même étiquette de la note');
      if(!r.check.checked)continue;
      if(!f){pending.push(r);continue}
      ready.push(f);
      seen.add(signature(f));
      if(f.pending)continue;
      const x=f.grams/100;
      kcal+=x*f.kcal;p+=x*f.protein;c+=x*f.carbs;fat+=x*f.fat;
    }
    const count=ready.length,invalid=pending.length;
    const queued=ready.filter(f=>f.pending).length;
    const totals=count>queued?`${fmt(kcal)} kcal · P ${fmt(p,1)} g · C ${fmt(c,1)} g · ${t('G','F','L')} ${fmt(fat,1)} g`:'';
    const partial=count>0&&invalid>0;
    $('noteTotal').textContent=partial?t(`Parziale · ${invalid} da completare`,`Partial · ${invalid} to complete`,`Partiel · ${invalid} à compléter`)+'\n'+totals:totals;
    const drafts=ready.filter(f=>f.needsWeight).length;
    const first=pending[0]||rows.find(r=>r.check.checked&&r.value===''&&r.query);
    $('reviewMissing').hidden=!first;
    const missingAction=first?.food?.fdc===171413&&!first.value?t('Scegli la quantità','Choose amount','Choisir la quantité'):t('Completa','Review','Compléter');
    if(first){
      $('reviewMissing').textContent=missingAction+' · '+(first.food?.name||first.query||first.original);
      $('reviewMissing').onclick=()=>{
        const button=first.card.querySelector('.note-review');
        if(button.getAttribute('aria-expanded')==='false')button.click();
        first.card.scrollIntoView({block:'center'});
      };
    }
    if(rows.length)$('noteStatus').textContent=!count&&!invalid?
      t('Nessuna riga selezionata. Controlla i possibili doppioni.','Nothing selected. Check for possible duplicates.','Aucune sélection. Vérifie les doublons possibles.'):
      partial?
      t('Puoi salvare subito gli alimenti pronti. Gli altri restano qui da completare.','Save ready foods now. The rest stay here for review.','Enregistre les aliments prêts. Les autres restent ici à compléter.'):
      savedCount?(invalid?t('Completa le righe rimaste prima di chiudere.','Finish the remaining items before closing.','Complète les aliments restants avant de fermer.'):''):
      t('Togli la spunta per escludere una riga.','Uncheck to skip an item.','Décoche une ligne pour l’ignorer.');
    submit.disabled=saving||!day.value||(!count&&!invalid)||parsed!==input.value;
    submit.textContent=!count&&invalid?missingAction:
      partial?t(count===1?'Salva 1 alimento':`Salva ${count} alimenti`,count===1?'Save 1 item':`Save ${count} items`,count===1?'Enregistrer 1 aliment':`Enregistrer ${count} aliments`):
      t('Aggiungi al diario','Add to diary','Ajouter au journal')+(count?' · '+count:'');
    if(editing){
      if(rows.length)$('noteStatus').textContent=invalid?t('Completa le righe prima di aggiornare il pasto.','Complete the rows before updating.','Complète les lignes avant de modifier le repas.'):
        t('Una riga per alimento. Le modifiche aggiornano il pasto già registrato.','One food per line. Changes update the saved meal.','Un aliment par ligne. Les changements modifient le repas enregistré.');
      submit.textContent=invalid?missingAction:t('Salva modifiche','Save changes','Enregistrer');
    }
    if(queued){
      $('noteTotal').textContent=t('Valori in attesa','Pending','En attente')+' · '+queued+(totals?'\n'+t('Parziale','Partial','Partiel')+' · '+totals:'');
      $('noteStatus').textContent=searchNotice();
      if(!invalid&&!editing)submit.textContent=t('Salva nel diario','Save to diary','Enregistrer')+' · '+count;
      if(invalid)$('noteStatus').textContent=t('Controlla le quantità mancanti.','Check missing amounts.','Vérifie les quantités manquantes.')+' '+searchNotice();
    }
    const skipped=rows.filter(r=>!r.check.checked).length;
    if(drafts){
      $('noteTotal').textContent=[
        t('Con valori','Calculated','Calculés')+' · '+(count-queued),
        t('Senza peso','Missing weight','Sans poids')+' · '+drafts,
        queued>drafts?t('In attesa','Pending','En attente')+' · '+(queued-drafts):'',
        totals?t('Parziale','Partial','Partiel')+' · '+totals:''
      ].filter(Boolean).join('\n');
      $('noteStatus').textContent=t('Le righe senza peso restano nel pasto come bozze, escluse dai totali.','Rows without weight stay in the meal as drafts, outside totals.','Les lignes sans poids restent en brouillon, hors totaux.')+(queued>drafts?' '+searchNotice():'');
    }
    if(skipped&&count)$('noteStatus').textContent+=' '+t('Righe escluse o già presenti','Skipped or duplicate rows','Lignes ignorées ou déjà enregistrées')+' · '+skipped+'.';
    if(count&&queued&&!invalid&&!editing)submit.textContent=t('Salva','Save','Enregistrer')+' '+count+' '+t(count===1?'voce':'voci',count===1?'item':'items',count===1?'entrée':'entrées');
    const movementCount=activityRows.filter(x=>x.check.checked).length;
    if(movementCount&&!editing&&!saving&&parsed===input.value&&day.value&&rows.length){
      submit.disabled=false;
      submit.textContent=t('Salva','Save','Enregistrer')+' · '+count+' + '+movementCount+' '+t('attività','activities','activités');
      if(!count&&!invalid)$('noteStatus').textContent=t('Solo movimento','Movement only','Mouvement uniquement');
    }
    return {ready,pending};
  }
  function variants(r) {
    const holder=r.card.querySelector('.note-choice');
    const suggestions=r.card.querySelector('.note-similar');
    const local=r.options.length?[]:localFoodSuggestions(r.query);
    suggestions.hidden=!local.length;
    suggestions.innerHTML=local.length?`<small>${t('Alimenti simili · Scegli se corrisponde','Similar foods · Check before choosing','Aliments proches · Vérifie avant de choisir')}</small>`+local.map((f,i)=>`<button type="button" class="btn sm" data-match="${i}">${escapeHTML(f.name)}</button>`).join(''):'';
    suggestions.onclick=e=>{
      const choice=e.target.closest('[data-match]');
      if(!choice)return;
      r.food=local[Number(choice.dataset.match)];
      r.options=[r.food];
      r.query=r.food.name;
      r.card.querySelector('[type=search]').value=r.query;
      variants(r);check();
    };
    r.card.querySelector('.note-brand').hidden=!!r.food&&r.food.fdc!==174618&&FOOD_LIBRARY.includes(r.food);
    r.card.querySelector('.note-manual').hidden=!!r.food&&r.food.fdc!==174618;
    const groups=new Set(r.options.filter(f=>f.group).map(f=>f.group));
    const common=groups.size===1?r.options.filter(f=>f.group).sort(prepOrder):[];
    const group=r.food?prepOptions(r.food):common;
    const label=t('Scegli la variante','Choose a match','Choisis la variante');
    holder.innerHTML=(r.options.length>0&&(!r.food||r.options.length>1)&&(!common.length||common.length!==r.options.length) ?
      `<select class="note-select" aria-label="${label}"><option value="">${label}</option>${r.options.map((f,i)=>`<option value="${i}" ${f===r.food?'selected':''}>${escapeHTML(f.name)} · ${fmt(f.kcal)} kcal/100 ${foodUnit(f)}${f.barcode?' · '+escapeHTML(f.barcode):''}</option>`).join('')}</select>` :
      `<strong>${escapeHTML(r.food?.name||'')}</strong>`)+prepButtons(group,r.food);
    holder.onclick=e=>{
      const b=e.target.closest('[data-prep]');
      if(b){r.food=group[Number(b.dataset.prep)];variants(r);check()}
    };
    holder.onchange=e=>{
      if(e.target.matches('.note-select')){r.food=r.options[e.target.value];variants(r);check()}
    };
    r.card.querySelector('.note-unit').hidden=!r.food||r.unit===foodUnit(r.food);
    const help=r.card.querySelector('.oil-options');
    if(r.food?.fdc===171413&&r.unit==='g'){
      if(!help)r.buildOilOptions();
    }else{
      if(r.spoons){
        r.spoons=null;
        r.value=r.card.querySelector('input[type=number]').value='';
      }
      help?.remove();
      r.refreshOil=null;
    } 
  }
  function build(r){
    r.web=productSearch();
    r.options=noteMatches(r.query);
    if(r.known){
      const base=!r.known.barcode&&FOOD_LIBRARY.find(f=>f.name===r.known.name);
      r.stored=base?{...base,...r.known}:r.known;
      r.options=[r.stored,...r.options.filter(f=>f.name!==r.known.name)];
      if(base?.fdc===171054)r.options.push(FOOD_LIBRARY.find(f=>f.fdc===171477));
    }
    r.food=r.stored||((r.nutritionLabel||r.source?.review&&r.source?.importKey)?null:defaultNoteFood(r));
    if(r.source?.pending&&!r.food){
      const picks=safeArr(r.source.choices).filter(nutritionComplete);
      if(picks.length)r.options=picks;
    }
    const card=r.card=document.createElement('section');
    card.className='note-row';
    const tryWeb=t('Cerca marca online','Search brands online','Chercher une marque');
    const inputId='note-amount-'+list.childElementCount;
    card.innerHTML=`<div class="note-source"><input type="checkbox" checked ${editing?'hidden':''} aria-label="${escapeHTML(r.original)}">
      <button type="button" class="note-review"><span><small class="note-meal"></small><b class="note-name"></b></span><b class="note-weight"></b>${ico('chevron','sm')}</button></div>
      <div class="note-result"></div>
      <small class="note-estimate"></small>
      <div class="note-edit"><small class="note-original" ${editing?'hidden':''}>${escapeHTML(r.original)}</small>
      <div class="note-fields portion-fields">
        <div class="field">
          <label for="${inputId}">${t('Quantità','Amount','Quantité')} (${r.unit})</label>
          ${quantityControls(`<input id="${inputId}" type="number" step="any" inputmode="decimal" min="0.1" max="20000" value="${r.value}" placeholder="—">`)}
        </div>
        <label class="field" ${editing?'hidden':''}>${t('Pasto','Meal','Repas')}<select>${mealOptions(r.meal)}</select></label>
      </div>
      <div class="note-choice"></div>
      <div class="note-similar" hidden></div>
      <button type="button" class="btn sm note-unit" hidden>${t('Cambia unità e reinserisci il peso','Change unit and re-enter amount','Changer l’unité et la quantité')}</button>
      <details ${r.options.length?'':'open'}><summary>${t('Cambia alimento','Change food','Changer d’aliment')}</summary>
        <input type="search" aria-label="${t('Nome alimento','Food name','Nom')}" maxlength="100" value="${escapeHTML(r.query)}">
        <details class="note-manual"><summary>${t('Inserisci valori a mano','Enter values manually','Saisir les valeurs')}</summary>
          <small>${t('Valori per','Values per','Valeurs pour')} 100 ${r.unit}</small>
          <div class="note-fields">${foodFields.map(([key],i)=>`<label class="field">${['kcal',t('Proteine','Protein','Protéines')+' (g)',t('Carboidrati','Carbs','Glucides')+' (g)',t('Grassi','Fat','Lipides')+' (g)'][i]}<input type="text" data-fact="${key}" inputmode="decimal" maxlength="8" placeholder="—"></label>`).join('')}</div>
          <small role="status"></small><button type="button" class="btn sm">${t('Usa questi valori','Use these values','Utiliser ces valeurs')}</button>
        </details>
        <div class="note-brand"><button type="button" class="btn sm note-online">${tryWeb}</button><small role="status">${t('Per prodotti confezionati. Solo il nome viene inviato a Open Food Facts.','For packaged products. Only the name is sent to Open Food Facts.','Produits emballés. Seul le nom est envoyé à Open Food Facts.')}</small></div>
      </details></div>`;
    const review=card.querySelector('.note-review');
    function showEditor(open){
      review.setAttribute('aria-expanded',String(open));
      card.querySelector('.note-edit').hidden=!open;
    }
    showEditor(!r.food||!r.value||!record(r)||!!r.source?.pending);
    review.onclick=()=>showEditor(review.getAttribute('aria-expanded')!=='true');
    r.check=card.querySelector('[type=checkbox]');
    r.check.onchange=()=>{r.manualCheck=true;check()};
    const num=card.querySelector('[type=number]');
    bindQuantity(num,()=>r.food&&foodUnit(r.food)===r.unit?r.food:{name:r.query,unit:r.unit});
    num.oninput=()=>{
      r.spoons=null;
      r.value=num.value;
      card.querySelectorAll('[data-spoon]').forEach(b=>b.setAttribute('aria-pressed','false'));
      check();
    };
    r.buildOilOptions=()=>{
      const help=document.createElement('div');
      help.className='oil-options';
      help.innerHTML=`<small>${t('Scegli una stima in cucchiai o inserisci i grammi.','Estimate in tablespoons or enter grams.','Estime en cuillères à soupe ou indique les grammes.')}</small>
        <div class="spoon-choices"></div>
        <details class="spoon-control">
          <summary></summary>
          <label class="field">${t('Peso di ½ cucchiaio di olio (g)','Weight of ½ tbsp of oil (g)','Poids de ½ c. à s. d’huile (g)')}
            <input class="spoon-weight" type="text" inputmode="decimal" autocomplete="off" maxlength="6">
          </label>
          <small>${t('Vale solo per l’olio d’oliva. I grammi già salvati non cambiano.','Olive oil only. Previously logged weights stay the same.','Huile d’olive uniquement. Les poids déjà enregistrés restent inchangés.')}</small>
          <div><button type="button" class="btn sm spoon-reset">${t('Standard','Default','Par défaut')}</button>
          <button type="button" class="btn sm spoon-save">${t('Ricorda','Remember','Mémoriser')}</button></div>
          <small role="status" class="spoon-message"></small>
        </details>`;
      const editor=help.querySelector('.spoon-control'),field=help.querySelector('.spoon-weight');
      const status=help.querySelector('.spoon-message');
      r.refreshOil=()=>{
        const half=oliveHalfSpoon();
        field.value=fmt(half,3);
        help.querySelector('summary').textContent=t('Il mio cucchiaio','My tablespoon','Ma cuillère')+' · ½ ≈ '+fmt(half,3)+' g';
        help.querySelector('.spoon-choices').innerHTML=['½','¾','1'].map((label,i)=>{
          const fraction=[.5,.75,1][i],grams=oliveGrams(fraction);
          return `<button class="btn sm" type="button" data-spoon="${grams}" data-fraction="${fraction}" aria-pressed="${fraction===r.spoons}">${label} ${t('cucchiaio','tbsp','c. à s.')}<small>≈ ${fmt(grams,3)} g</small></button>`;
        }).join('');
        if(r.spoons)num.value=r.value=oliveGrams(r.spoons);
      };
      r.refreshOil();
      function remember(reset){
        const text=field.value.trim().replace(',','.');
        const grams=Number(text);
        if(!reset&&(!/^\d+(?:\.\d{1,3})?$/.test(text)||grams<.1||grams>50)){
          status.textContent=t('Inserisci un peso da 0,1 a 50 g.','Enter 0.1 to 50 g.','Saisis un poids entre 0,1 et 50 g.');
          field.focus();
          return;
        }
        const previous=state.settings;
        state.settings={...previous};
        if(reset)delete state.settings.oliveHalfSpoon;
        else state.settings.oliveHalfSpoon=grams;
        if(!saveState()){state.settings=previous;return}
        rows.forEach(row=>row.refreshOil?.());
        status.textContent='';
        editor.open=false;
        check();
      }
      help.querySelector('.spoon-save').onclick=()=>remember(false);
      help.querySelector('.spoon-reset').onclick=()=>remember(true);
      field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();remember(false)}};
      help.onclick=e=>{
        const button=e.target.closest('[data-spoon]');
        if(!button)return;
        r.spoons=Number(button.dataset.fraction);
        num.value=r.value=Number(button.dataset.spoon);
        help.querySelectorAll('[data-spoon]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
        check();
      };
      card.querySelector('.note-fields').before(help);
    };
    const meal=card.querySelector('select');
    meal.onchange=()=>{r.meal=meal.value;check()};
    const search=card.querySelector('[type=search]'),status=card.querySelector('.note-online + [role=status]');
    const manual=card.querySelector('.note-manual');
    manual.querySelector('button').onclick=()=>{
      const item={name:search.value.trim(),unit:r.unit};
      for(const field of manual.querySelectorAll('[data-fact]')){
        const value=field.value.trim().replace(',','.');
        item[field.dataset.fact]=/^\d+(?:\.\d+)?$/.test(value)?Number(value):null;
      }
      if(!nutritionComplete(item)){
        manual.querySelector('[role=status]').textContent=t('Controlla il nome e i quattro valori per 100 '+r.unit+'.','Check the name and all four values.','Vérifie le nom et les quatre valeurs.');
        return;
      }
      r.web.cancel();status.textContent='';
      r.food=item;r.options=[item];r.query=item.name;
      variants(r);check();
    };
    search.oninput=()=>{
      r.web.cancel();status.textContent='';
      manual.querySelectorAll('[data-fact]').forEach(field=>field.value='');
      manual.querySelector('[role=status]').textContent='';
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
        r.options=foods;r.food=exactWebFood({name:search.value,unit:r.unit},foods);
        variants(r);check();
      });
    };
    variants(r);
    list.append(card);
  }
  // Keep typed weights and the expandable controls in sync, without parsing a half-typed line.
  if(editing){
    form.classList.add('editing-meal');
    input.rows=Math.min(7,Math.max(3,existing.length+1));
    input.value=existing.map(f=>mealNoteLine(f.grams,foodUnit(f),f.name)).join('\n');
    function syncText(){
      if(!input.isConnected||parsed!==input.value||!rows.length)return;
      const next=rows.map(r=>(r.food||r.query)&&r.value?mealNoteLine(r.value,r.unit,r.food?.name||r.query):r.original).join('\n');
      if(next!==parsed){input.value=parsed=next;dirty=true}
    }
    list.addEventListener('input',syncText);
    list.addEventListener('change',syncText);
    list.addEventListener('click',e=>{
      if(e.target.closest('[data-spoon],[data-prep],[data-match],.note-unit,.spoon-reset,.spoon-save,.note-manual button'))syncText();
    });
  }
  function parse(){
    clearTimeout(timer);
    rows.forEach(r=>r.web.cancel());list.replaceChildren();rows=[];
    parsed=input.value;
    const data=editing?readMealChanges(parsed,defaultMeal,existing):parseFoodNote(parsed,$('noteMeal').value);
    const error=data.invalidLine?t('Per modificare questo pasto usa solo le righe degli alimenti.','Edit only food lines for this meal.','Modifie uniquement les lignes des aliments.'):
      data.dates.length>1||data.weekdays?.length>1?t('Importa un solo giorno per volta.','Import one day at a time.','Importe une journée à la fois.'):
      data.rows.length>Math.max(40,existing.length)?t('Dividi la nota in gruppi di 40 alimenti.','Split into groups of 40 foods.','Divise la note en groupes de 40 aliments.'):
      parsed.trim()&&!data.rows.length?t('Scrivi un alimento per riga.','Use one food per line.','Écris un aliment par ligne.'):'';
    if(data.dates[0]&&data.dates[0]!==dateInText)day.value=data.dates[0];
    if(!editing&&!error&&!data.dates.length&&data.weekdays?.length===1&&data.weekdays[0]!==dateInText){
      const offset=['domenica','lunedi','martedi','mercoledi','giovedi','venerdi','sabato'].indexOf(data.weekdays[0]);
      const reference=new Date(TODAY()+'T12:00:00').getDay();
      if(offset!==-1&&new Date(date+'T12:00:00').getDay()!==offset)day.value=moveDate(TODAY(),-((reference-offset+7)%7));
    }
    dateInText=data.dates[0]||data.weekdays?.[0];
    if(!error){rows=data.rows;rows.forEach(build)}
    activityRows=!error&&!editing?previewMovement(parsed,day.value,$('noteMovement')):[];
    if(!activityRows.length)$('noteMovement').hidden=true;
    $('noteStatus').textContent=error;
    check();
  }
  input.oninput=()=>{dirty=true;submit.disabled=true;clearTimeout(timer);timer=setTimeout(parse,280)};
  $('noteMovement').onchange=check;
  $('noteMeal').onchange=parse;
  day.onchange=()=>{
    if(!editing&&rows.length&&parsed===input.value)activityRows=previewMovement(parsed,day.value,$('noteMovement'));
    check();
  };
  form.noValidate=true;
  form.onsubmit=e=>{
    e.preventDefault();
    const {ready:selected,pending}=check();
    if(submit.disabled)return;
    if((!selected.length&&!activityRows.some(x=>x.check.checked))||(editing&&pending.length)){$('reviewMissing').onclick();return}
    saving=true;submit.disabled=true;
    const previous=state.foods,custom=state.customFoods,waiting=state.queuedFoods;
    let combined=[...previous,...waiting];
    if(editing){
      const replacements=new Map(),added=[];
      rows.forEach((r,i)=>{
        if(r.source)replacements.set(r.source,{...selected[i],id:r.source.id});
        else added.push({...selected[i],id:sid()});
      });
      const removed=existing.filter(f=>!replacements.has(f));
      if(removed.length&&!confirm(t('Rimuovere o sostituire queste voci del pasto?','Remove or replace these entries?','Supprimer ou remplacer ces aliments ?')+'\n'+removed.map(f=>mealNoteLine(f.grams,foodUnit(f),f.name)).join('\n'))){
        saving=false;check();return;
      }
      combined=combined.filter(f=>!removed.includes(f)).map(f=>replacements.get(f)||f).concat(added);
    }else combined=combined.concat(selected.map(f=>({...f,id:sid()})));
    state.foods=combined.filter(f=>!f.pending);
    state.queuedFoods=combined.filter(f=>f.pending);
    state.customFoods=custom.slice();
    for(const f of selected){
      if(f.barcode&&!state.customFoods.some(c=>c.barcode===f.barcode)){
        const {name,kcal,protein,carbs,fat}=f;
        state.customFoods.push({name,kcal,protein,carbs,fat,...foodMeta(f)});
      }
    }
    const movement=activityRows.filter(x=>x.check.checked);
    const restore=mergeMovement(movement);
    if(!saveState()){restore();state.foods=previous;state.queuedFoods=waiting;state.customFoods=custom;saving=false;check();return}
    activityRows=[];$('noteMovement').hidden=true;
    view.nutritionDate=day.value;
    if(pending.length){
      // Keep the unresolved editors and their input without resubmitting saved foods.
      savedCount+=selected.length;
      for(const r of rows)if(!pending.includes(r)){r.web.cancel();r.card.remove()}
      rows=pending;
      $('noteEntry').hidden=true;
      $('noteSaved').hidden=false;
      $('noteSaved').textContent=t('Già nel diario','Already logged','Déjà enregistrés')+' · '+savedCount+' · '+shortDate(day.value);
      form.closest('.modal').querySelector('.modal-footer [data-action="close-modal"]').textContent=t('Chiudi','Close','Fermer');
      const review=rows[0].card.querySelector('.note-review');
      if(review.getAttribute('aria-expanded')==='false')review.click();
      saving=false;
      render();check();
      form.closest('.modal-body').scrollTop=0;
      return;
    }
    closeModal();render();
    const awaiting=selected.filter(f=>f.pending).length;
    if(movement.length)showToast(t('Voci salvate','Saved entries','Entrées enregistrées')+' · '+(selected.length+movement.length));
    else if(awaiting)showToast(t('Salvate','Saved','Enregistrées')+' · '+selected.length+' · '+t('Da completare','To review','À compléter')+' · '+awaiting);
    else showToast((editing?t('Pasto aggiornato','Meal updated','Repas modifié'):t('Alimenti salvati','Foods saved','Aliments enregistrés'))+' · '+selected.length);
  };
  if(prefill)input.value=prefill;
  if(editing||prefill)parse();else check();
  if(focusId||prefill)requestAnimationFrame(()=>{
    const row=focusId?rows.find(r=>r.source?.id===focusId):rows[0];
    if(!row?.card.isConnected)return;
    row.card.scrollIntoView({block:'nearest'});
    if(prefill&&!row.value)row.card.querySelector('input[type=number]').focus();
  });
}
