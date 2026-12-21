
// Quantities use the diary's original "grams" field plus a unit for labels per 100 ml.
const foodText=(it,en,fr)=>[it,en,fr][Number(state.settings.lang)]||it;
const foodUnit=f=>f?.unit==='ml'?'ml':'g';
const foodFields = [['kcal','Kcal'],['protein','Protein'],['carbs','Carbs'],['fat','Fat']];
const barcodeIcon=()=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M3 7V4h4m10 0h4v3M3 17v3h4m10 0h4v-3M5 8v8m3-8v8m4-8v8m2-8v8m4-8v8" stroke-linecap="square"/></svg>`;
function foodMeta(f) {
  const unit=foodUnit(f), barcode=String(f.barcode||'');
  if(!packReader.valid(barcode))return {unit};
  const portion=x=>Number(x)>0&&Number(x)<=20000?Number(x):undefined;
  return {unit,barcode,source:f.source==='off'?'off':'label',pack:portion(f.pack),serving:portion(f.serving)};
}
function foodKey(s) {
  return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
}
function foodMatches(q) {
  const terms=searchTerms(q);
  if(foodKey(q)&&!terms.length)return [];
  const items=allFoodCatalog(),seen=new Set(),matches=[];
  items.forEach((f,i)=>{
    const key=foodKey(f.name), words=(key+' '+foodKey(f.alias||'')).split(' ');
    const identity=key+'|'+foodUnit(f)+'|'+foodFields.map(([k])=>f[k]).join('|');
    if(f.usav&&(!terms.length||terms[0].length<2))return;
    if(f.fdc===174618&&(!terms.some(w=>['salsiccia','sausage','saucisse'].includes(w))||!terms.some(w=>['manzo','beef','boeuf'].includes(w))))return;
    if(seen.has(identity) || !terms.every(t=>words.some(w=>w.startsWith(t))))return;
    seen.add(identity);
    const rank=key===foodKey(q)?0:key.startsWith(terms[0])?1:2;
    matches.push({f,i,rank:rank+(terms.length && !FOOD_LIBRARY.includes(f) ? 0.25 : 0)});
  });
  const sorted=matches.sort((a,b)=>a.rank-b.rank);
  const primary=sorted.filter(x=>!x.f.usav);
  if(terms.includes('manzo')&&!terms.includes('salsiccia')){
    return primary.concat(sorted.filter(x=>x.f.usav).slice(0,16));
  }
  if(primary.length)return primary;
  const generic=sorted.filter(x=>x.f.usav);
  const exact=generic.filter(x=>foodKey(x.f.name)===foodKey(q));
  return exact.length?exact:generic.slice(0,24);
}
function catalogList(results) {
  if(!results.length){
    const suggested=localFoodSuggestions($('foodSearch').value);
    if(suggested.length){
      const catalog=allFoodCatalog();
      return `<p class="subtle-note">${foodText('Alimenti simili · Scegli solo se corrispondono.','Similar foods · Select only a match.','Aliments proches · Vérifie avant de choisir.')}</p>`+catalogList(suggested.map(f=>({f,i:catalog.indexOf(f)})));
    }
    return `<p class="subtle-note">${foodText('Nessun risultato. Prova un nome più breve o usa Manuale.','No results. Try a shorter name or use Manual.','Aucun résultat. Essaie un nom plus court ou la saisie manuelle.')}</p>`;
  }
  return results.map(({f,i})=>`<button type="button" class="catalog-option" data-food-index="${i}">
    <span><b>${escapeHTML(f.name)}</b><small>${fmt(f.kcal)} kcal / 100 ${foodUnit(f)}${f.usav?' · USAV':FOOD_LIBRARY.includes(f)?'':foodText(' · Salvato',' · Saved',' · Enregistré')}</small></span>${ico('chevron','sm')}</button>`).join('');
}
function openFoodModal(existingId=null,preset='',preferPhoto=false,mode='catalog',recent=null){
  const existing=state.foods.find(f=>f.id===existingId);
  const chosen=existing||recent||FOOD_LIBRARY.find(f=>f.name===preset)||allFoodCatalog().find(f=>f.name===preset);
  view.modal={type:'food',id:existing?.id||null};
  view.photo=existing?.photo||null;
  const t=foodText;
  const labels=['kcal',t('Proteine','Protein','Protéines'),t('Carboidrati','Carbs','Glucides'),t('Grassi','Fat','Lipides')];
  const body=`<form id="foodForm" class="stack">
    <div class="food-tabs">
      <button type="button" data-food-tab="catalog">${ico('search','sm')}${t('Alimenti','Foods','Aliments')}</button>
      <button type="button" data-food-tab="barcode">${barcodeIcon()}${t('Codice a barre','Barcode','Code-barres')}</button>
      <button type="button" data-food-tab="manual">${t('Manuale','Manual','Manuel')}</button>
    </div>
    <div id="foodLookup">
      <label class="field search-box">${ico('search')}<input id="foodSearch" type="search" autocomplete="off" placeholder="${t('Cerca riso cotto, pollo, avocado…','Search foods…','Cherche un aliment…')}" aria-label="${t('Cerca un alimento','Find food','Chercher un aliment')}"></label>
      <button type="button" class="btn note-entry" id="catalogNote">${ico('list','sm')}${t('Importa da nota','Import from note','Importer une note')}</button>
      <button type="button" class="btn note-entry" id="queueName" hidden>${ico('plus','sm')}${t('Inserisci quantità e salva','Enter amount and save','Saisir la quantité et enregistrer')}</button>
      <div id="nameLookup" hidden>
        <button type="button" class="btn" id="webSearch">${ico('search','sm')}${t('Cerca marca online','Search brands online','Chercher une marque')}</button>
        <small>Open Food Facts · ODbL</small>
      </div>
      <p class="subtle-note" id="webStatus" role="status"></p>
      <div id="catalogResults"></div>
    </div>
    <div id="foodScan" hidden>
      <div class="code-camera" hidden><video muted playsinline id="codeVideo"></video><button type="button" id="codeStop" aria-label="${t('Ferma','Stop','Arrêter')}">${ico('close')}</button></div>
      <div class="code-actions">
        <button type="button" class="btn" id="codeStart">${ico('camera')}${t('Scansiona','Scan','Scanner')}</button>
        <label class="btn">${t('Scegli foto','Choose photo','Choisir une photo')}<input type="file" id="codePhoto" accept="image/*" hidden></label>
      </div>
      <div class="code-digits"><input inputmode="numeric" id="codeDigits" autocomplete="off" maxlength="24" aria-label="EAN / UPC" placeholder="EAN / UPC"><button type="button" class="btn primary" id="codeLookup">${t('Cerca','Find','Chercher')}</button></div>
      <p class="subtle-note" id="codeStatus" role="status"></p>
      <button type="button" class="btn" id="codeManual">${ico('edit','sm')}${t('Inserisci manualmente','Enter manually','Saisir manuellement')}</button>
      <p class="subtle-note">${t('Inquadra le barre o scrivi le cifre sotto. La foto resta sul dispositivo. Per i nuovi prodotti inviamo solo il codice a','Scan the bars or enter the digits. Photos stay on your device. For new products only the code is sent to','Scanne les barres ou saisis les chiffres. La photo reste sur l’appareil. Seul le code des nouveaux produits est transmis à')} <a href="https://world.openfoodfacts.org/data" target="_blank" rel="noopener noreferrer">Open Food Facts · ODbL</a>.</p>
    </div>
    <div id="foodPortion" hidden>
      <div class="food-selected"><span id="foodTitle" class="row-title"></span><button type="button" class="food-change">${t('Cambia','Change','Changer')}</button></div>
      <div id="foodPrep" hidden></div>
      <div class="food-entry portion-fields">
        <div class="field">
          <label for="foodGrams">${t('Quantità','Quantity','Quantité')} (<span data-food-unit>g</span>)</label>
          ${quantityControls('<input required type="number" inputmode="decimal" min="0.1" max="20000" step="any" name="grams" id="foodGrams" placeholder="—">')}
        </div>
        <label class="field">${t('Pasto','Meal','Repas')}<select id="foodMeal" name="meal">${MEALS.map(m=>`<option value="${m}" ${m===(chosen?.meal||'Pranzo')?'selected':''}>${m}</option>`).join('')}</select></label>
      </div>
      <div id="foodSizes"></div>
      <div class="portion-card" aria-live="polite">
        <div><span id="portionCaption"></span><b><span id="foodPreviewKcal">—</span> kcal</b></div>
        <div id="foodPreviewMacro">${labels.slice(1).map((label,i)=>`<span>${label}<strong id="macro${i}">—</strong></span>`).join('')}</div>
      </div>
      <div id="foodOrigin" class="subtle-note"></div>
      <details id="foodFacts">
        <summary>${t('Valori per','Values per','Valeurs pour')} 100 <span data-food-unit>g</span> ${ico('edit','sm')}</summary>
        <div class="food-entry food-label">
          <label class="field">${t('Nome alimento','Food name','Nom de l’aliment')}<input required maxlength="85" id="foodName" name="name"></label>
          <label class="field">${t('Etichetta','Label','Étiquette')}<select id="foodUnit" name="unit"><option value="g">100 g</option><option value="ml">100 ml</option></select></label>
        </div>
        <div class="food-entry">
          ${foodFields.map(([key,id],i)=>`<label class="field">${labels[i]}${i?' (g)':''}<input required type="number" inputmode="decimal" min="0" max="${i?100:1000}" step="any" id="food${id}" name="${key}"></label>`).join('')}
        </div>
      </details>
      <label class="field">${t('Data','Date','Date')}<input type="date" name="date" required value="${escapeHTML(existing?.date||view.nutritionDate)}"></label>
      <label class="save-food"><input type="checkbox" name="saveCustom">${t('Salva tra i miei alimenti rapidi','Save as a quick food','Enregistrer dans mes aliments rapides')}</label>
      <details id="foodMore"><summary>${t('Note e foto','Notes and photo','Notes et photo')}</summary>
        <label class="field">${t('Note alimento','Notes','Notes')}<textarea name="foodNote" rows="2" maxlength="600">${escapeHTML(existing?.note||'')}</textarea></label>
        <div class="photo-upload"><div class="photo-upload-preview" id="photoPreview">${view.photo?`<img alt="" src="${escapeHTML(view.photo)}">`:ico('camera','lg')}</div><div class="photo-upload-text"><strong id="photoLabel">${t('Allega foto','Attach photo','Joindre une photo')}</strong></div><input id="foodPhoto" type="file" accept="image/*" capture="environment" aria-label="${t('Seleziona foto','Select photo','Choisir une photo')}"></div>
      </details>
    </div>
  </form>`;
  openModal(existing?t('Modifica alimento','Edit food','Modifier l’aliment'):t('Aggiungi alimento','Add food','Ajouter un aliment'),'',body,existing?t('Salva modifiche','Save changes','Enregistrer'):'Aggiungi al diario','foodForm','wide');
  const form=$('foodForm'), search=$('foodSearch'), facts=$('foodFacts'), portion=$('foodPortion');
  const submit=document.querySelector('[form="foodForm"]');
  const scan=packReader.connect(form,(product,cached)=>choose(product,cached?'cached':'off'));
  bindQuantity($('foodGrams'),()=>({
    name:$('foodName').value,unit:$('foodUnit').value,
    ...Object.fromEntries(foodFields.map(([key,id])=>[key,$('food'+id).value]))
  }));
  const web=productSearch();
  let online=[];
  view.modal.close=()=>{scan.close();web.cancel()};
  function resetSearch(){
    web.cancel();
    online=[];
    $('webStatus').textContent='';
    $('nameLookup').hidden=foodKey(search.value).length<2;
    $('queueName').hidden=true;
    $('catalogNote').hidden=!!search.value;
  }
  const tabs=[...form.querySelectorAll('[data-food-tab]')];
  function showTab(tab) {
    scan.stop();
    web.cancel();
    mode=tab;
    tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.foodTab===tab)));
    $('foodLookup').hidden=tab!=='catalog';
    $('foodScan').hidden=tab!=='barcode';
    $('catalogResults').hidden=false;
    portion.hidden=true;
    submit.disabled=true;
    form.closest('.modal-body').scrollTop=0;
  }
  function choose(f,origin,auto=false) {
    scan.stop();
    web.cancel();
    const isScan=origin==='off'||origin==='cached';
    const manual=origin==='manual';
    form.foodMeta=foodMeta(f);
    $('foodScan').hidden=true;
    $('foodLookup').hidden=!auto;
    $('catalogResults').hidden=true;
    portion.hidden=false;
    $('foodName').value=f.name||'';
    $('foodUnit').value=foodUnit(f);
    $('foodGrams').value=isScan ? (f.serving||'') : (f.grams||100);
    const variants=prepOptions(f), prep=$('foodPrep');
    prep.hidden=variants.length<2;
    prep.innerHTML=prep.hidden?'':`<span>${t('Quando l’hai pesato?','When did you weigh it?','Quand as-tu pesé cet aliment ?')}</span>${prepButtons(variants,f)}`;
    prep.onclick=e=>{
      const b=e.target.closest('[data-prep]');
      if(!b||b.getAttribute('aria-pressed')==='true')return;
      const grams=$('foodGrams').value;
      choose(variants[Number(b.dataset.prep)],'catalog');
      $('foodGrams').value=grams;
      updateFoodPreview();
    };
    for(const [key,id] of foodFields)$('food'+id).value=f[key]??'';
    const missing=!f.name||foodFields.some(([,id])=>!$('food'+id).value||!$('food'+id).validity.valid);
    facts.open=manual||missing;
    form.elements.saveCustom.checked=manual||isScan;
    $('foodSizes').innerHTML=isScan ? [[f.serving,t('Porzione','Serving','Portion')],[f.pack,t('Confezione','Package','Emballage')],[100,'']].filter(([v],i,all)=>v>0&&v<=20000&&all.findIndex(([n])=>n===v)===i).map(([v,label])=>`<button type="button" data-size="${Number(v)}">${label} ${fmt(v,2)} ${foodUnit(f)}</button>`).join(''):'';
    const info=$('foodOrigin');
    const anchor=(manual || missing)?form.querySelector('.food-selected'):form.querySelector('.portion-card');
    anchor.after(info,facts);
    info.textContent=manual ? t('Usa i valori per 100 g o 100 ml indicati sulla confezione.','Use the values for 100 g or 100 ml on the label.','Utilise les valeurs pour 100 g ou 100 ml de l’étiquette.') :
      isScan&&missing?t('Dati incompleti. Verifica e completa i campi con l’etichetta.','Incomplete data. Fill missing fields from the label.','Données incomplètes. Complète les champs avec l’étiquette.') :
      isScan?t('Controlla porzione e valori con l’etichetta.','Check the portion and values against the label.','Vérifie la portion et les valeurs sur l’étiquette.') :
      f.fdc===174618?beefEstimateLabel():
      f.usav||origin==='catalog'&&FOOD_LIBRARY.includes(f)?t('Valori medi. Registra a parte olio e condimenti.','Average values. Log oil and dressings separately.','Valeurs moyennes. Note l’huile et les sauces séparément.') : t('Valori salvati sul dispositivo.','Saved on this device.','Valeurs enregistrées sur l’appareil.');
    if(f.source==='off') info.insertAdjacentHTML('beforeend',` <a href="https://world.openfoodfacts.org/product/${encodeURIComponent(f.barcode)}" target="_blank" rel="noopener noreferrer">Open Food Facts · ODbL</a>`);
    if(f.fdc)info.insertAdjacentHTML('beforeend',` <a href="https://fdc.nal.usda.gov/food-details/${Number(f.fdc)}/nutrients" target="_blank" rel="noopener noreferrer">USDA</a>`);
    if(f.usav)info.insertAdjacentHTML('beforeend',' '+catalogSource());
    if(origin==='cached')info.prepend(t('Salvato · ','Saved · ','Enregistré · '));
    if(manual && form.foodMeta.barcode)info.prepend(t('Codice ','Code ','Code ')+form.foodMeta.barcode+' · ');
    updateFoodPreview();
    if(!auto) {
      form.closest('.modal-body').scrollTop=0;
      if(document.activeElement===search)search.blur();
    }
  }
  function tabChange(tab) {
    const code=mode==='barcode'&&!$('foodScan').hidden?packReader.clean($('codeDigits').value):'';
    showTab(tab);
    if(tab==='catalog') {
      search.value='';
      resetSearch();
      $('catalogResults').innerHTML=catalogList(foodMatches(''));
    } else if(tab==='manual')choose({barcode:packReader.valid(code)?code:''},'manual');
    else $('codeStatus').textContent='';
  }
  tabs.forEach(b=>b.onclick=()=>tabChange(b.dataset.foodTab));
  $('codeManual').onclick=()=>tabChange('manual');
  $('catalogNote').onclick=()=>{closeModal();openNoteImport()};
  $('queueName').onclick=()=>{const name=search.value.trim();closeModal();openNoteImport('Pranzo',false,name)};
  $('webSearch').onclick=()=>{
    search.blur();
    web.run(search.value,$('webStatus'),foods=>{
      if(!foods.length)return;
      portion.hidden=true;
      submit.disabled=true;
      $('catalogResults').hidden=false;
      online=foods;
      $('catalogResults').innerHTML=foods.map((f,i)=>`<button type="button" class="catalog-option" data-product="${i}"><span><b>${escapeHTML(f.name)}</b><small>${fmt(f.kcal)} kcal / 100 ${foodUnit(f)}${f.pack?' · '+fmt(f.pack)+' '+foodUnit(f):''}</small></span>${ico('chevron','sm')}</button>`).join('');
    });
  };
  form.querySelector('.food-change').onclick=()=>tabChange(mode==='manual'?'catalog':mode);
  search.oninput=()=>{
    resetSearch();
    const result=foodMatches(search.value);
    $('queueName').hidden=foodKey(search.value).length<2||result.length>0;
    if(result.length===1 && foodKey(search.value).length>=3 && (!result[0].f.usav||foodKey(result[0].f.name)===foodKey(search.value))) {
      const food=result[0].f;
      choose(food,'catalog',true);
      if(FOOD_LIBRARY.includes(food)&&!food.barcode)$('nameLookup').hidden=true;
      return;
    }
    portion.hidden=true;
    submit.disabled=true;
    $('catalogResults').hidden=false;
    $('catalogResults').innerHTML=catalogList(result);
  };
  search.onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();search.blur()}
  };
  $('catalogResults').onclick=e=>{
    const product=e.target.closest('[data-product]');
    if(product){choose(online[Number(product.dataset.product)],'off');return}
    const button=e.target.closest('[data-food-index]');
    if(button)choose(allFoodCatalog()[button.dataset.foodIndex],'catalog');
  };
  $('foodSizes').onclick=e=>{
    if(e.target.dataset.size){$('foodGrams').value=e.target.dataset.size;updateFoodPreview()}
  };
  form.oninput=e=>{
    if(e.target.id==='foodUnit'){
      $('foodSizes').replaceChildren();
      delete form.foodMeta.serving;
      delete form.foodMeta.pack;
    }
    if(!portion.hidden)updateFoodPreview();
  };
  form.addEventListener('invalid',e=>{if(facts.contains(e.target))facts.open=true},true);
  tabChange(mode);
  if(chosen)choose(chosen,existing?'edit':recent?'recent':'catalog');
  if(preferPhoto){if(!chosen)tabChange('manual');$('foodMore').open=true}
}
function updateFoodPreview() {
  const form=$('foodForm');
  if(!form || $('foodPortion').hidden)return;
  const unit=$('foodUnit').value,amount=$('foodGrams').valueAsNumber;
  const valid=$('foodGrams').validity.valid && amount>0;
  form.querySelectorAll('[data-food-unit]').forEach(x=>x.textContent=unit);
  $('foodTitle').textContent=$('foodName').value||foodText('Nuovo alimento','New food','Nouvel aliment');
  $('portionCaption').textContent=valid ? `${foodText('Porzione','Portion','Portion')} · ${fmt(amount,2)} ${unit}`:foodText('Inserisci la quantità','Enter the amount','Indique la quantité');
  const complete=foodFields.every(([,id])=>$('food'+id).validity.valid);
  foodFields.forEach(([,id],i)=>{
    const field=$('food'+id);
    const out=i?$('macro'+(i-1)):$('foodPreviewKcal');
    out.textContent=valid&&field.validity.valid ? fmt(amount*field.valueAsNumber/100,i?1:0)+(i?' g':'') : '—';
  });
  document.querySelector('[form="foodForm"]').disabled=!(valid&&complete&&$('foodName').value.trim());
}


// Shared controls for a new portion, a pasted note, a repeated meal or a diary entry.
function quantityControls(content, entry=null) {
  function button(sign){
    const label=sign>0 ? foodText('Aggiungi quantità','Increase quantity','Ajouter une quantité') : foodText('Togli quantità','Decrease quantity','Retirer une quantité');
    const action=entry?`data-action="adjust-food" data-id="${escapeHTML(entry.id)}"`:'';
    return `<button type="button" class="quantity-step" data-sign="${sign}" ${action} aria-haspopup="dialog" aria-label="${label}${entry?' · '+escapeHTML(entry.name):''}">${sign>0?'+':'−'}</button>`;
  }
  return `<div class="quantity-control">${button(-1)}${content}${button(1)}</div>`;
}
function bindQuantity(input, readFood) {
  const box=input.closest('.quantity-control');
  box.addEventListener('click',event=>{
    const button=event.target.closest('.quantity-step');
    if(!button||input.disabled)return;
    const value=input.valueAsNumber,sign=Number(button.dataset.sign);
    if(!input.validity.valid || !(value>0)){
      input.focus();
      showToast(foodText('Inserisci prima la quantità.','Enter the quantity first.','Indique d’abord la quantité.'));
      return;
    }
    openQuantityChange(readFood(),value,sign,false,next=>{
      input.value=String(next);
      input.dispatchEvent(new Event('input',{bubbles:true}));
    });
  });
}
function adjustSavedFood(button) {
  const entry=state.foods.find(f=>f.id===button.dataset.id);
  if(!entry)return;
  openQuantityChange(entry,Number(entry.grams),Number(button.dataset.sign),true,next=>{
    const index=state.foods.indexOf(entry);
    if(index<0)return false;
    state.foods[index]={...entry,grams:next};
    if(!saveState()){
      state.foods[index]=entry;
      return false;
    }
    render();
    showToast(foodText('Quantità aggiornata','Quantity updated','Quantité mise à jour')+' · '+fmt(next,3)+' '+foodUnit(entry));
  });
}
function openQuantityChange(food,base,sign,saved,apply) {
  if($('quantityDialog'))return;
  const t=foodText, unit=foodUnit(food);
  const title=sign>0?t('Quanto aggiungi?','How much are you adding?','Combien ajoutes-tu ?'):t('Quanto togli?','How much are you removing?','Combien retires-tu ?');
  const op=sign>0?'+':'−';
  const stage=FOOD_LIBRARY.find(f=>f.name===food.name)?.stage;
  const canConvert=sign<0 && unit==='g' && (['raw','dry'].includes(stage)||/\b(crud[oaie]|secc[oa]|secch[ie])\b/i.test(food.name||''));
  const dialog=document.createElement('dialog');
  dialog.id='quantityDialog';
  dialog.setAttribute('aria-labelledby','quantityHeading');
  const choices=(unit==='ml'?[25,50,100,150]:[10,20,30,50]).filter(n=>base+sign*n>=.1 && base+sign*n<=20000);
  dialog.innerHTML=`<form id="quantityForm">
    <div class="quantity-context"><span class="row-title">${escapeHTML(food.name||t('Porzione','Portion','Portion'))}</span><b>${fmt(base,3)} ${unit}</b></div>
    <h2 id="quantityHeading">${title}</h2>
    ${canConvert?`<div class="leftover-mode">
      <div class="prep-options">
        <button type="button" data-leftover="raw" aria-pressed="true">${t('Peso crudo','Raw weight','Poids cru')}</button>
        <button type="button" data-leftover="cooked" aria-pressed="false">${t('Avanzi cotti','Cooked leftovers','Restes cuits')}</button>
      </div>
      <label id="batchField" class="field" hidden>
        <span>${t('Peso totale dopo la cottura (g)','Total cooked weight (g)','Poids total après cuisson (g)')}</span>
        <input id="cookedBatch" disabled type="number" step="any" min="0.1" max="100000" inputmode="decimal" placeholder="${t('Prima di mangiare','Before eating','Avant de manger')}">
        <small>${t('Solo la parte ottenuta da','Only the portion made from','Seulement la portion obtenue avec')} ${fmt(base,3)} ${t('g crudi, senza il piatto.','g raw, excluding the plate.','g crus, sans l’assiette.')}</small>
      </label>
    </div>`:''}
    <label class="quantity-edit"><span>${op}</span><input id="quantityDelta" type="text" inputmode="decimal" autocomplete="off" maxlength="12" autofocus aria-labelledby="quantityHeading" aria-describedby="quantityMessage" placeholder="0"><span>${unit}</span></label>
    ${choices.length?`<div class="quantity-choices">${choices.map(n=>`<button type="button" data-amount="${n}">${n} ${unit}</button>`).join('')}</div>`:''}
    <div class="quantity-result" aria-live="polite">
      <div id="quantityMessage"></div>
      <div id="quantityNutrition"></div>
    </div>
    <div class="quantity-actions">
      <button type="button" class="btn" id="quantityCancel">${t('Annulla','Cancel','Annuler')}</button>
      <button type="submit" class="btn primary" id="quantityApply" disabled>${saved?t('Salva modifiche','Save changes','Enregistrer'):t('Applica','Apply','Appliquer')}</button>
    </div>
  </form>`;
  document.body.append(dialog);
  const delta=$('quantityDelta'),confirm=$('quantityApply'),message=$('quantityMessage'),nutrition=$('quantityNutrition');
  const hasMacros=foodFields.every(([key])=>food[key]!=='' && food[key]!=null && Number.isFinite(+food[key]) && +food[key]>=0);
  function preview(){
    const raw=delta.value.trim().replace(',','.');
    const n=/^(?:\d+(?:\.\d{0,3})?|\.\d{1,3})$/.test(raw)?Number(raw):NaN;
    const cooked=canConvert&&!$('batchField').hidden;
    const total=cooked?$('cookedBatch').valueAsNumber:0;
    const next=cooked?Math.round(base*(1-n/total)*1000)/1000:Math.round((base+sign*n)*1e6)/1e6;
    let error='';
    if(cooked && (!(total>0)||!$('cookedBatch').validity.valid))error=t('Serve il peso totale cotto per convertire gli avanzi.','Enter the total cooked weight to convert leftovers.','Indique le poids cuit total pour convertir les restes.');
    else if(!raw)error=cooked?t('Inserisci i grammi di avanzo cotto.','Enter cooked leftovers in grams.','Indique les grammes restants après cuisson.'):t('Inserisci una quantità o scegli qui sopra.','Enter an amount or choose one above.','Saisis une quantité ou choisis une valeur.');
    else if(!(n>0))error=t('Usa un numero positivo con massimo 3 decimali.','Use a positive number with up to 3 decimals.','Utilise un nombre positif avec 3 décimales au maximum.');
    else if(cooked&&n>=total)error=t('Gli avanzi devono pesare meno del totale cotto.','Leftovers must weigh less than the entire cooked portion.','Les restes doivent peser moins que le total cuit.');
    else if(next<.1)error=t('La porzione deve rimanere di almeno 0,1 ','Leave at least 0.1 ','Laisse au moins 0,1 ')+unit+'.';
    else if(next>20000)error=t('Quantità massima','Maximum quantity','Quantité maximale')+' · 20.000 '+unit;
    confirm.disabled=!!error;
    delta.setAttribute('aria-invalid',String(!!raw&&!!error));
    message.textContent=error;
    nutrition.textContent='';
    if(error)return null;
    message.innerHTML=cooked ?
      `${fmt(n,3)} ${t('g cotti','g cooked','g cuits')} ≈ ${fmt(base-next,3)} ${t('g crudi','g raw','g crus')}<br><strong>${t('Nel diario','In diary','Dans le journal')} · ${fmt(next,3)} ${t('g crudi','g raw','g crus')}</strong>` :
      `${fmt(base,3)} ${unit} ${op} ${fmt(n,3)} ${unit} = <strong>${fmt(next,3)} ${unit}</strong>`;
    if(hasMacros){
      const portion=(key,precision=1)=>fmt(next*food[key]/100,precision);
      nutrition.textContent=`${portion('kcal',0)} kcal · P ${portion('protein')} g · C ${portion('carbs')} g · ${t('G','F','L')} ${portion('fat')} g`;
    }
    return next;
  }
  delta.oninput=preview;
  if(canConvert){
    $('cookedBatch').oninput=preview;
    dialog.querySelectorAll('[data-leftover]').forEach(button=>button.onclick=()=>{
      const cooked=button.dataset.leftover==='cooked';
      dialog.querySelectorAll('[data-leftover]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      $('batchField').hidden=!cooked;
      $('cookedBatch').disabled=!cooked;
      $('quantityHeading').textContent=cooked?t('Quanti grammi cotti avanzano?','How many cooked grams are left?','Combien de grammes cuits restent ?'):title;
      delta.placeholder=cooked?t('Avanzi cotti','Cooked leftovers','Restes cuits'):'0';
      preview();
      (cooked&&!$('cookedBatch').value?$('cookedBatch'):delta).focus();
    });
  }
  dialog.onclick=e=>{
    if(e.target.dataset.amount){
      delta.value=e.target.dataset.amount;
      preview();
    }
    if(e.target===$('quantityCancel'))dialog.close();
    if(e.target===dialog){
      const box=dialog.getBoundingClientRect();
      if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dialog.close();
    }
  };
  dialog.onkeydown=e=>{if(e.key==='Escape')e.stopPropagation()};
  $('quantityForm').onsubmit=e=>{
    e.preventDefault();
    const next=preview();
    if(next===null||!dialog.open)return;
    if(apply(next)===false){
      message.textContent=t('Salvataggio non riuscito. Riprova.','Could not save. Try again.','Échec de l’enregistrement. Réessaie.');
      nutrition.textContent='';
      return;
    }
    dialog.close();
  };
  // Stay within the visible area when the phone keyboard is open.
  const viewport=window.visualViewport;
  function fit(){
    const height=viewport?.height||innerHeight;
    dialog.style.maxHeight=Math.max(120,height-24)+'px';
    dialog.style.top=((viewport?.offsetTop||0)+height/2)+'px';
  }
  dialog.onclose=()=>{
    viewport?.removeEventListener('resize',fit);
    viewport?.removeEventListener('scroll',fit);
    dialog.remove();
  };
  viewport?.addEventListener('resize',fit);
  viewport?.addEventListener('scroll',fit);
  preview();fit();dialog.showModal();
}
