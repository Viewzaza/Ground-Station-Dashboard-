/* The colour theme: space (the default wall look), daylight, night, high
   contrast, or Auto (follow system). A choice about THIS screen, kept per
   browser profile like the Grafana window beside it, so every window of one
   profile follows it (the popover's hint says to pin each wall window with
   ?theme=<name>); js/core/prefs.js owns the value and its precedence (page
   address, then the saved choice, then space).

   This file applies it and offers it:
     - applyTheme() sets <html data-theme>, which selects the theme's block in
       css/tokens.css, keeps <meta name="color-scheme"> in step, and
       dispatches ONE "themechange" CustomEvent on document per real change
       (detail: { theme, previous, grafana, scheme }). Re-choosing the theme
       on screen, or Auto landing on the theme already showing, dispatches
       nothing. The polar plot (rotator.js) re-reads its colours on it;
       grafana.js and sattrack-embed.js reload their iframes only when the
       light/dark side flips.
     - mountTheme() resolves the choice, applies it, follows the system while
       the choice is Auto, follows other tabs, and builds the picker in the
       header's ⚙ Display settings popover, above the Grafana window: a
       fieldset of native radios, so the keyboard behaviour (one tab stop,
       arrows move and select) is the browser's own. Choosing applies at once.

   The first paint does not wait for this module: js/theme-boot.js, loaded
   from <head> before the stylesheets, sets data-theme first, so a wall pinned
   to ?theme=daylight never shows a frame of the dark console. By the time
   this runs the attribute is usually already right, and nothing is
   dispatched. */

import {
  THEMES, THEME_CHOICES, THEME_LABELS, THEME_EVENT, THEME_URL_PARAM, DEFAULT_THEME,
  createThemePref, effectiveTheme, grafanaThemeFor, colorSchemeFor, safeLocalStorage,
} from '../core/prefs.js';
import { mountDisplayPopover } from './display.js';

const SYSTEM_LIGHT = '(prefers-color-scheme: light)';

/** The theme on screen now: <html data-theme>, or space when it is unset or
    not one of ours. */
export function currentTheme(doc = globalThis.document) {
  const raw = doc?.documentElement?.getAttribute?.('data-theme');
  return THEMES.includes(raw) ? raw : DEFAULT_THEME;
}

/** Put `theme` on screen. Anything that is not one of THEMES is space.
    Returns true when the look changed (and themechange was dispatched). */
export function applyTheme(theme, doc = globalThis.document) {
  const root = doc?.documentElement;
  if (!root?.setAttribute) return false;
  const next = THEMES.includes(theme) ? theme : DEFAULT_THEME;
  const previous = currentTheme(doc);
  const scheme = colorSchemeFor(next);

  const meta = doc.querySelector?.('meta[name="color-scheme"]');
  if (meta && meta.getAttribute('content') !== scheme) meta.setAttribute('content', scheme);
  if (root.getAttribute('data-theme') !== next) root.setAttribute('data-theme', next);
  if (previous === next) return false;

  doc.dispatchEvent?.(new CustomEvent(THEME_EVENT, {
    detail: { theme: next, previous, grafana: grafanaThemeFor(next), scheme },
  }));
  return true;
}

/** The status line under the picker: what is showing, and where the choice
    lives. It is never on the server. */
export function themeStatusText({ choice, source, pinned }, theme) {
  const showing = choice === 'auto'
    ? `Auto: showing ${THEME_LABELS[theme]}, as the system asks`
    : `Showing ${THEME_LABELS[choice]}`;
  switch (source) {
    case 'url':
      return `${showing} · pinned by this page's address (?${THEME_URL_PARAM}=${pinned})`;
    case 'session':
      return pinned
        ? `${showing} until reload · the page address pins ${THEME_LABELS[pinned]}`
        : `${showing} until reload · this browser would not save it`;
    case 'saved':
      return `${showing} · saved in this browser only`;
    default:
      return `${showing} · the default · a choice here is saved in this browser only`;
  }
}

/** Resolve, apply and offer the theme. Safe to call before /api/config: it
    needs nothing from the backend, so the picker works while the station is
    unreachable. Returns { pref, theme } or null without a document. */
export function mountTheme({ win = globalThis, doc = globalThis.document } = {}) {
  if (!doc) return null;
  const pref = createThemePref({
    search: win.location?.search ?? '',
    storage: safeLocalStorage(win),
  });
  if (pref.ignoredQuery !== null) {
    console.warn(`[theme] ignoring ?${THEME_URL_PARAM}=${pref.ignoredQuery}: not one of ${THEMES.join(', ')} (spelled exactly so)`);
  }

  let system = null;
  try {
    system = win.matchMedia?.(SYSTEM_LIGHT) ?? null;
  } catch {
    system = null;
  }
  const sync = () => applyTheme(effectiveTheme(pref.choice, Boolean(system?.matches)), doc);
  const picker = mountPicker(doc, doc.getElementById('display-theme-host'), pref);

  pref.onChange(() => {
    sync();
    picker?.paint();
  });
  // The system's light/dark changed: Auto follows; a fixed choice does not.
  const onSystem = () => {
    if (pref.choice !== 'auto') return;
    sync();
    picker?.paint();
  };
  if (typeof system?.addEventListener === 'function') system.addEventListener('change', onSystem);
  else if (typeof system?.addListener === 'function') system.addListener(onSystem);   // Safari before 14
  // Another tab of this dashboard on the same screen chose a theme.
  win.addEventListener?.('storage', (ev) => pref.handleStorageEvent(ev));

  sync();
  picker?.paint();
  mountDisplayPopover();
  return { pref, get theme() { return currentTheme(doc); } };
}

/* --- the picker ------------------------------------------------------------ */

function el(doc, tag, attrs = {}, ...children) {
  const node = doc.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  for (const child of children) node.append(child);
  return node;
}

/* A swatch paints with its own theme's tokens: tokens.css gives every theme
   block a .theme-swatch[data-theme] selector as well as its :root one. Auto
   shows the two it moves between.

   Every swatch but night's sits in a .theme-swatch-frame. Under the night
   theme the frame takes night's --raster-filter (settings.css), so the
   white card of Daylight and the cyan and magenta of Space and High
   contrast reach the screen as dim red, like the pictures: night lets no
   blue or white light through, not even in a preview. The filter has to be
   on the frame: on the swatch, var(--raster-filter) would be that swatch's
   own theme's value, `none`. The labels still say which is which. */
function swatch(doc, choice) {
  const one = (theme) => el(doc, 'span', { class: 'theme-swatch', 'data-theme': theme, 'aria-hidden': 'true' },
    el(doc, 'span', { class: 'theme-swatch-ink' }, 'Aa'));
  const frame = (child) => el(doc, 'span', { class: 'theme-swatch-frame', 'aria-hidden': 'true' }, child);
  if (choice === 'night') return one(choice);
  if (choice !== 'auto') return frame(one(choice));
  return frame(el(doc, 'span', { class: 'theme-swatch-pair', 'aria-hidden': 'true' }, one('daylight'), one('space')));
}

function mountPicker(doc, host, pref) {
  if (!host) return null;
  const noteId = 'display-theme-note';
  const fieldset = el(doc, 'fieldset', { class: 'theme-pick', 'aria-describedby': noteId },
    el(doc, 'legend', { class: 'theme-pick-label' }, 'Theme'));
  const radios = THEME_CHOICES.map((choice) => {
    const input = el(doc, 'input', {
      type: 'radio', name: 'display-theme', value: choice, id: `display-theme-${choice}`,
    });
    input.value = choice;
    input.addEventListener('change', () => {
      if (input.checked) pref.set(choice);
    });
    fieldset.append(el(doc, 'label', { class: 'theme-opt', for: `display-theme-${choice}` },
      input, swatch(doc, choice), el(doc, 'span', { class: 'theme-opt-name' }, THEME_LABELS[choice])));
    return input;
  });
  const note = el(doc, 'p', { class: 'hint theme-note', id: noteId, role: 'status' });
  host.replaceChildren(fieldset, note);

  function paint() {
    for (const input of radios) input.checked = input.value === pref.choice;
    const text = themeStatusText(pref, currentTheme(doc));
    if (note.textContent !== text) note.textContent = text;
  }
  return { paint };
}
