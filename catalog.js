
// Different preparations are separate data records, never multipliers applied to raw weights.
function setupFoodLibrary() {
  const aliases = (name,alias,fdc) => {
    const item=FOOD_LIBRARY.find(f=>f.name===name);
    if(!item)return;
    item.alias=[item.alias,alias].filter(Boolean).join(' ');
    if(fdc)item.fdc=fdc;
  };
  aliases('Carote (crude)','carota carote crude crudo carrot carrots carotte carottes raw');
  aliases('Carote (bollite)','carota carote bollita lesse lessate cotta cotto carrot carrots carotte carottes');
  aliases('Lenticchie (cotte)','lenticchia lessate bollite lentils lentilles');
  aliases('Lenticchie (secche)','lenticchia secca lentils lentilles');
  aliases('Fiocchi d’avena (secchi)','oat oats rolled oatmeal avoine flocons avena secca',169705);
  aliases('Anacardi','anacardo cashew cashews caju cajou kaju noix de nuts naturali',170162);
  aliases('Uovo sodo','uova bollite sode');
  aliases('Salmone (cotto)','salmon saumon',175168);
  aliases('Pasta (cotta)','spaghetti penne');
  aliases('Pasta (secca)','spaghetti penne');
  aliases('Latte intero pastorizzato','milk lait');
  aliases('Banana','banane');
  aliases('Mela (con buccia)','mele apple pomme');
  aliases('Mandorle','almonds amandes');
  aliases('Burro d’arachidi','peanut butter cacahuete');
  aliases('Arachidi','peanuts cacahuetes');
  aliases('Patate (bollite)','patata potatoes');
  aliases('Yogurt greco 0% naturale','greek yoghurt yaourt grec');
  aliases('Olio d’oliva','olio oliva olio di oliva olio extravergine evo olive oil',171413);
  aliases('Uovo sodo','uova uovo sodo soda sodi sode bollito bollita bolliti bollite');
  aliases('Uovo intero (senza guscio)','uova crudo cruda');
  aliases('Pomodoro','fresco crudo pomodori');
  const extra=[
    // USDA SR Legacy recipes used as estimates when a package label isn't supplied.
    ['Pesto alla genovese (stima)',426,5,6.14,42.42,171580,'pesto basilico'],
    ['Patate con besciamella (stima)',88,2.87,10.78,3.68,170038,'patata gratinate'],
    // Ethiopian Food Composition Table 2025, 070144 (boiled, drained).
    ['Trippa di pecora (cotta)',146,23.6,.2,5.7,null,'pancia ovina cotto bollita'],
    // USDA SR Legacy 170110 and 170428 share these macronutrients.
    ['Peperoni rossi e verdi (bolliti)',28,.92,6.7,.2,170428,'peperone verde rosso cotti'],
    ['Uova strapazzate (senza grassi aggiunti)',143,12.36,.96,9.93,2707205,'uovo strapazzato strapazzati scrambled eggs'],
    ['Ali di pollo (arrosto senza pelle)',203,30.46,0,8.13,172392,'cotte cotto ala'],
    ['Patate dolci (bollite)',76,1.37,17.72,.14,168484,'patata dolce cotte'],
    // ANSES Ciqual 2025, 30155. Generic cooked beef and mutton recipe.
    ['Merguez (cotta)',283,19.8,1.8,21.8,null,'salsiccia macellaio cotto'],
    ['Salsiccia di manzo (cotta)',332,18.21,.35,27.98,174618,'salsicce salsiccia beef sausage saucisse boeuf cotto'],
    ['Pollo cotto (senza pelle)',190,28.93,0,7.41,171054,'chicken poulet carne arrosto cotto cooked cuit'],
    ['Salsa di pomodoro (senza olio)',18,.95,4.01,.11,170050,'salsa sugo passata pomodoro pomodori fresco fresca semplice cotto cotta casa fatta fatto casalinga tomato sauce cooked tomate maison'],
    ['Cachi',70,.58,18.59,.19,169941,'caco caki kaki khaki persimmon'],
    ['Nuggets di pollo (cotti)',307,15.92,14.93,20.36,2706092,'chicken poulet bocconcini crocchette pepite fritti impanati naggets nugets'],
    ['Nuggets di pollo (surgelati precotti)',261,14.36,16.24,15.42,172112,'chicken poulet bocconcini crocchette pepite congelati frozen surgeles impanati naggets nugets'],
    ['Fiocchi d’avena (cotti in acqua)',71,2.54,12,1.52,173905,'oat oats porridge oatmeal avoine flocons'],
    ['Anacardi (tostati senza sale)',574,15.31,32.69,46.35,170571,'anacardo cashew cashews caju cajou kaju noix de nuts roasted grilles'],
    ['Manzo macinato 10% grassi (cotto)',230,28.45,0,12.04,171794,'carne bovina padella']
  ];
  for (const [name,kcal,protein,carbs,fat,fdc,alias] of extra)FOOD_LIBRARY.push({name,kcal,protein,carbs,fat,fdc,alias});
  for (const f of FOOD_LIBRARY) {
    const name=f.name;
    const basic=name.split(' (')[0].replace(' al forno con buccia','').replace(' al forno','');
    let group=basic,stage='';
    if(/\((cru[dt][oaie]|secch?[ieoa])\)/i.test(name))stage='raw';
    if(/\((cott[oaie]|bollit[oaie]|arrosto)| al forno/.test(name))stage='cooked';
    if(name.startsWith('Uovo ')){group='Uovo';stage=name==='Uovo sodo'?'boiled':'raw'}
    if(name.startsWith('Nuggets'))stage=f.fdc===172112?'frozen':'cooked';
    if(name.startsWith('Anacardi'))stage=f.fdc===170162?'natural':'roasted';
    if(name.startsWith('Fiocchi d’avena'))stage=f.fdc===169705?'dry':'water';
    if(name==='Patate (bollite)')stage='boiled';
    if(name.includes('al forno'))stage='baked';
    if(!stage)continue;
    const extraTerms={
      raw:'crudo raw cru crue secco dry',dry:'crudo raw cru dry secco',water:'cotto cooked cuit cuite',
      boiled:'cotto cooked cuit cuite',baked:'cotto cooked cuit cuite baked',cooked:'cotto cooked cuit cuite',
      frozen:'surgelato frozen prima riscaldare',natural:'crudo raw cru naturale',roasted:'tostato roasted'
    };
    Object.assign(f,{group,stage,alias:(f.alias||'')+' '+extraTerms[stage]});
  }
}
function prepOptions(item) {
  if(!item||item.barcode)return [];
  const original=FOOD_LIBRARY.find(f=>f.name===item.name);
  return original?.group ? FOOD_LIBRARY.filter(f=>f.group===original.group).sort(prepOrder) : [];
}
function prepOrder(a,b) {
  const first=['raw','dry','natural','frozen'];
  return Number(first.includes(b.stage))-Number(first.includes(a.stage));
}
function prepLabel(stage) {
  const labels={
    raw:['Crudo','Raw','Cru'],cooked:['Cotto','Cooked','Cuit'],nuggets:['Cotti','Cooked','Cuits'],
    frozen:['Surgelati','Frozen','Surgelés'],natural:['Al naturale','Plain','Nature'],
    roasted:['Tostati','Roasted','Grillés'],dry:['Secchi','Dry','Secs'],
    water:['Cotti in acqua','In water','À l’eau'],boiled:['Bollito','Boiled','Bouilli'],baked:['Al forno','Baked','Au four']
  };
  return foodText(...labels[stage]);
}
function prepButtons(items,current) {
  if(items.length<2)return '';
  return `<div class="prep-options">${items.map((f,i)=>`<button type="button" data-prep="${i}" aria-pressed="${f.name===current?.name}">${prepLabel(f.fdc===2706092?'nuggets':f.stage)}</button>`).join('')}</div>`;
}
// Keep preparation and meat type separate. "Carne" alone is not a match for chicken.
function normalizeMeat(text){
  return foodKey(text)
    .replace(/\b(?:mucca|mucche|vacca|bovin[oaie]|manz[oi])\b/g,'manzo')
    .replace(/\bsalsicc(?:ia|ie|e)\b/g,'salsiccia')
    .replace(/\bcarne (?:di |del |della |delle |da )?(?=manzo\b)/g,'')
    .replace(/\bsalsiccia (?:di |del |della )?(?=manzo\b)/g,'salsiccia ');
}
function isBeefSausage(query){
  return /^(?:salsiccia (?:di )?manzo|beef sausage|saucisse (?:de |au )?boeuf)(?: (?:cott[aoie]|cooked|cuite))?$/.test(normalizeMeat(query));
}
function beefEstimateLabel(){
  return foodText('Stima USDA per salsiccia di manzo pesata cotta. Per un peso a crudo usa i valori della confezione.','USDA estimate for cooked beef sausage. Use the label for raw weight.','Estimation USDA pour la saucisse de bœuf pesée cuite. Pour le poids cru, utilise l’étiquette.');
}
function searchTerms(query) {
  let key=normalizeMeat(String(query).replace(/\bmayonese\b/gi,'maionese').replace(/\bmuccaciao\b/gi,'mucca'));
  key=key.replace(/\bpres[oaie] (?:dal macellaio|dalla (?:nostra )?stalla)\b/g,' ')
    .replace(/\bcarne macinat[oa] (?:di |della )?manzo\b/g,'manzo macinato')
    .replace(/\bpomodoro pomodoro\b/g,'pomodoro').trim();
  // Descriptions from a kitchen note can contain category words and preparation context.
  // Keep ingredients, brands and distinguishing words such as crudo/cotto.
  if(/\b(cachi|caco|caki|kaki|khaki|persimmon|banana|mela|pera|kiwi|arancia|fragole|mango|uva|pesca)\b/.test(key)){
    key=key.replace(/\b(frutta|frutto|fruits?|fresc[oa]|naturale|al naturale)\b/g,' ');
  }
  key=key.replace(/\b(?:fatto|fatta|fatti|fatte|preparato|preparata) (?:in|a) casa\b/g,' ');
  if(/\b(salsa|sugo|passata)\b/.test(key)&&/\bpomodor[oi]\b/.test(key)){
    key=key.replace(/\b(?:fatt[oaie]|preparat[oaie]|cucinat[oaie]|casaling[oaie]|casarecci[oaie]|in casa|a casa|da me|fresc[oaie]|semplic[ei])\b/g,' ');
  }
  const terms=key.split(' ').filter(term=>term&&!['il','la','le','lo','i','gli','di','al','con','del','della','da','a','in','un','una','de','du','the','of'].includes(term));
  return terms.map(term=>{
    if(/^crud[oaie]$/.test(term))return 'crudo';
    if(/^cott[oaie]$/.test(term))return 'cotto';
    if(/^secc(h[ie]|[ao])$/.test(term))return 'secco';
    return term;
  });
}
// A partial match is a suggestion only. Never calculate macros until the user selects it.
function localFoodSuggestions(query){
  const terms=[...new Set(searchTerms(query).filter(w=>w.length>2&&!['cotto','crudo','secco','fresca','fresco','casa','fatto','fatta','senza','frutta','carne'].includes(w)))];
  if(!terms.length)return [];
  return FOOD_LIBRARY.map(f=>{
    const words=foodKey(f.name+' '+(f.alias||'')).split(' ');
    if(terms.includes('salsiccia')&&(!words.includes('salsiccia')||(!terms.includes('manzo')&&!terms.every(w=>w==='salsiccia'))||searchTerms(query).includes('crudo')))return {f,score:0};
    if(!terms.includes('salsiccia')&&words.includes('salsiccia'))return {f,score:0};
    const score=terms.filter(w=>words.includes(w)).length;
    return {f,score};
  }).filter(x=>x.score>0&&nutritionComplete(x.f)).sort((a,b)=>b.score-a.score).slice(0,4).map(x=>x.f);
}
function nutritionComplete(f){
  return f && f.name && foodFields.every(([key])=>f[key]!=='' && f[key]!=null && Number.isFinite(+f[key]) && +f[key]>=0 && +f[key]<=(key==='kcal'?1000:100));
}

// Shared by on-demand product search and confirmed, saved diary entries.
const onlineFoods=new Map();
async function findOnlineFoods(query, signal) {
  const q=normalizeMeat(query).slice(0,80).trim();
  if(q.length<2)return [];
  if(onlineFoods.has(q))return onlineFoods.get(q);
  const api=new URL('https://search.openfoodfacts.org/search');
  api.search=new URLSearchParams({q,langs:'it,en,fr',page_size:'16',fields:'code,product_name,brands,quantity,nutriments'});
  const response=await fetch(api,{signal,referrerPolicy:'origin',credentials:'omit'});
  if(!response.ok)throw Error('product search');
  const data=await response.json(), results=[], codes=new Set();
  for(const hit of safeArr(data.hits)) {
    if(!hit)continue;
    const code=String(hit.code||'');
    if(codes.has(code)||!packReader.valid(code))continue;
    const brands=(Array.isArray(hit.brands)?hit.brands:String(hit.brands||'').split(',')).map(x=>String(x).replace(/^[a-z]{2}:/i,'').replace(/-/g,' ')).join(',');
    const f=packReader.product({...hit,brands},code);
    if(!hit.product_name)continue;
    if(!nutritionComplete(f))continue;
    codes.add(code);
    results.push(f);
  }
  if(results.length){
    if(onlineFoods.size>=30)onlineFoods.delete(onlineFoods.keys().next().value);
    onlineFoods.set(q,results);
  }
  return results;
}
function productSearch() {
  let pending;
  function cancel(){pending?.abort();pending=null}
  async function run(q,status,done) {
    cancel();
    const ctrl=pending=new AbortController();
    const timeout=setTimeout(()=>ctrl.abort(),12000);
    const t=foodText;
    if(!navigator.onLine && !onlineFoods.has(normalizeMeat(q).slice(0,80).trim())){
      clearTimeout(timeout);
      status.textContent=t('Sei offline. Puoi usare gli alimenti del catalogo e quelli salvati.','Offline. The catalog and saved foods are available.','Hors ligne. Le catalogue et tes aliments enregistrés restent disponibles.');
      return;
    }
    status.textContent=t('Cerco su Open Food Facts…','Searching Open Food Facts…','Recherche sur Open Food Facts…');
    try{
      const foods=await findOnlineFoods(q,ctrl.signal);
      if(ctrl!==pending||!status.isConnected)return;
      status.textContent=foods.length?t('Controlla marca, preparazione ed etichetta.','Check the brand, preparation and label.','Vérifie la marque, la préparation et l’étiquette.'):t('Nessun prodotto completo. Puoi salvare la quantità in attesa o inserire i valori manualmente.','No complete matches. Try the brand or barcode.','Aucun résultat complet. Essaie la marque ou le code-barres.');
      done(foods);
    }catch{
      if(ctrl===pending&&status.isConnected) status.textContent=t('Ricerca non disponibile. Riprova con Internet o usa il catalogo.','Search unavailable. Connect or use the catalog.','Recherche indisponible. Connecte-toi ou utilise le catalogue.');
    }finally{clearTimeout(timeout)}
  }
  return {run,cancel};
}
