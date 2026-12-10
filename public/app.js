'use strict';

/* Explorateur poids & consommation — données cardata.wiki (CC BY 4.0). */

const DATA_URL = 'vehicules.json';

const els = {
  makeSearch: document.getElementById('make-search'),
  makeClear: document.getElementById('make-clear'),
  makeList: document.getElementById('make-list'),
  modelSelect: document.getElementById('model-select'),
  genSelect: document.getElementById('gen-select'),
  status: document.getElementById('status'),
  result: document.getElementById('result'),
  modelTable: document.getElementById('model-table'),
};

const state = {
  makes: [],
  make: null,
  model: null,
  fuelIndex: -1,
  genIndex: -1,
  filtered: [],
  activeIndex: 0,
};

const WB_RE = /[\u0300-\u036f]/g;

const nfInt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const nfDec = new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const norm = (s) =>
  s.toLowerCase().normalize('NFD').replace(WB_RE, '').trim();

/* ---------- formatage ---------- */

function fmtWeight(v) {
  return v === null || v === undefined ? '—' : nfInt.format(v);
}

function fmtCons(v) {
  return v === null || v === undefined ? '—' : nfDec.format(v);
}

function genLabel(gen) {
  return gen.g === 'n.d.' ? 'Période non renseignée' : gen.g;
}

function periodLabel(gen) {
  if (gen.g === 'n.d.' || !gen.yf) return 'années non renseignées';
  return gen.g.endsWith('–') ? `depuis ${gen.yf}` : gen.g;
}

function variants(n, word = 'variante') {
  return `${n} ${word}${n > 1 ? 's' : ''}`;
}

/* ---------- combobox marque ---------- */

function openList() {
  els.makeList.hidden = false;
  els.makeSearch.setAttribute('aria-expanded', 'true');
}

function closeList() {
  els.makeList.hidden = true;
  els.makeSearch.setAttribute('aria-expanded', 'false');
}

function renderMakeList(query) {
  const q = norm(query || '');
  state.filtered = state.makes.filter((m) => !q || norm(m.n).includes(q));
  state.activeIndex = 0;

  if (!state.filtered.length) {
    els.makeList.innerHTML = '<li class="empty">Aucune marque trouvée</li>';
    openList();
    return;
  }

  els.makeList.innerHTML = state.filtered
    .map((m, i) => {
      const count = variants(
        m.models.reduce((sum, model) => sum + model.nvar, 0)
      );
      const sel = i === state.activeIndex ? 'aria-selected="true"' : '';
      return `<li role="option" data-index="${i}" ${sel}>
        <span>${m.n}</span><span class="count">${count}</span></li>`;
    })
    .join('');
  openList();
}

function highlightMake(index) {
  const items = els.makeList.querySelectorAll('li[role="option"]');
  if (!items.length) return;
  state.activeIndex = (index + items.length) % items.length;
  items.forEach((li, i) =>
    li.setAttribute('aria-selected', i === state.activeIndex ? 'true' : 'false')
  );
  items[state.activeIndex].scrollIntoView({ block: 'nearest' });
}

function selectMake(make) {
  state.make = make;
  state.model = null;
  state.fuelIndex = -1;
  state.genIndex = -1;
  els.makeSearch.value = make.n;
  els.makeClear.hidden = false;
  closeList();

  els.modelSelect.disabled = false;
  els.modelSelect.innerHTML =
    '<option value="">— choisir un modèle —</option>' +
    make.models
      .map((m, i) => `<option value="${i}">${m.n}</option>`)
      .join('');

  els.genSelect.disabled = true;
  els.genSelect.innerHTML = '<option value="">— choisir un modèle d\'abord —</option>';

  hideResult();
  const total = make.models.reduce((s, m) => s + m.nvar, 0);
  els.status.textContent = `${make.n} : ${make.models.length} modèles, ${variants(total)}.`;
  els.modelSelect.focus();
}

function clearMake() {
  state.make = null;
  state.model = null;
  state.fuelIndex = -1;
  state.genIndex = -1;
  els.makeSearch.value = '';
  els.makeClear.hidden = true;
  els.modelSelect.disabled = true;
  els.modelSelect.innerHTML = '<option value="">— choisir une marque d\'abord —</option>';
  els.genSelect.disabled = true;
  els.genSelect.innerHTML = '<option value="">— choisir un modèle d\'abord —</option>';
  hideResult();
  els.status.textContent = 'Choisissez une marque pour commencer.';
  els.makeSearch.focus();
}

/* ---------- modèles et générations ---------- */

function selectModel(index) {
  const model = state.make.models[index];
  state.model = model;
  state.fuelIndex = -1;
  state.genIndex = -1;
  hideResult();

  if (!model) {
    els.genSelect.disabled = true;
    els.genSelect.innerHTML = '<option value="">— choisir un modèle d\'abord —</option>';
    return;
  }

  els.genSelect.disabled = false;
  let html = '<option value="">— choisir une motorisation —</option>';
  model.fuels.forEach((fuel, fi) => {
    html += `<optgroup label="${fuel.f}">`;
    fuel.gens.forEach((gen, gi) => {
      const years = gen.g === 'n.d.' ? '' : ` · ${gen.g}`;
      html += `<option value="${fi}:${gi}">${fuel.f}${years} (${gen.nv} var.)</option>`;
    });
    html += '</optgroup>';
  });
  els.genSelect.innerHTML = html;
  els.status.textContent = `${model.n} : ${variants(model.nvar)}, ${model.fuels.length} motorisation${model.fuels.length > 1 ? 's' : ''}.`;
  renderModelTable(model);
}

function selectGen(value) {
  if (!value) {
    state.fuelIndex = -1;
    state.genIndex = -1;
    hideResult();
    return;
  }
  const [fi, gi] = value.split(':').map(Number);
  state.fuelIndex = fi;
  state.genIndex = gi;
  const fuel = state.model.fuels[fi];
  const gen = fuel.gens[gi];
  renderResult(state.make, state.model, fuel, gen);
  renderModelTable(state.model);
}

/* ---------- rendu ---------- */

function hideResult() {
  els.result.hidden = true;
  els.modelTable.hidden = true;
}

function renderResult(make, model, fuel, gen) {
  const title = `${make.n} ${model.n}`;
  const weightDetail =
    gen.nw === 0
      ? 'aucune variante renseignée'
      : `${gen.wn === gen.wx ? 'valeur unique' : `${fmtWeight(gen.wn)} – ${fmtWeight(gen.wx)} kg`} · ${variants(gen.nw)}`;
  const consDetail =
    gen.nc === 0
      ? 'non renseignée pour ces variantes'
      : `${gen.cn === gen.cx ? 'valeur unique' : `${fmtCons(gen.cn)} – ${fmtCons(gen.cx)} L/100`} · ${variants(gen.nc)}`;

  const rangeCard =
    gen.nr === 0
      ? ''
      : `<div class="metric">
        <div class="label">Autonomie électrique</div>
        <div class="value">${fmtWeight(gen.ra)}<span class="unit">km</span></div>
        <div class="detail">${
          gen.rn === gen.rx
            ? 'valeur unique'
            : `${fmtWeight(gen.rn)} – ${fmtWeight(gen.rx)} km`
        } · ${variants(gen.nr)}</div>
      </div>`;

  const electricFacts = [];
  if (gen.nb > 0) {
    const announced = gen.bn > 0 && gen.bn >= gen.nb;
    electricFacts.push(
      `<li>Batterie <b>${nfDec.format(gen.ba).replace(',0', '')} kWh</b>${
        announced ? ' (capacité annoncée)' : ''
      }</li>`
    );
  }
  if (gen.nk > 0) {
    electricFacts.push(
      `<li>Consommation électrique <b>${fmtCons(gen.ka)} kWh/100 km</b> (estimée)</li>`
    );
  }

  els.result.innerHTML = `
    <div>
      <h2>${title}</h2>
      <p class="sub">${fuel.f} · ${genLabel(gen)} (${periodLabel(gen)})</p>
    </div>
    <div class="metrics">
      <div class="metric">
        <div class="label">Poids</div>
        <div class="value">${fmtWeight(gen.wa)}<span class="unit">kg</span></div>
        <div class="detail">${weightDetail}</div>
      </div>
      <div class="metric">
        <div class="label">Consommation mixte</div>
        <div class="value">${fmtCons(gen.ca)}<span class="unit">L/100 km</span></div>
        <div class="detail">${consDetail}</div>
      </div>
      ${rangeCard}
    </div>
    <ul class="facts">
      <li><b>${variants(gen.nv)}</b> dans cette génération</li>
      <li>CO₂ moyen <b>${gen.co2 === null ? '—' : `${nfInt.format(gen.co2)} g/km`}</b></li>
      <li>Période <b>${periodLabel(gen)}</b></li>
      ${electricFacts.join('')}
    </ul>`;
  els.result.hidden = false;
}

function renderModelTable(model) {
  const rows = [];
  model.fuels.forEach((fuel, fi) => {
    fuel.gens.forEach((gen, gi) => {
      const selected = fi === state.fuelIndex && gi === state.genIndex;
      rows.push(`<tr class="${selected ? 'selected' : ''}" data-value="${fi}:${gi}">
        <td>${fuel.f}</td>
        <td>${genLabel(gen)}</td>
        <td class="num">${fmtWeight(gen.wa)}</td>
        <td class="num">${fmtCons(gen.ca)}</td>
        <td class="num">${fmtWeight(gen.ra)}</td>
        <td class="num">${gen.nv}</td>
      </tr>`);
    });
  });

  els.modelTable.innerHTML = `
    <h3>Toutes les motorisations — ${model.n}</h3>
    <table>
      <thead><tr>
        <th>Carburant</th><th>Génération</th>
        <th class="num">Poids (kg)</th><th class="num">Conso (L/100)</th>
        <th class="num">Autonomie (km)</th><th class="num">Var.</th>
      </tr></thead>
      <tbody>${rows.join('')}</tbody>
    </table>`;
  els.modelTable.hidden = false;

  els.modelTable.querySelectorAll('tbody tr').forEach((tr) => {
    tr.addEventListener('click', () => {
      els.genSelect.value = tr.dataset.value;
      selectGen(tr.dataset.value);
    });
  });
}

/* ---------- événements ---------- */

els.makeSearch.addEventListener('input', () => {
  els.makeClear.hidden = !els.makeSearch.value;
  renderMakeList(els.makeSearch.value);
});

els.makeSearch.addEventListener('focus', () => renderMakeList(els.makeSearch.value));

els.makeSearch.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    if (els.makeList.hidden) renderMakeList(els.makeSearch.value);
    highlightMake(state.activeIndex + 1);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    highlightMake(state.activeIndex - 1);
  } else if (event.key === 'Enter') {
    event.preventDefault();
    const make = state.filtered[state.activeIndex];
    if (make && !els.makeList.hidden) selectMake(make);
  } else if (event.key === 'Escape') {
    closeList();
    els.makeSearch.blur();
  }
});

els.makeList.addEventListener('mousedown', (event) => {
  const li = event.target.closest('li[data-index]');
  if (!li) return;
  event.preventDefault();
  selectMake(state.filtered[Number(li.dataset.index)]);
});

els.makeList.addEventListener('mousemove', (event) => {
  const li = event.target.closest('li[data-index]');
  if (li) highlightMake(Number(li.dataset.index));
});

document.addEventListener('click', (event) => {
  if (!event.target.closest('.combobox')) closeList();
});

els.makeClear.addEventListener('click', clearMake);

els.modelSelect.addEventListener('change', () => {
  selectModel(els.modelSelect.value === '' ? -1 : Number(els.modelSelect.value));
});

els.genSelect.addEventListener('change', () => selectGen(els.genSelect.value));

/* ---------- démarrage ---------- */

async function loadData() {
  // version autonome (un seul fichier) : donnees inlinees dans la page
  const inline = document.getElementById('vehicules-data');
  if (inline) return JSON.parse(inline.textContent);
  const response = await fetch(DATA_URL);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function init() {
  try {
    const data = await loadData();
    state.makes = data.makes;
    els.makeSearch.disabled = false;
    els.status.textContent =
      `${state.makes.length} marques chargées. Choisissez une marque pour commencer.`;
  } catch (error) {
    els.status.textContent =
      `Impossible de charger les données (${error.message}). ` +
      'Lancez le dossier via un serveur local : ./serve.sh';
  }
}

init();
