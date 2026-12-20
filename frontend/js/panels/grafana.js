/* KNACKSAT telemetry, embedded from the team's own Grafana.

   Grafana sends no CORS headers, so fetching its data from the browser is
   impossible — iframes are the only route, and they work because that instance
   has anonymous access and allow_embedding turned on. If the team ever closes
   anonymous access these panels will go blank; that is the day GS_GRAFANA_TOKEN
   and a backend proxy earn their keep.

   Panel ids come from /api/config, so changing which panels are on the wall is
   an .env edit rather than a code change.

   THE TIME WINDOW is a per-screen choice, not station config. core/prefs.js
   owns the value and its precedence (page address, then this browser's saved
   choice, then the station default from /api/config). This file only shows it
   and asks for changes. Three controls are bound to that one value:
     - the select in the Grafana heading, next to "open full";
     - the header's ⚙ Display settings popover;
     - the Display block at the foot of the Station Schedule's ⚙ popover,
       which is where an operator already looks for "the settings".
   A change rewrites each iframe's src IN PLACE: no rebuild, so the strip does
   not jump. A frame whose URL would not change is never touched, because
   assigning the same src still reloads it. The rewrite waits a quarter of a
   second, so arrowing through the choices does not fire a reload per key at a
   Grafana server the team shares. Every control is updated in place too, never
   rebuilt. schedule.js closes its ⚙ popover on any click whose target is not
   inside the popover, and a button replaced mid-click is no longer inside
   anything.

   THE THEME. Grafana is cross-origin, so its panels cannot take our tokens;
   what they can take is Grafana's own theme parameter. Each frame asks for
   theme=light under the daylight theme and theme=dark under every other
   (prefs.js grafanaThemeFor). On "themechange" the frames are rewritten
   through the same debounced, compare-before-assign path as the window, and
   only when the light/dark side actually flips: space, night and high
   contrast are all dark, and moving between them reloads nothing. (Night
   also runs the tiles through a red filter, in CSS: css/layout.css.)
   The "open full" link is not a frame: under space it sends no theme at
   all, byte for byte the live console's link, so Grafana opens in the
   viewer's own preference; daylight asks for light, night and high contrast
   for dark (prefs.js grafanaLinkThemeFor). It is a plain href, so it is
   rewritten at once on every theme change, space <-> night included. */

import { store } from '../core/store.js';
import {
  RANGE_PRESETS, RANGE_URL_PARAM, THEME_EVENT, normalizeRange, rangeLabel, describeRange,
  refreshFor, initGrafanaRange, safeLocalStorage, grafanaThemeFor, grafanaLinkThemeFor,
} from '../core/prefs.js';
import { mountDisplayPopover } from './display.js';
import { currentTheme } from './theme.js';

const $ = (id) => document.getElementById(id);

/* Long enough to absorb a run of arrow-key presses, short enough to feel
   immediate after a click. */
const FRAME_SYNC_MS = 250;

const INVALID_MSG = '⚠ Not a Grafana window. Use a number and m, h, d, w, M or y, up to 10 years, e.g. 12h (M is months, m is minutes).';

/** The URL one embedded panel loads. Pure, so it is unit tested. `theme` is
    Grafana's own: 'light', or 'dark' for anything else. */
export function panelUrl(cfg, panelId, range, theme = 'dark') {
  const params = new URLSearchParams({
    orgId: '1',
    panelId: String(panelId),
    from: range,
    to: 'now',
    theme: theme === 'light' ? 'light' : 'dark',
    refresh: refreshFor(range) || '1m',
  });
  // Their panels are parameterised; DS_INFLUXDB in particular selects the
  // datasource, and a panel loaded without it renders empty.
  for (const [name, value] of Object.entries(cfg.vars || {})) {
    params.set(`var-${name}`, value);
  }
  const url = new URL(`${cfg.base}/d-solo/${cfg.uid}/${cfg.slug}`);
  url.search = params.toString();
  return url.toString();
}

/** The "open full" link: the whole dashboard over the same window, and in
    Grafana's `theme` when one is given. Without one it is exactly the live
    console's link (06a5a33), which is what space sends. Its own refresh is
    left to the dashboard. */
export function dashboardUrl(cfg, range, theme) {
  const url = `${cfg.base}/d/${cfg.uid}/${cfg.slug}?orgId=1&from=${encodeURIComponent(range)}&to=now&kiosk`;
  if (theme === undefined) return url;
  return `${url}&theme=${theme === 'light' ? 'light' : 'dark'}`;
}

/** The status line under the settings control. Says what is showing, and
    where the choice lives: it is never on the server. */
export function statusText({ value, source, stationDefault, pinned }) {
  const showing = `Showing ${describeRange(value)}`;
  const station = `station default ${rangeLabel(stationDefault)}`;
  switch (source) {
    case 'url':
      return `${showing} · pinned by this page's address (?${RANGE_URL_PARAM}=${value.slice(4)})`;
    case 'session':
      return pinned
        ? `${showing} until reload · the page address pins ${rangeLabel(pinned)}`
        : `${showing} until reload · this browser would not save it · ${station}`;
    case 'saved':
      return `${showing} · applies now · saved in this browser only · ${station}`;
    default:
      return `${showing} · the station default · a choice here is saved in this browser only`;
  }
}

/** Point every embedded panel at `range` in Grafana's `theme`. Returns how
    many frames reloaded: only those whose URL actually changes. */
export function syncFrames(strip, cfg, range, theme = 'dark') {
  let reloaded = 0;
  for (const frame of strip.querySelectorAll('iframe')) {
    const panelId = frame.dataset.panelId;
    if (panelId === undefined) continue;
    const next = panelUrl(cfg, panelId, range, theme);
    frame.title = frameTitle(panelId, range);
    if (frame.getAttribute('src') !== next) {
      frame.src = next;
      reloaded += 1;
    }
  }
  return reloaded;
}

function frameTitle(panelId, range) {
  return `Grafana panel ${panelId}, ${describeRange(range)}`;
}

export function mountGrafana() {
  const cfg = store.config?.grafana;
  const strip = $('graf-strip');
  const open = $('graf-open');
  if (!cfg || !strip) return;

  if (normalizeRange(cfg.range) === null) {
    console.warn(`[grafana] station default range "${cfg.range}" is not a now-N window of at most 10 years; using now-6h`);
  }
  const pref = initGrafanaRange({
    search: globalThis.location?.search ?? '',
    storage: safeLocalStorage(globalThis),
    serverDefault: cfg.range,
  });
  if (pref.ignoredQuery !== null) {
    console.warn(`[grafana] ignoring ?${RANGE_URL_PARAM}=${pref.ignoredQuery}: not a Grafana window such as 24h or now-24h, at most 10 years`);
  }

  // The theme on screen now: theme-boot.js set it before any of this ran, so
  // the frames load in the right light/dark the first time. The link takes
  // its own reading of it (none under space).
  let grafTheme = grafanaThemeFor(currentTheme());
  let linkTheme = grafanaLinkThemeFor(currentTheme());
  const paintOpen = () => {
    if (open) open.href = dashboardUrl(cfg, pref.value, linkTheme);
  };

  strip.replaceChildren();
  for (const panelId of cfg.panels) {
    const frame = document.createElement('iframe');
    frame.dataset.panelId = String(panelId);
    frame.src = panelUrl(cfg, panelId, pref.value, grafTheme);
    frame.loading = 'lazy';
    frame.referrerPolicy = 'no-referrer';
    frame.title = frameTitle(panelId, pref.value);

    // Wrapped so .graf-cell::after can cover Grafana's own branding badge.
    // The iframe is cross-origin, so that mask is the only way to reach it.
    const cell = document.createElement('div');
    cell.className = 'graf-cell';
    cell.appendChild(frame);
    strip.appendChild(cell);
  }
  paintOpen();

  // Hidden in the markup, so a station without Grafana shows none of this.
  const views = [
    mountHeadingSelect($('graf-range'), pref),
    mountRangeBlock($('display-range-host'), 'display-range', pref),
    mountRangeBlock($('sched-range-host'), 'sched-range', pref),
  ].filter(Boolean);
  const schedBlock = $('graf-range-settings');
  if (schedBlock) schedBlock.hidden = false;
  const rangeTip = $('display-range-tip');
  if (rangeTip) rangeTip.hidden = false;
  mountDisplayPopover();

  // One debounced rewrite for both the window and the theme: arrowing
  // through either costs at most one reload per frame, and none at all when
  // the URL ends up where it started.
  let syncTimer = null;
  const scheduleSync = () => {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => syncFrames(strip, cfg, pref.value, grafTheme), FRAME_SYNC_MS);
  };
  pref.onChange(() => {
    paintOpen();
    for (const view of views) view.paint();
    scheduleSync();
  });
  // The theme changed (js/panels/theme.js). The link follows every change at
  // once. For the frames only the light/dark side matters; inside one side
  // nothing is scheduled at all, so night <-> space never touches a frame.
  document.addEventListener?.(THEME_EVENT, (ev) => {
    const theme = ev?.detail?.theme ?? currentTheme();
    linkTheme = grafanaLinkThemeFor(theme);
    paintOpen();
    const next = grafanaThemeFor(theme);
    if (next === grafTheme) return;
    grafTheme = next;
    scheduleSync();
  });
  // Another tab of this dashboard on the same screen changed the window.
  globalThis.addEventListener?.('storage', (ev) => pref.handleStorageEvent(ev));

  for (const view of views) view.paint();
}

/* --- controls ------------------------------------------------------------ */

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  for (const child of children) node.append(child);
  return node;
}

function presetOption(value) {
  const option = el('option', { value, title: describeRange(value) }, rangeLabel(value));
  option.value = value;
  return option;
}

/* The heading shortcut. A native select because its list escapes .fpanel's
   overflow:hidden, where a custom listbox would be clipped. */
function mountHeadingSelect(select, pref) {
  if (!select) return null;
  for (const value of RANGE_PRESETS) select.append(presetOption(value));
  // A window outside the presets (custom field, page address, an unusual
  // station default) gets one extra option at the end, while it is current.
  let extra = null;

  select.addEventListener('change', () => {
    if (pref.set(select.value) === 'invalid') paint();
  });
  select.hidden = false;

  function paint() {
    const value = pref.value;
    if (RANGE_PRESETS.includes(value)) {
      if (extra) { extra.remove(); extra = null; }
    } else if (extra) {
      extra.value = value;
      extra.textContent = rangeLabel(value);
      extra.setAttribute('title', describeRange(value));
    } else {
      extra = presetOption(value);
      select.append(extra);
    }
    select.value = value;
    select.title = `Grafana window: ${describeRange(value)}`
      + (pref.source === 'url' ? ' (pinned by the page address)' : ' (this browser)');
  }
  return { paint };
}

/* The settings block: a radio group of presets, a custom now-N field, a
   status line and RESET. Built here rather than written into index.html
   twice, because it appears in two popovers and every id in it must be
   unique. */
function mountRangeBlock(host, prefix, pref) {
  if (!host) return null;

  const label = el('p', { class: 'graf-range-label', id: `${prefix}-label` }, 'Grafana window');
  const seg = el('div', {
    class: 'seg graf-range-seg', role: 'radiogroup', 'aria-labelledby': `${prefix}-label`,
  });
  const buttons = RANGE_PRESETS.map((value) => el('button', {
    type: 'button', role: 'radio', 'aria-checked': 'false', tabindex: '-1',
    'data-range': value, title: describeRange(value),
  }, rangeLabel(value)));
  seg.append(...buttons);

  const customLabel = el('label', { class: 'sr-only', for: `${prefix}-custom` }, 'Custom Grafana window');
  const custom = el('input', {
    id: `${prefix}-custom`, class: 'graf-range-custom', type: 'text',
    placeholder: 'custom: 12h, 3d…', autocomplete: 'off', autocapitalize: 'off',
    spellcheck: 'false', 'aria-describedby': `${prefix}-note`,
  });
  const setBtn = el('button', { class: 'btn graf-range-set', type: 'button' }, 'SET');
  const row = el('div', { class: 'graf-range-custom-row' }, customLabel, custom, setBtn);
  const note = el('p', { class: 'hint graf-range-note', id: `${prefix}-note`, role: 'status' });
  const reset = el('button', { class: 'btn btn-quiet graf-range-reset', type: 'button' }, 'RESET');

  host.replaceChildren(label, seg, row, note, reset);

  /* A rejected custom entry holds the status line until it is withdrawn.
     invalidAt is the window that was showing when it was rejected: once the
     window moves on, by any route (a preset here, the heading select, the
     other block, another tab), paint() withdraws the complaint, so the line
     can never contradict the checked preset. */
  let invalid = false;
  let invalidAt = null;
  const setNote = (text) => { if (note.textContent !== text) note.textContent = text; };
  const clearInvalid = () => {
    invalid = false;
    invalidAt = null;
    custom.removeAttribute('aria-invalid');
  };
  // Picking a preset abandons the rejected entry, even when the preset is the
  // window already showing (pref.set then changes nothing and runs no paint).
  const choose = (value) => {
    const withdrew = invalid;
    if (withdrew) {
      clearInvalid();
      custom.value = '';
    }
    if (pref.set(value) !== 'changed' && withdrew) paint();
  };

  // WAI-ARIA radio group: one tab stop, arrows move AND select, wrapping.
  buttons.forEach((button, i) => {
    button.addEventListener('click', () => choose(button.getAttribute('data-range')));
    button.addEventListener('keydown', (ev) => {
      const n = buttons.length;
      let j;
      switch (ev.key) {
        case 'ArrowLeft': case 'ArrowUp': j = (i - 1 + n) % n; break;
        case 'ArrowRight': case 'ArrowDown': j = (i + 1) % n; break;
        case 'Home': j = 0; break;
        case 'End': j = n - 1; break;
        default: return;
      }
      ev.preventDefault();
      choose(buttons[j].getAttribute('data-range'));
      buttons[j].focus();
    });
  });

  const applyCustom = (fromButton) => {
    if (pref.set(custom.value) === 'invalid') {
      invalid = true;
      invalidAt = pref.value;
      custom.setAttribute('aria-invalid', 'true');
      setNote(INVALID_MSG);
      if (fromButton) custom.focus();
      return;
    }
    clearInvalid();
    custom.value = '';
    paint();
  };
  setBtn.addEventListener('click', () => applyCustom(true));
  custom.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter') return;
    ev.preventDefault();
    applyCustom(false);
  });
  // Editing the field withdraws the complaint about the last attempt.
  custom.addEventListener('input', () => {
    if (!invalid) return;
    clearInvalid();
    paint();
  });
  reset.addEventListener('click', () => {
    clearInvalid();
    custom.value = '';
    pref.reset();
  });

  function paint() {
    const value = pref.value;
    if (invalid && value !== invalidAt) {
      clearInvalid();
      custom.value = '';
    }
    let checked = null;
    for (const button of buttons) {
      const on = button.getAttribute('data-range') === value;
      button.setAttribute('aria-checked', on ? 'true' : 'false');
      button.setAttribute('tabindex', '-1');
      if (on) checked = button;
    }
    // A custom window checks nothing; the group still needs its tab stop.
    (checked || buttons[0]).setAttribute('tabindex', '0');
    if (!invalid) setNote(statusText(pref));
    reset.setAttribute('title', pref.pinned
      ? `Back to the window this page's address pins: ${describeRange(pref.baseline)}`
      : `Forget this browser's choice and follow the station default: ${describeRange(pref.baseline)}`);
  }
  return { paint };
}
