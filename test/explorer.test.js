/* Test fonctionnel du parcours marque -> modèle -> génération, sans navigateur (jsdom). */
'use strict';

const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const PUBLIC = path.join(__dirname, '..', 'public');
const html = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(PUBLIC, 'app.js'), 'utf8');
const data = fs.readFileSync(path.join(PUBLIC, 'vehicules.json'), 'utf8');

const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'http://localhost:8000/' });
const { window } = dom;
window.fetch = async () => ({ ok: true, json: async () => JSON.parse(data) });
window.eval(app);

const $ = (selector) => window.document.querySelector(selector);
const fire = (el, type) => el.dispatchEvent(new window.Event(type, { bubbles: true }));
const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const flat = (el) => el.textContent.replace(/\s+/g, ' ').trim();
const fails = [];
const check = (condition, message) => {
  if (!condition) fails.push(message);
};

(async () => {
  await new Promise((resolve) => setTimeout(resolve, 50));

  const loading = flat($('#status')).match(/(\d+) marques/);
  check(loading && Number(loading[1]) >= 100, `statut initial: "${flat($('#status'))}"`);
  check(!$('#make-search').disabled, 'le champ marque est resté désactivé');

  // recherche insensible aux accents et à la casse
  const search = $('#make-search');
  search.value = 'citro';
  fire(search, 'input');
  let items = [...window.document.querySelectorAll('#make-list li[role="option"]')];
  check(items.length > 0, 'aucune suggestion pour "citro"');
  check(/CITROEN/.test(flat(items[0] || window.document.body)), 'CITROEN absent des suggestions');

  items[0].dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }));
  check(!$('#model-select').disabled, 'le select modèle est resté désactivé après choix de marque');
  const modelOptions = [...$('#model-select').options].map((o) => o.textContent);
  check(modelOptions.includes('Berlingo'), 'Berlingo absent des modèles CITROEN');
  console.log(`marque : ${modelOptions.length - 1} modèles CITROEN`);

  // modèle : on choisit Berlingo
  const modelSelect = $('#model-select');
  modelSelect.value = String(modelOptions.indexOf('Berlingo') - 1);
  fire(modelSelect, 'change');
  const genOptions = [...$('#gen-select').options];
  const diesel2018 = genOptions.find((o) => /Diesel · 2018–/.test(o.textContent));
  check(Boolean(diesel2018), 'génération "Diesel · 2018–" introuvable');
  console.log(`modèle : ${genOptions.length - 1} générations, dont "${diesel2018 && diesel2018.textContent.trim()}"`);

  // génération : lecture du résultat
  const genSelect = $('#gen-select');
  genSelect.value = diesel2018.value;
  fire(genSelect, 'change');
  const result = $('#result');
  check(!result.hidden, 'le panneau de résultat est resté masqué');
  const text = flat(result);
  check(/CITROEN Berlingo/.test(text), `titre inattendu: ${text.slice(0, 60)}`);
  check(/1\s?443/.test(text), `poids 1 443 kg absent: ${text}`);
  check(/4,2/.test(text), `conso 4,2 L/100 absente: ${text}`);
  console.log(`résultat : ${text.slice(0, 150)}`);

  // tableau comparatif du modèle
  const rows = [...window.document.querySelectorAll('#model-table tbody tr')];
  check(rows.length >= 6, `tableau du modèle incomplet (${rows.length} lignes)`);
  check(rows.some((tr) => tr.classList.contains('selected')), 'aucune ligne surlignée');
  click(rows[0]);
  check(flat($('#result')) !== text, 'le clic sur une ligne ne met pas à jour le résultat');
  console.log(`tableau : ${rows.length} lignes, clic -> ${flat($('#result')).slice(0, 70)}`);

  // reset
  click($('#make-clear'));
  check($('#result').hidden, 'le reset ne masque pas le résultat');
  check($('#model-select').disabled, 'le reset ne désactive pas le select modèle');
  check($('#make-search').value === '', 'le reset ne vide pas le champ marque');

  // marque électrique : Tesla (poids + autonomie, pas de L/100)
  search.value = 'tesla';
  fire(search, 'input');
  items = [...window.document.querySelectorAll('#make-list li[role="option"]')];
  check(items.length === 1 && /TESLA/.test(flat(items[0])), 'TESLA absent de la recherche');
  items[0].dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }));
  check(!$('#model-select').disabled, 'TESLA non sélectionnable');
  const teslaModels = [...$('#model-select').options].map((o) => o.textContent);
  check(teslaModels.includes('Model 3'), `Model 3 absent: ${teslaModels.join(', ')}`);

  const teslaModel = $('#model-select');
  teslaModel.value = String(teslaModels.indexOf('Model 3') - 1);
  fire(teslaModel, 'change');
  const teslaGen = [...$('#gen-select').options].find((o) => /Électrique · 2018–/.test(o.textContent));
  check(Boolean(teslaGen), 'génération "Électrique · 2018–" introuvable pour Tesla Model 3');
  $('#gen-select').value = teslaGen.value;
  fire($('#gen-select'), 'change');
  const teslaText = flat($('#result'));
  check(/TESLA Model 3/.test(teslaText), `titre Tesla inattendu: ${teslaText.slice(0, 60)}`);
  check(/1\s?725/.test(teslaText), `poids Tesla 1 725 kg absent: ${teslaText}`);
  check(/579/.test(teslaText), `autonomie 579 km absente: ${teslaText}`);
  check(/60,6 kWh/.test(teslaText), `batterie 60,6 kWh absente: ${teslaText}`);
  check(/10,5 kWh\/100/.test(teslaText), `conso électrique estimée absente: ${teslaText}`);
  console.log(`tesla : ${teslaText.slice(0, 190)}`);

  // électrique sans autonomie dans la source : batterie déduite du nom de variante (Opel)
  search.value = 'opel';
  fire(search, 'input');
  items = [...window.document.querySelectorAll('#make-list li[role="option"]')];
  items[0].dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }));
  const opelModels = [...$('#model-select').options].map((o) => o.textContent);
  check(opelModels.includes('Astra Electric'), `Astra Electric absent: ${opelModels.slice(0, 8).join(', ')}…`);
  const opelModel = $('#model-select');
  opelModel.value = String(opelModels.indexOf('Astra Electric') - 1);
  fire(opelModel, 'change');
  const opelGen = [...$('#gen-select').options].find((o) => /Électrique/.test(o.textContent));
  check(Boolean(opelGen), 'génération électrique introuvable pour Opel Astra Electric');
  $('#gen-select').value = opelGen.value;
  fire($('#gen-select'), 'change');
  const opelText = flat($('#result'));
  check(/54 kWh/.test(opelText), `batterie 54 kWh absente: ${opelText}`);
  check(/capacité annoncée/.test(opelText), `mention "capacité annoncée" absente: ${opelText}`);
  console.log(`opel : ${opelText.slice(0, 170)}`);

  const stats = JSON.parse(data).makes.map((m) => m.models.length);
  console.log(`données : ${JSON.parse(data).makes.length} marques, ${stats.reduce((a, b) => a + b, 0)} modèles`);

  if (fails.length) {
    console.error('\nÉCHECS:');
    fails.forEach((f) => console.error(' -', f));
    process.exit(1);
  }
  console.log('\nTous les contrôles passent.');
})();
