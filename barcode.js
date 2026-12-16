
// Read only retail barcodes. Frames and files stay on the device.
const packReader = (() => {
  const clean = s => String(s ?? '').replace(/[\s-]/g,'');
  function valid(code) {
    if (!/^(?:\d{8}|\d{12,14})$/.test(code)) return false;
    return [...code].reverse().reduce((s,c,i)=>s+Number(c)*(i%2 ? 3 : 1),0)%10===0;
  }
  function canonical(code) {
    return valid(code) ? code.padStart(14,'0') : '';
  }
  function expandUPCE(value) {
    const [n,a,b,c,d,e,f,k] = value;
    if (f<='2') return n+a+b+f+'0000'+c+d+e+k;
    if (f==='3') return n+a+b+c+'00000'+d+e+k;
    if (f==='4') return n+a+b+c+d+'00000'+e+k;
    return n+a+b+c+d+e+'0000'+f+k;
  }
  function decode(image, isFile) {
    const z = window.ZXing;
    if(!z) return '';
    const formats = z.BarcodeFormat;
    const hints = new Map([[z.DecodeHintType.POSSIBLE_FORMATS,[formats.EAN_13,formats.EAN_8,formats.UPC_A,formats.UPC_E]]]);
    if(isFile) hints.set(z.DecodeHintType.TRY_HARDER,true);
    const reader=new z.MultiFormatReader();
    reader.setHints(hints);
    const w=image.videoWidth||image.naturalWidth, h=image.videoHeight||image.naturalHeight;
    if (!w || !h) return '';
    const height = isFile ? h : Math.min(h,w*.52);
    const size = Math.min(1,(isFile?1800:1100)/Math.max(w,height));
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d',{willReadFrequently:true});
    for (const turn of (isFile?[false,true]:[false])) {
      canvas.width = (turn?height:w)*size;
      canvas.height = (turn?w:height)*size;
      if (turn) {ctx.translate(canvas.width,0);ctx.rotate(Math.PI/2)}
      ctx.drawImage(image,0,(h-height)/2,w,height,0,0,w*size,height*size);
      try {
        const bitmap=new z.BinaryBitmap(new z.HybridBinarizer(new z.HTMLCanvasElementLuminanceSource(canvas)));
        const result=reader.decodeWithState(bitmap);
        const code=result.getBarcodeFormat()===formats.UPC_E ? expandUPCE(result.getText()) : result.getText();
        if (valid(code)) return code;
      } catch { /* Wait for another frame or try the other orientation. */ }
    }
    return '';
  }
  function amount(raw, value, units) {
    const s=String(raw||'').trim().toLowerCase().replace(',','.');
    if (/\d\s*(?:[x×*]|pack)/.test(s)) return null;
    const m=s.match(/(\d+(?:\.\d+)?)\s*(kg|g|l|ml|cl)\b/);
    const u=m?.[2] || String(units||'').toLowerCase();
    if (!['g','kg','ml','cl','l'].includes(u)) return null;
    const n=Number(m?.[1]||value) * (u==='kg'||u==='l'?1000:u==='cl'?10:1);
    return n>0 && n<=20000 ? {number:Math.round(n*100)/100,unit:u.endsWith('l')?'ml':'g'} : null;
  }
  function product(p,barcode) {
    const n=p.nutriments||{};
    const read=(key,max=100)=>{
      const x=n[key+'_100g'];
      if(x==null || !['number','string'].includes(typeof x) || !String(x).trim()) return '';
      const value=Number(String(x).replace(',','.'));
      return Number.isFinite(value)&&value>=0&&value<=max ? value : '';
    };
    let kcal=read('energy-kcal',1000);
    const kj=read('energy-kj',4184);
    if(kcal===''&&kj!=='') kcal=Math.round(kj/4.184*10)/10;
    const pack=amount(p.quantity,p.product_quantity,p.product_quantity_unit);
    const serving=amount(p.serving_size,p.serving_quantity,p.serving_quantity_unit);
    const unit=serving?.unit||pack?.unit||'g';
    const name=String(p.product_name_it||p.product_name||p.product_name_fr||p.product_name_en||p.generic_name||'').trim();
    const brand=String(p.brands||'').split(',')[0].trim();
    return {barcode,unit,source:'off',kcal,protein:read('proteins'),carbs:read('carbohydrates'),fat:read('fat'),
      serving:serving?.number,pack:pack?.unit===unit?pack.number:null,
      name:(name+(name&&brand&&!name.toLowerCase().includes(brand.toLowerCase())?' · '+brand:'')).slice(0,85)};
  }
  function connect(form,found) {
    let stream, timer, request, sequence=0;
    const video=$('codeVideo'), input=$('codeDigits'), button=$('codeStart');
    const message = (it,en,fr)=>$('codeStatus').textContent=foodText(it,en,fr);
    const active = token=>form.isConnected && token===sequence;
    const stop = ()=>{
      ++sequence;
      clearTimeout(timer);
      request?.abort();
      stream?.getTracks().forEach(t=>t.stop());
      stream=null;
      video.srcObject=null;
      video.parentElement.hidden=true;
      button.hidden=false;
      form.querySelector('#codeLookup').disabled=false;
    };
    const pause=()=>{if(document.hidden)stop()};
    document.addEventListener('visibilitychange',pause);
    window.addEventListener('pagehide',stop);
    async function lookup(raw) {
      stop();
      const code=clean(raw);
      input.value=code;
      if (!valid(code)) return message('Controlla le cifre sotto le barre.','Check the digits under the bars.','Vérifie les chiffres sous les barres.');
      const cached=state.foods.slice().reverse().concat(state.customFoods).find(x=>canonical(x.barcode)===canonical(code));
      if(cached) return found(cached,true);
      if(!navigator.onLine) return message('Per un nuovo prodotto serve Internet. Puoi usare Manuale.','New products need Internet. You can enter the label manually.','Internet est nécessaire pour un nouveau produit. Saisie manuelle possible.');
      const token=sequence;
      const ctrl=request=new AbortController();
      const limit=setTimeout(()=>ctrl.abort(),12000);
      $('codeLookup').disabled=true;
      message('Cerco il prodotto…','Looking up product…','Recherche du produit…');
      try {
        const fields='code,product_name,product_name_it,product_name_fr,product_name_en,generic_name,brands,nutriments,quantity,product_quantity,product_quantity_unit,serving_size,serving_quantity,serving_quantity_unit';
        const response=await fetch('https://world.openfoodfacts.org/api/v2/product/'+code+'.json?fields='+fields+'&app_name=Fitnex&app_version=6.4.1',{
          credentials:'omit',referrerPolicy:'origin',signal:ctrl.signal
        });
        if (!active(token)) return;
        if(!response.ok&&response.status!==404)throw Error('lookup');
        const result=response.status===404 ? {} : await response.json();
        if(!active(token))return;
        if (!result.product || Number(result.status)===0 || (result.product.code && canonical(String(result.product.code))!==canonical(code))) {
          message('Prodotto non trovato. Controlla il codice o usa Manuale per salvare l’etichetta.','Product not found. Check the code or save the label manually.','Produit introuvable. Vérifie le code ou saisis l’étiquette manuellement.');
          return;
        }
        found(product(result.product,code),false);
      } catch {
        if(active(token))message('Ricerca non disponibile. Riprova o usa Manuale.','Lookup unavailable. Retry or use Manual.','Recherche indisponible. Réessaie ou utilise la saisie manuelle.');
      } finally {
        clearTimeout(limit);
        if(active(token))$('codeLookup').disabled=false;
      }
    }
    async function start() {
      stop();
      const token=sequence;
      button.hidden=true;
      message('Consenti la fotocamera e inquadra le barre in orizzontale.','Allow camera access and align the barcode horizontally.','Autorise la caméra et aligne le code horizontalement.');
      try {
        const source = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1600},height:{ideal:1000}},audio:false});
        if(!active(token)){source.getTracks().forEach(t=>t.stop());return}
        stream=source;
        video.parentElement.hidden=false;
        video.srcObject=source;
        await video.play();
        let previous='';
        const read=()=>{
          if(!active(token))return;
          const code=decode(video,false);
          if(code && code===previous){lookup(code);return}
          previous=code;
          timer=setTimeout(read,180);
        };
        read();
      } catch {
        if(!active(token))return;
        stop();
        message('Fotocamera non disponibile. Scegli una foto o inserisci le cifre.','Camera unavailable. Choose a photo or enter the digits.','Caméra indisponible. Choisis une photo ou saisis les chiffres.');
      }
    }
    button.onclick=start;
    $('codeStop').onclick=()=>{stop();$('codeStatus').textContent=''};
    $('codeLookup').onclick=()=>lookup(input.value);
    input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();lookup(input.value)}};
    input.oninput=()=>{stop();$('codeStatus').textContent=''};
    $('codePhoto').onchange=async e=>{
      const file=e.target.files[0];e.target.value='';
      if(!file)return;
      stop();
      const token=sequence, url=URL.createObjectURL(file);
      try{
        const image=new Image();
        image.src=url;
        await image.decode();
        if(!active(token))return;
        const code=decode(image,true);
        if(!code) throw Error('unreadable');
        lookup(code);
      }catch{
        if(active(token))message('Codice illeggibile. Riprova più vicino o scrivi le cifre.','Unreadable code. Try closer or enter the digits.','Code illisible. Rapproche-toi ou saisis les chiffres.');
      }finally{URL.revokeObjectURL(url)}
    };
    return {stop,start,close:()=>{stop();document.removeEventListener('visibilitychange',pause);window.removeEventListener('pagehide',stop)}};
  }
  return {connect,valid,clean,canonical,product};
})();
