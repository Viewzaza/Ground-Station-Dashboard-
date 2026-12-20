/* Display preferences: settings that belong to a SCREEN, not to the station.
   Two of them, both under the header's ⚙ Display settings: the Grafana time
   window (here first) and the colour theme (at the foot of this file).

   The Grafana time window: how far back the embedded panels
   look. A wall display read from across the room may want a day; a laptop at
   the desk during a pass may want the last hour. That is a property of the
   screen, so it is not station config. It could not be in any case: the
   backend's config route refuses unknown keys, so nothing here is ever sent
   to it. This module is the one source of truth for the value. Every control
   that shows it (the select in the Grafana heading, the header's Display
   settings popover, the Display block in the schedule's ⚙ popover) reads and
   writes the single object that initGrafanaRange() creates.

   Precedence, highest first:
     1. ?grafana_range=<value> in the page address. This pins a kiosk or wall
        display by its URL. It accepts '24h' or 'now-24h'; anything else is
        ignored with a console warning. A pinned page never writes the saved
        preference and ignores other tabs' changes. A change made on it lasts
        until reload; that is what pinned means.
     2. The value saved on this screen: localStorage 'gs.grafana.range'.
     3. The station default from /api/config grafana.range (GS_GRAFANA_RANGE
        in the backend .env; now-6h today).
   Choosing the station default clears the saved key rather than storing a copy
   of it, so a later change to the .env default reaches every screen that never
   chose a window of its own.

   localStorage can throw: a private window, a kiosk policy that blocks site
   data, a sandboxed frame. Every read and write is wrapped. A blocked storage
   leaves the setting working for this page view only, and the status line
   says so; the page itself never breaks.

   Grafana's relative units are CASE-SENSITIVE: m is minutes and M is months.
   Nothing here ever changes the case of a value.

   No DOM in this file: everything is unit tested under node
   (frontend/tests/grafana-range.test.mjs, theme-prefs.test.mjs). */

export const RANGE_STORAGE_KEY = 'gs.grafana.range';
export const RANGE_URL_PARAM = 'grafana_range';
/* Used only when the server's own default is missing or unreadable. */
export const FALLBACK_RANGE = 'now-6h';

/* The choices the controls offer, shortest first. Any other valid now-N value
   can still be set: the custom field, the URL, or a server default outside
   this list. */
export const RANGE_PRESETS = Object.freeze([
  'now-15m', 'now-1h', 'now-3h', 'now-6h', 'now-12h',
  'now-24h', 'now-2d', 'now-7d', 'now-30d',
]);

/* now-<1..9999><unit>. No leading zero, no zero, no spaces inside, no case
   folding. */
const RANGE_RE = /^now-([1-9]\d{0,3})([mhdwMy])$/;

const UNIT_SECONDS = { m: 60, h: 3600, d: 86400, w: 604800, M: 2592000, y: 31536000 };

/* The longest window accepted: 10 years (now-10y, now-120M, now-3650d). The
   grammar alone would take now-9999y, a window that starts before any instant
   the team's InfluxDB datasource can store (int64 nanoseconds reach back only
   to 1677), so a wall pinned to it would refresh a query that cannot run. A
   longer value is invalid like any other: a URL pin falls through with its
   console warning, and the custom field says why. */
export const MAX_RANGE_SECONDS = 10 * UNIT_SECONDS.y;
const UNIT_LABEL   = { m: 'MIN', h: 'H', d: 'D', w: 'W', M: 'MO', y: 'Y' };
const UNIT_WORD    = { m: 'minute', h: 'hour', d: 'day', w: 'week', M: 'month', y: 'year' };

/** 'now-6h' | '6h' | ' now-6h ' -> 'now-6h'. Anything else ('6H', 'now-0h',
    'now-6h; x', '', null, a number, anything over MAX_RANGE_SECONDS such as
    'now-11y') -> null. */
export function normalizeRange(input) {
  if (typeof input !== 'string') return null;
  const s = input.trim();
  const v = s.startsWith('now-') ? s : `now-${s}`;
  const m = RANGE_RE.exec(v);
  if (!m) return null;
  return Number(m[1]) * UNIT_SECONDS[m[2]] <= MAX_RANGE_SECONDS ? v : null;
}

function parts(value) {
  const v = normalizeRange(value);
  if (!v) return null;
  const m = RANGE_RE.exec(v);
  return { n: Number(m[1]), unit: m[2] };
}

/** Length of the window in seconds; null if the value is not valid. */
export function rangeSeconds(value) {
  const p = parts(value);
  return p ? p.n * UNIT_SECONDS[p.unit] : null;
}

/** Short label for buttons and the heading select: '6H', '15MIN', '3MO'. */
export function rangeLabel(value) {
  const p = parts(value);
  return p ? `${p.n}${UNIT_LABEL[p.unit]}` : '';
}

/** Words for titles and status text: 'last 6 hours', 'last 1 hour'. */
export function describeRange(value) {
  const p = parts(value);
  return p ? `last ${p.n} ${UNIT_WORD[p.unit]}${p.n === 1 ? '' : 's'}` : '';
}

/** Grafana's refresh interval for a window. A longer window moves less per
    minute, so it reloads less often, which also spares the team's Grafana
    server on a wall left running for months.
      up to 6 h  -> 1m
      up to 24 h -> 5m
      longer     -> 15m
    null if the value is not valid. */
export function refreshFor(value) {
  const s = rangeSeconds(value);
  if (s === null) return null;
  if (s <= 6 * 3600) return '1m';
  if (s <= 24 * 3600) return '5m';
  return '15m';
}

/** window.localStorage, or null where touching it throws. */
export function safeLocalStorage(scope = globalThis) {
  try {
    return scope?.localStorage ?? null;
  } catch {
    return null;
  }
}

/** The saved window, normalized; null if missing, invalid or unreadable. */
export function readStoredRange(storage) {
  try {
    return normalizeRange(storage?.getItem(RANGE_STORAGE_KEY) ?? null);
  } catch {
    return null;
  }
}

/** Save a window, or clear the key when value is null. Returns true when the
    storage accepted it. Never throws. */
export function writeStoredRange(storage, value) {
  if (!storage) return false;
  try {
    if (value === null || value === undefined) {
      storage.removeItem(RANGE_STORAGE_KEY);
      return true;
    }
    const v = normalizeRange(value);
    if (!v) return false;
    storage.setItem(RANGE_STORAGE_KEY, v);
    return true;
  } catch {
    return false;
  }
}

/** The raw ?grafana_range= value from a query string, or null if absent. */
export function queryRangeParam(search) {
  try {
    return new URLSearchParams(search || '').get(RANGE_URL_PARAM);
  } catch {
    return null;
  }
}

/** Apply the precedence rules once.
    -> { value, source: 'url' | 'saved' | 'default', pinned, stationDefault,
         ignoredQuery }
    ignoredQuery is the raw URL value when one was given and rejected. */
export function resolveRange({ search = '', storage = null, serverDefault = null } = {}) {
  const stationDefault = normalizeRange(serverDefault) || FALLBACK_RANGE;
  const raw = queryRangeParam(search);
  const pinned = raw === null ? null : normalizeRange(raw);
  const ignoredQuery = raw !== null && !pinned ? raw : null;
  if (pinned) {
    return { value: pinned, source: 'url', pinned, stationDefault, ignoredQuery };
  }
  const saved = readStoredRange(storage);
  if (saved) {
    return { value: saved, source: 'saved', pinned: null, stationDefault, ignoredQuery };
  }
  return { value: stationDefault, source: 'default', pinned: null, stationDefault, ignoredQuery };
}

/* The live preference. Sources after the first resolve:
     'url'     the page address pins this value
     'saved'   saved on this screen
     'default' the station default, nothing saved
     'session' applies to this page view only: either the page is pinned by
               its URL, or the storage refused the write */
export function createRangePref({ search = '', storage = null, serverDefault = null } = {}) {
  const init = resolveRange({ search, storage, serverDefault });
  const state = { value: init.value, source: init.source };
  const listeners = new Set();

  function notify() {
    for (const fn of listeners) {
      try {
        fn(state.value, state.source);
      } catch (err) {
        console.error('[prefs] range listener threw:', err);
      }
    }
  }

  return {
    get value() { return state.value; },
    get source() { return state.source; },
    stationDefault: init.stationDefault,
    pinned: init.pinned,
    ignoredQuery: init.ignoredQuery,
    /** Where RESET goes: the URL pin when there is one, else the station default. */
    baseline: init.pinned || init.stationDefault,

    /** -> 'invalid' | 'unchanged' | 'changed'. Listeners run only on 'changed'. */
    set(next) {
      const v = normalizeRange(next);
      if (!v) return 'invalid';
      if (v === state.value) return 'unchanged';
      let source;
      if (init.pinned) {
        source = v === init.pinned ? 'url' : 'session';
      } else if (v === init.stationDefault) {
        source = writeStoredRange(storage, null) ? 'default' : 'session';
      } else {
        source = writeStoredRange(storage, v) ? 'saved' : 'session';
      }
      state.value = v;
      state.source = source;
      notify();
      return 'changed';
    },

    /** Back to the baseline, clearing the saved key. Listeners always run, so
        a status line that said "saved" is repainted even when the value is
        the same. Returns 'changed' or 'unchanged' (for the value). */
    reset() {
      const before = state.value;
      if (init.pinned) {
        state.source = 'url';
      } else {
        state.source = writeStoredRange(storage, null) ? 'default' : 'session';
      }
      state.value = init.pinned || init.stationDefault;
      notify();
      return state.value === before ? 'unchanged' : 'changed';
    },

    /** Feed window 'storage' events here, so another tab of this dashboard
        changing the window updates this one. A pinned page ignores them. A
        null key means the other tab cleared all of storage. */
    handleStorageEvent(ev) {
      if (init.pinned || !ev) return 'ignored';
      if (ev.key !== null && ev.key !== RANGE_STORAGE_KEY) return 'ignored';
      if (storage && ev.storageArea && ev.storageArea !== storage) return 'ignored';
      const saved = ev.key === null ? null : normalizeRange(ev.newValue);
      const value = saved || init.stationDefault;
      const source = saved ? 'saved' : 'default';
      if (value === state.value && source === state.source) return 'unchanged';
      state.value = value;
      state.source = source;
      notify();
      return 'changed';
    },

    /** Subscribe to changes; returns the unsubscribe function. */
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

/* The one instance, created at boot by mountGrafana() once /api/config has
   said what the station default is. null before that, or when Grafana is not
   configured. */
export let grafanaRange = null;

export function initGrafanaRange(opts) {
  grafanaRange = createRangePref(opts);
  return grafanaRange;
}

/* ═══ the colour theme ═══════════════════════════════════════════════════════

   Also a property of the SCREEN: a wall in a bright room wants daylight, the
   same console on a laptop at the rack during a night pass wants night. Same
   shape as the Grafana window above, highest first:
     1. ?theme=<name> in the page address pins a kiosk or wall display. Only
        space, daylight, night or contrast, spelled exactly so; anything else
        (auto included) is ignored with a console warning and never stored.
        A pinned page never writes the saved choice and ignores other tabs;
        a change made on it lasts until reload.
     2. The choice saved on this screen: localStorage 'gs.theme'. That may be
        'auto' as well, because the picker offers it.
     3. DEFAULT_THEME, space: the live wall look.
   Choosing the default clears the saved key rather than storing a copy.

   'auto' is a choice, not a theme: effectiveTheme() lands it on daylight when
   the system prefers light and on space otherwise. Putting a theme on the
   page (data-theme, color-scheme, the "themechange" event) is DOM work and
   lives in js/panels/theme.js. js/theme-boot.js repeats the precedence in a
   few lines so the first paint is already right
   (frontend/tests/theme-head.test.mjs holds the two to the same answers). */

export const THEME_STORAGE_KEY = 'gs.theme';
export const THEME_URL_PARAM = 'theme';
/* Dispatched on document by js/panels/theme.js when the theme on screen
   changes; detail = { theme, previous, grafana, scheme }. */
export const THEME_EVENT = 'themechange';
export const THEMES = Object.freeze(['space', 'daylight', 'night', 'contrast']);
export const THEME_CHOICES = Object.freeze([...THEMES, 'auto']);
export const DEFAULT_THEME = 'space';
export const THEME_LABELS = Object.freeze({
  space: 'Space',
  daylight: 'Daylight',
  night: 'Night',
  contrast: 'High contrast',
  auto: 'Auto (follow system)',
});

/** A theme the page address may name: one of THEMES exactly, else null. No
    trimming, no case folding, and never 'auto'. */
export function normalizeTheme(input) {
  return typeof input === 'string' && THEMES.includes(input) ? input : null;
}

/** A choice the picker and the saved key may hold: one of THEME_CHOICES
    exactly, else null. */
export function normalizeThemeChoice(input) {
  return typeof input === 'string' && THEME_CHOICES.includes(input) ? input : null;
}

/** The theme a choice puts on screen: 'auto' follows the system. Always one
    of THEMES. */
export function effectiveTheme(choice, prefersLight = false) {
  const c = normalizeThemeChoice(choice);
  if (c === 'auto') return prefersLight ? 'daylight' : 'space';
  return c || DEFAULT_THEME;
}

/** Grafana's own theme parameter for one of ours: daylight is the one light
    theme. */
export function grafanaThemeFor(theme) {
  return theme === 'daylight' ? 'light' : 'dark';
}

/** The theme the "open full" link asks Grafana for, or undefined for none.
    Space sends none, exactly as the live console's link did, so Grafana
    opens in the viewer's own preference; the other themes ask for their
    light or dark side. Anything that is not one of THEMES is shown as space
    (theme.js currentTheme), so it is linked as space too. */
export function grafanaLinkThemeFor(theme) {
  return THEMES.includes(theme) && theme !== DEFAULT_THEME ? grafanaThemeFor(theme) : undefined;
}

/** The CSS color-scheme a theme renders native widgets in. */
export function colorSchemeFor(theme) {
  return theme === 'daylight' ? 'light' : 'dark';
}

/** The saved choice; null if missing, invalid or unreadable. */
export function readStoredTheme(storage) {
  try {
    return normalizeThemeChoice(storage?.getItem(THEME_STORAGE_KEY) ?? null);
  } catch {
    return null;
  }
}

/** Save a choice, or clear the key when value is null. Returns true when the
    storage accepted it. Never throws. */
export function writeStoredTheme(storage, value) {
  if (!storage) return false;
  try {
    if (value === null || value === undefined) {
      storage.removeItem(THEME_STORAGE_KEY);
      return true;
    }
    const v = normalizeThemeChoice(value);
    if (!v) return false;
    storage.setItem(THEME_STORAGE_KEY, v);
    return true;
  } catch {
    return false;
  }
}

/** The raw ?theme= value from a query string, or null if absent. */
export function queryThemeParam(search) {
  try {
    return new URLSearchParams(search || '').get(THEME_URL_PARAM);
  } catch {
    return null;
  }
}

/** Apply the precedence rules once.
    -> { choice, source: 'url' | 'saved' | 'default', pinned, ignoredQuery }
    ignoredQuery is the raw address value when one was given and rejected. */
export function resolveTheme({ search = '', storage = null } = {}) {
  const raw = queryThemeParam(search);
  const pinned = raw === null ? null : normalizeTheme(raw);
  const ignoredQuery = raw !== null && !pinned ? raw : null;
  if (pinned) return { choice: pinned, source: 'url', pinned, ignoredQuery };
  const saved = readStoredTheme(storage);
  if (saved) return { choice: saved, source: 'saved', pinned: null, ignoredQuery };
  return { choice: DEFAULT_THEME, source: 'default', pinned: null, ignoredQuery };
}

/* The live theme choice. Sources as for the Grafana window: 'url', 'saved',
   'default', and 'session' (this page view only: the page is pinned, or the
   storage refused the write). */
export function createThemePref({ search = '', storage = null } = {}) {
  const init = resolveTheme({ search, storage });
  const state = { choice: init.choice, source: init.source };
  const listeners = new Set();

  function notify() {
    for (const fn of listeners) {
      try {
        fn(state.choice, state.source);
      } catch (err) {
        console.error('[prefs] theme listener threw:', err);
      }
    }
  }

  return {
    get choice() { return state.choice; },
    get source() { return state.source; },
    pinned: init.pinned,
    ignoredQuery: init.ignoredQuery,

    /** -> 'invalid' | 'unchanged' | 'changed'. Listeners run only on 'changed'. */
    set(next) {
      const v = normalizeThemeChoice(next);
      if (!v) return 'invalid';
      if (v === state.choice) return 'unchanged';
      let source;
      if (init.pinned) {
        source = v === init.pinned ? 'url' : 'session';
      } else if (v === DEFAULT_THEME) {
        source = writeStoredTheme(storage, null) ? 'default' : 'session';
      } else {
        source = writeStoredTheme(storage, v) ? 'saved' : 'session';
      }
      state.choice = v;
      state.source = source;
      notify();
      return 'changed';
    },

    /** Back to the pin, or to the default with the saved key cleared.
        Listeners always run. Returns 'changed' or 'unchanged'. */
    reset() {
      const before = state.choice;
      if (init.pinned) {
        state.source = 'url';
      } else {
        state.source = writeStoredTheme(storage, null) ? 'default' : 'session';
      }
      state.choice = init.pinned || DEFAULT_THEME;
      notify();
      return state.choice === before ? 'unchanged' : 'changed';
    },

    /** Feed window 'storage' events here, so another tab of this dashboard
        choosing a theme repaints this one. A pinned page ignores them. A null
        key means the other tab cleared all of storage. */
    handleStorageEvent(ev) {
      if (init.pinned || !ev) return 'ignored';
      if (ev.key !== null && ev.key !== THEME_STORAGE_KEY) return 'ignored';
      if (storage && ev.storageArea && ev.storageArea !== storage) return 'ignored';
      const saved = ev.key === null ? null : normalizeThemeChoice(ev.newValue);
      const choice = saved || DEFAULT_THEME;
      const source = saved ? 'saved' : 'default';
      if (choice === state.choice && source === state.source) return 'unchanged';
      state.choice = choice;
      state.source = source;
      notify();
      return 'changed';
    },

    /** Subscribe to changes; returns the unsubscribe function. */
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
