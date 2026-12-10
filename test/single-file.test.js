/* Vérifie que le fichier autonome dist/explorateur.html fonctionne sans serveur. */
'use strict';

const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const FILE = path.join(__dirname, '..', 'dist', 'explorateur.html');
const html = fs.readFileSync(FILE, 'utf8');

const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'file://' + FILE });
const { window } = dom;

setTimeout(() => {
  const doc = window.document;
  const flat = (el) => el.textContent.replace(/\s+/g, ' ').trim();
  const status = flat(doc.querySelector('#status'));
  const search = doc.querySelector('#make-search');
  const fails = [];

  if (!/\d+ marques/.test(status)) fails.push(`statut: "${status}"`);
  if (search.disabled) fails.push('champ marque désactivé : données non chargées');

  search.value = 'tesla';
  search.dispatchEvent(new window.Event('input', { bubbles: true }));
  const items = [...doc.querySelectorAll('#make-list li[role="option"]')];
  if (items.length !== 1) fails.push(`suggestions tesla: ${items.length}`);

  if (items.length) {
    items[0].dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }));
    const models = [...doc.querySelector('#model-select').options].map((o) => o.textContent);
    if (!models.includes('Model 3')) fails.push(`Model 3 absent: ${models.join(',')}`);
  }

  if (fails.length) {
    console.error('ÉCHECS:', fails.join(' | '));
    process.exit(1);
  }
  console.log(`fichier autonome OK : ${status}`);
}, 300);
