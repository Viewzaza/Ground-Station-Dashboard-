/* Satellite selector over the dashboard's catalogue: Celestrak's amateur
   group plus every satellite SatNOGS DB has in orbit with elements.

   Pinned satellites (KNACKSAT-2) sort to the top and are marked, so the one
   this station exists for is never more than a glance away. Satellites the
   station can receive carry an RX tag and come next: with SatNOGS in the
   catalogue there are about 1,500 satellites, half of them out of the
   antennas' reach. The tags arrive after the list does, so a slow SatNOGS
   never holds up the selector. */

import { api } from '../core/api.js';
import { bus } from '../core/bus.js';
import { store, set } from '../core/store.js';
import { loadReceivable, rxTitle } from '../core/receivable.js?v=20261221-satnogs';

const list = () => document.getElementById('sat-list');
const search = () => document.getElementById('sat-search');

let items = [];
let rx = null;   // loadReceivable()'s answer, once it arrives

export async function mountSatSelect(onSelect) {
  try {
    const resp = await api.satellites();
    items = resp.items || [];
    set('catalog', items);
  } catch (err) {
    console.error('[satselect]', err);
  }

  render(currentRows());
  loadReceivable()
    .then((answer) => { rx = answer; render(currentRows()); })
    .catch((err) => console.warn('[satselect] receivable', err));

  let debounce;
  search().addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => render(currentRows()), 120);
  });

  list().addEventListener('click', (ev) => {
    const li = ev.target.closest('li[data-norad]');
    if (!li) return;
    onSelect(Number(li.dataset.norad));
  });

  bus.on('satellite', () => markSelected());
}

function currentRows() {
  const q = search().value.trim().toLowerCase();
  return !q ? items : items.filter(
    (it) => it.name.toLowerCase().includes(q) || String(it.norad).includes(q),
  );
}

/* Pinned first, then what the station can receive; sort() is stable, so the
   catalogue's name order holds inside each group. */
function ordered(rows) {
  if (!rx) return rows;
  return [...rows].sort((a, b) => (b.pinned - a.pinned)
    || (rx.byNorad.has(b.norad) - rx.byNorad.has(a.norad)));
}

function render(rows) {
  const ul = list();
  ul.replaceChildren();
  for (const it of ordered(rows).slice(0, 300)) {
    const li = document.createElement('li');
    li.dataset.norad = it.norad;
    if (it.pinned) li.classList.add('pinned');
    li.innerHTML =
      `<span class="sat-name"></span><span class="sat-norad">${it.norad}</span>`;
    li.querySelector('.sat-name').textContent = it.name;
    ul.appendChild(li);
  }
  if (!rows.length) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'no match';
    ul.appendChild(li);
  }
  markSelected();
  markReceivable();
}

function markReceivable() {
  if (!rx) return;
  for (const li of list().querySelectorAll('li[data-norad]')) {
    const norad = Number(li.dataset.norad);
    let tag = li.querySelector('.sat-rx');
    if (!rx.byNorad.has(norad)) {
      tag?.remove();
      continue;
    }
    if (!tag) {
      tag = document.createElement('span');
      tag.className = 'sat-rx';
      tag.textContent = 'RX';
      li.insertBefore(tag, li.querySelector('.sat-norad'));
    }
    tag.title = rxTitle(rx, norad);
  }
}

function markSelected() {
  const current = store.satellite?.norad;
  for (const li of list().querySelectorAll('li[data-norad]')) {
    li.classList.toggle('selected', Number(li.dataset.norad) === current);
  }
}
