// Reuse diary entries without changing their originals or duplicating photos.
window.mealsPanel = (() => {
  const nutrients = ['kcal', 'protein', 'carbs', 'fat'];
  const validDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d);
  const validFood = f => f && validDate(f.date) && MEALS.includes(f.meal)
    && typeof f.name === 'string' && f.name.trim() && f.name.length <= 85
    && f.grams > 0 && f.grams <= 20000
    && nutrients.every(k => Number.isFinite(+f[k]) && +f[k] >= 0 && +f[k] <= (k === 'kcal' ? 1000 : 100));
  const diary = () => state.foods.filter(validFood).reverse().sort((a,b) => b.date.localeCompare(a.date));
  const dayLabel = d => new Date(d + 'T12:00:00').toLocaleDateString('it-IT', {
    day: 'numeric', month: 'short', year: 'numeric'
  });

  function recentFood(food) {
    openFoodModal();
    const form = $('foodForm');
    for (const key of ['name','meal','grams', ...nutrients]) form.elements.namedItem(key).value = food[key];
    form.elements.namedItem('saveCustom').checked = false;
    updateFoodPreview();
    // Let the shared modal finish its default focus before selecting the portion.
    setTimeout(() => {
      if (form.isConnected) {
        $('foodGrams').focus();
        $('foodGrams').select();
      }
    }, 0);
  }

  function repeatMeal(day) {
    const groups = new Map();
    for (const f of diary()) {
      if (f.date >= day) continue;
      const key = f.date + f.meal;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(f);
    }
    const choices = Array.from(groups.values(), group => group.reverse());
    if (!choices.length) return showToast('Nessun pasto precedente a questa data.');
    const sources = choices.map(([f],i) =>
      `<option value="${i}">${dayLabel(f.date)} · ${f.meal}</option>`).join('');
    view.modal = {type:'repeatMeal'};
    openModal('Ripeti un pasto', 'Aggiungi al diario del ' + dayLabel(day) + '.',
      `<form class="stack" id="repeatMealForm">
        <label class="field">Copia da<select name="source">${sources}</select></label>
        <label class="field">Aggiungi a<select name="destination">${MEALS.map(m=>`<option>${m}</option>`).join('')}</select></label>
        <fieldset class="repeat-items"><legend>Alimenti e quantità</legend><div id="repeatRows"></div></fieldset>
        <output id="repeatTotals" aria-live="polite"></output>
      </form>`, 'Aggiungi al diario', 'repeatMealForm');
    const form = $('repeatMealForm');
    const submit = $('modalHost').querySelector('[form="repeatMealForm"]');
    const {source, destination} = form.elements;
    function selection() {
      return Array.from(form.querySelectorAll('.repeat-row')).flatMap((row,i) => {
        if (!row.querySelector('[type=checkbox]').checked) return [];
        const f = choices[source.value][i];
        return [{name:f.name, date:day, meal:destination.value, grams:row.querySelector('[type=number]').valueAsNumber,
          kcal:+f.kcal, protein:+f.protein, carbs:+f.carbs, fat:+f.fat, photo:null}];
      });
    }
    function preview() {
      const foods = selection();
      const ok = foods.length > 0 && foods.every(validFood);
      submit.disabled = !ok;
      const total = k => foods.reduce((sum, f) => sum + f[k] * f.grams / 100, 0);
      $('repeatTotals').textContent = ok
        ? `${fmt(total('kcal'))} kcal · Proteine ${fmt(total('protein'),1)} g · Carboidrati ${fmt(total('carbs'),1)} g · Grassi ${fmt(total('fat'),1)} g`
        : foods.length ? 'Controlla le quantità selezionate.' : 'Seleziona almeno un alimento.';
    }
    function populate() {
      const foods = choices[source.value];
      destination.value = foods[0].meal;
      $('repeatRows').innerHTML = foods.map(f => `<div class="repeat-row">
        <label><input type="checkbox" checked><span>${escapeHTML(f.name)}</span></label>
        <label><input type="number" inputmode="decimal" aria-label="Grammi di ${escapeHTML(f.name)}"
          min="0.1" max="20000" required step="any" value="${Number(f.grams)}"> g</label>
      </div>`).join('');
      preview();
    }
    source.addEventListener('change', populate);
    form.addEventListener('input', e => {
      if (e.target === source) return;
      if (e.target.type === 'checkbox') {
        e.target.closest('.repeat-row').querySelector('[type=number]').disabled = !e.target.checked;
      }
      preview();
    });
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!form.isConnected || submit.disabled) return;
      const foods = selection();
      if (!foods.length || !foods.every(validFood)) return preview();
      if (state.foods.length + foods.length > 25000) return showToast('Diario pieno. Esporta un backup.');
      submit.disabled = true;
      const previous = state.foods;
      state.foods = previous.concat(foods.map(f => ({...f, id:sid()})));
      if (!saveState()) {
        state.foods = previous;
        submit.disabled = false;
        return;
      }
      view.nutritionDate = day;
      closeModal();
      render();
      showToast('Pasto aggiunto al diario del ' + dayLabel(day) + '.');
    });
    populate();
  }

  document.addEventListener('click', e => {
    const button = e.target.closest('button[data-diary-copy]');
    if (!button?.isConnected) return;
    if (button.dataset.diaryCopy === 'meal') return repeatMeal(view.nutritionDate);
    const food = state.foods.find(f => String(f.id) === button.dataset.foodId);
    if (validFood(food)) recentFood(food);
  });

  return function mealsPanel(day) {
    const entries = diary();
    if (!entries.length) return '';
    const recent = new Map();
    for (const f of entries) {
      const key = f.name.trim().toLocaleLowerCase('it');
      if (!recent.has(key)) recent.set(key, f);
      if (recent.size === 6) break;
    }
    const repeat = entries.some(f => f.date < day)
      ? `<button class="btn" type="button" data-diary-copy="meal">${ico('calendar','sm')} Ripeti un pasto</button>` : '';
    return `<section class="span-12 panel panel-pad diary-recent">
      ${sectionHead('Alimenti recenti', '', repeat)}
      <div class="diary-shortcuts">${Array.from(recent.values(), f =>
        `<button type="button" data-diary-copy="food" data-food-id="${escapeHTML(f.id)}">
          <span>${escapeHTML(f.name)}</span><small>${fmt(f.grams,1)} g</small>${ico('plus','sm')}
        </button>`).join('')}</div></section>`;
  };
})();
