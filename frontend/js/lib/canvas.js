/* Canvas helpers. `fit` and `niceStep` are carried over unchanged from the
   previous dashboard in this repo — they were already correct. */

import { THEME_EVENT } from '../core/prefs.js';

/** Call `fn` whenever the theme changes (js/panels/theme.js dispatches
    "themechange" on document, once per real change). Every canvas caches its
    palette rather than calling getComputedStyle per frame, so this is the
    one moment it must read the tokens again. Returns the unsubscribe
    function. */
export function onThemeChange(fn) {
  const doc = globalThis.document;
  if (!doc?.addEventListener) return () => {};
  doc.addEventListener(THEME_EVENT, fn);
  return () => doc.removeEventListener(THEME_EVENT, fn);
}

export function fit(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const r = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(r.width));
  const h = Math.max(1, Math.round(r.height));
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

export function niceStep(span, targetTicks) {
  const raw = span / Math.max(1, targetTicks);
  const mag = Math.pow(10, Math.floor(Math.log10(raw || 1)));
  const norm = raw / mag;
  const step = norm > 5 ? 10 : norm > 2 ? 5 : norm > 1 ? 2 : 1;
  return step * mag;
}

/** Read the palette out of CSS so canvas drawing follows the theme tokens.

    The canvas this serves is the rotator polar plot (the ground track and
    the globe are SattrackSlop embeds now). It is a scope set into the
    console, not a picture pasted onto a card: it fills its horizon disc with
    `--sunk`, a well cut into the card. Every value here has to read on that
    ground and on the card, in every theme (frontend/tests/a11y-contrast.test.mjs). The
    fallbacks equal the space tokens, so a page whose tokens.css failed to load
    still draws the default scope.

    The result is a snapshot of the theme on screen. Callers cache it, and
    take a fresh one on onThemeChange().

    The keys are the names rotator.js already asks for. Several of
    those names no longer describe what they carry, so each is commented with
    what it actually draws. Everything that is data resolves to one of the three
    hues; everything else is ink, a scope line or a ground.

    `line` and `lineSoft` carry the scope-line tokens, not the card rules. The
    polar horizon ring is READ, so it clears 3:1 on the card and the well. The
    card's `--rule` hairline is about 1.4:1 and would vanish there. The inner
    elevation rings and the spokes are texture and stay quiet. */
export function palette() {
  const css = getComputedStyle(document.documentElement);
  const v = (name, fallback) => css.getPropertyValue(name).trim() || fallback;

  // The three data hues, same three as the rest of the page.
  const track    = v('--track', '#33e4ff');     // the path: where it runs
  const contact  = v('--contact', '#ffc23d');   // happening now: the satellite
  const observer = v('--observer', '#ff52a3');  // us: the station and its antenna

  return {
    track,
    contact,
    observer,

    // --- structure and type ---
    // A stylesheet that predates the scope tokens still gives a rule, not nothing.
    line:     v('--scope-line', v('--rule', '#45708f')),            // the 0 deg horizon ring; rim ticks
    lineSoft: v('--scope-line-soft', v('--rule-soft', '#1d3552')),  // elevation rings, spokes
    muted:    v('--ink-3', '#9bb0c7'),      // E/S/W
    dim:      v('--ink-4', '#7a8fa8'),      // ring labels, "no rotator link"
    text:     v('--ink', '#e1eaf5'),        // polar N
    panel2:   v('--sunk', '#060c19'),       // the polar plot's scope face
    // Keylines round markers and halos behind labels: the colour furthest
    // from --ink. --void on the dark themes, white on daylight, where a dark
    // halo behind dark text would turn a label into a smudge.
    void:     v('--scope-halo', v('--void', '#01040a')),

    // --- legacy names, mapped onto the three hues ---
    // The predicted pass arc on the polar plot: the path.
    accent2: track,
    // The satellite while it is in view, on the polar plot. Not --ok: a
    // satellite in view is "happening now", not "healthy".
    ok: contact,
    // Where the antenna is actually pointing. Named `warn`, but it is us, so it
    // takes the observer hue — and it has to differ from the satellite dot
    // beside it, since the gap between the two is what the polar plot is read
    // for. On --warn (orange) it would sit next to the amber satellite as two
    // near-identical warm dots.
    warn: observer,
    // The satellite while it is NOT in view, on the polar plot. Neutral rather
    // than a data hue: on `track` the dot would vanish into the line it sits
    // on, and on `contact` it would no longer be distinguishable from being in
    // view. --polar-sat-out is --ink-4 on space; a theme may draw it dimmer,
    // since it is a mark and not text (night: a dim brown).
    polarSatOut: v('--polar-sat-out', v('--ink-4', '#7a8fa8')),
    // "ROTATOR LINK DOWN", and nothing else. The polar N used to be drawn in
    // this, which spent the fault colour on a compass letter. N is ink now, so
    // coral on a canvas only ever means something is wrong.
    bad: v('--bad', '#ff4458'),

    // Whether this theme glows at all. The canvas's static halos (the in-view
    // satellite) follow the CSS glows: daylight, night and
    // high contrast write their glow tokens as `0 0 0 transparent`, and a
    // canvas halo there would be the one soft thing on the page.
    glow: !/transparent/.test(v('--glow-contact', '0 0 14px rgba(255, 194, 61, .45)')),
  };
}

/** A font-family stack from a CSS token, for canvas text.

    `ctx.font` takes the CSS `font` shorthand, so a token such as `--mono`
    ("Cascadia Mono", "SF Mono", ... monospace) can be used as-is once its line
    breaks are collapsed. Read once per panel, never per frame. The
    fallback is a generic family, so a missing token still draws text. */
export function fontStack(name, fallback = 'monospace') {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name);
  return raw.replace(/\s+/g, ' ').trim() || fallback;
}
