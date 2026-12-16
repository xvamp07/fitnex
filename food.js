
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
    if(seen.has(identity) || !terms.every(t=>words.some(w=>w.startsWith(t))))return;
    seen.add(identity);
    const rank=key===foodKey(q)?0:key.startsWith(terms[0])?1:2;
    matches.push({f,i,rank:rank+(terms.length && !FOOD_LIBRARY.includes(f) ? 0.25 : 0)});
  });
  return matches.sort((a,b)=>a.rank-b.rank);
}
function catalogList(results) {
  if(!results.length)return `<p class="subtle-note">${foodText('Nessun risultato. Prova un nome più breve o usa Manuale.','No results. Try a shorter name or use Manual.','Aucun résultat. Essaie un nom plus court ou la saisie manuelle.')}</p>`;
  return results.map(({f,i})=>`<button type="button" class="catalog-option" data-food-index="${i}">
    <span><b>${escapeHTML(f.name)}</b><small>${fmt(f.kcal)} kcal / 100 ${foodUnit(f)}${FOOD_LIBRARY.includes(f)?'':foodText(' · Salvato',' · Saved',' · Enregistré')}</small></span>${ico('chevron','sm')}</button>`).join('');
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
      <div id="nameLookup" hidden>
        <button type="button" class="btn" id="webSearch">${ico('search','sm')}${t('Cerca online','Search online','Chercher en ligne')}</button>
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
      <div class="food-entry">
        <label class="field"><span>${t('Quantità','Quantity','Quantité')} (<span data-food-unit>g</span>)</span><input required type="number" inputmode="decimal" min="0.1" max="20000" step="any" name="grams" id="foodGrams" placeholder="—"></label>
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
  const web=productSearch();
  let online=[];
  view.modal.close=()=>{scan.close();web.cancel()};
  function resetSearch(){
    web.cancel();
    online=[];
    $('webStatus').textContent='';
    $('nameLookup').hidden=foodKey(search.value).length<2;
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
      origin==='catalog'&&FOOD_LIBRARY.includes(f)?t('Valori medi. Registra a parte olio e condimenti.','Average values. Log oil and dressings separately.','Valeurs moyennes. Note l’huile et les sauces séparément.') : t('Valori salvati sul dispositivo.','Saved on this device.','Valeurs enregistrées sur l’appareil.');
    if(f.source==='off') info.insertAdjacentHTML('beforeend',` <a href="https://world.openfoodfacts.org/product/${encodeURIComponent(f.barcode)}" target="_blank" rel="noopener noreferrer">Open Food Facts · ODbL</a>`);
    if(f.fdc)info.insertAdjacentHTML('beforeend',` <a href="https://fdc.nal.usda.gov/food-details/${Number(f.fdc)}/nutrients" target="_blank" rel="noopener noreferrer">USDA</a>`);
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
    if(result.length===1 && foodKey(search.value).length>=3) {choose(result[0].f,'catalog',true);return}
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
