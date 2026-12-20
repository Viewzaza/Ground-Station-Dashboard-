/* Ground track and orbit, drawn by SattrackSlop's embed
   (https://github.com/ColaBear101/SattrackSlop, embed.html on Vercel).

   Both panels are an <iframe> onto
   https://sattrackslop.vercel.app/embed.html, which allows framing from any
   site (frame-ancestors *). The embed propagates the element set itself and
   keeps nothing in this browser.

   The address follows the dashboard: the selected NORAD number (sat=), the
   station from /api/config as the observer (site=, place=, zone=) and the
   theme (theme=light for daylight, dark otherwise). The src is only rewritten
   when one of those changes, so the frames do not reload every tick.

   Both frames are the bare picture (ui= with no words): the panel heading and
   the page header already carry the name and the clock, so the embed's own
   name, clock, key and logos are left off. The globe looks from the station
   (cam=site), over the observer's pin, rather than chasing the satellite. */

import { store } from '../core/store.js';
import { currentTheme } from './theme.js';
import { THEME_EVENT, colorSchemeFor } from '../core/prefs.js';

const EMBED_BASE = 'https://sattrackslop.vercel.app/embed.html';
// The name on the observer's pin in both frames (the embed keeps 24 characters).
const PLACE_LABEL = 'INSTED';

const FRAMES = [
  { id: 'map-embed',   hint: 'map-hint',   tab: 'map',   label: 'ground track' },
  { id: 'globe-embed', hint: 'globe-hint', tab: 'globe', label: 'orbit' },
];

let norad = null;
let satName = null;

function embedUrl(tab) {
  const st = store.config?.station;
  const q = [['sat', String(norad)]];
  if (st && Number.isFinite(st.lat) && Number.isFinite(st.lon)) {
    q.push(['site', st.lat.toFixed(4) + ',' + st.lon.toFixed(4)]);
    q.push(['place', PLACE_LABEL]);
    if (st.timezone) q.push(['zone', st.timezone]);
  }
  if (tab === 'map') q.push(['tab', 'map']);
  else q.push(['cam', 'site']);
  q.push(['layers', 'earth,pin,footprint']);
  q.push(['trail', 'orbit']);
  q.push(['theme', colorSchemeFor(currentTheme())]);
  q.push(['ui', '']);
  return EMBED_BASE + '?' +
    q.map(([k, v]) => k + '=' + encodeURIComponent(v).replace(/%2C/g, ',')).join('&');
}

function paint() {
  if (norad == null) return;
  for (const f of FRAMES) {
    const frame = document.getElementById(f.id);
    if (!frame) continue;
    const src = embedUrl(f.tab);
    if (frame.getAttribute('src') !== src) frame.setAttribute('src', src);
    frame.title = `${satName || 'NORAD ' + norad} ${f.label}, SattrackSlop`;
    const hint = document.getElementById(f.hint);
    if (hint) hint.textContent = 'SattrackSlop';
  }
}

/** Wire the frames. The globe is gated by config features.globe3d and left
    off phone-width screens. */
export function mountSattrackEmbeds() {
  const wantGlobe = store.config?.features?.globe3d !== false && window.innerWidth > 1000;
  if (!wantGlobe) {
    const g = document.getElementById('globe-embed');
    if (g) (g.closest('.embed-frame') || g).remove();
  }
  document.addEventListener(THEME_EVENT, paint);
}

/** Point both frames at a spacecraft. */
export function setEmbedSatellite(nextNorad, name) {
  norad = nextNorad;
  satName = name || null;
  paint();
}
