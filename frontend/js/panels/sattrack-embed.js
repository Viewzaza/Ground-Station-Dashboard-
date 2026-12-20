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
   (cam=site), over the observer's pin, rather than chasing the satellite.

   The globe also draws the station's saved priority list beside the selected
   satellite: SattrackSlop's also= (L104), up to eight NORAD numbers in list
   order, each in a colour of its own. The embed fetches each one's newest
   element set itself (the same source as sat=: CelesTrak's OMM, then its
   lines, then a mirror) and checks again every ten minutes; the selected
   satellite's set is checked every three hours. A number missing from
   SattrackSlop's catalogue is passed over by the embed.

   The globe keeps one of the embed's reader controls, its + and − buttons
   (ui=zoom), since the wheel scrolls this page rather than the globe. Full
   screen is this page's own button in the panel heading (#globe-full): the
   embed's full-screen button sits at its foot, which panels.css crops off to
   draw the Earth larger, and a double-click inside an iframe never reaches
   this page, so the camera tile's double-click cannot be copied. */

import { store } from '../core/store.js';
import { api } from '../core/api.js';
import { currentTheme } from './theme.js';
import { THEME_EVENT, colorSchemeFor } from '../core/prefs.js';

const EMBED_BASE = 'https://sattrackslop.vercel.app/embed.html';
// The name on the observer's pin in both frames (the embed keeps 24 characters).
const PLACE_LABEL = 'INSTED';

// SattrackSlop's limit for also= (lib/catalogue/also.ts ALSO_MAX), and the
// five-digit numbers it reads there.
const ALSO_MAX = 8;
const ALSO_NORAD_MAX = 99999;
// Sent by schedule.js each time the saved priority list changes (Save, Save
// as, another list chosen, or the list read again as the panel opens).
const PRIORITIES_EVENT = 'gs:priorities-saved';

const FRAMES = [
  { id: 'map-embed',   hint: 'map-hint',   tab: 'map',   label: 'ground track' },
  { id: 'globe-embed', hint: 'globe-hint', tab: 'globe', label: 'orbit' },
];

let norad = null;
let satName = null;
let priorityNorads = [];   // the saved priority list, in its order

/** The priority-list satellites the globe draws with the selected one. */
function alsoNorads() {
  return priorityNorads
    .filter((n) => n !== norad && n > 0 && n <= ALSO_NORAD_MAX)
    .slice(0, ALSO_MAX);
}

function embedUrl(tab) {
  const st = store.config?.station;
  const q = [['sat', String(norad)]];
  // also= right after sat=, as SattrackSlop's own embed builder writes it.
  if (tab !== 'map') for (const n of alsoNorads()) q.push(['also', String(n)]);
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
  q.push(['ui', tab === 'map' ? '' : 'zoom']);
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
    const extra = f.tab === 'map' ? 0 : alsoNorads().length;
    frame.title = `${satName || 'NORAD ' + norad} ${f.label}`
      + (extra ? ` with ${extra} priority-list satellite${extra === 1 ? '' : 's'}` : '')
      + ', SattrackSlop';
    const hint = document.getElementById(f.hint);
    if (hint) {
      hint.textContent = extra
        ? `SattrackSlop · ${extra} from the priority list`
        : 'SattrackSlop';
    }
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
  mountGlobeFullscreen();
  document.addEventListener(THEME_EVENT, paint);
  document.addEventListener(PRIORITIES_EVENT, (e) => setPriorities(e.detail?.entries));
  api.getPriorities()
    .then((resp) => setPriorities(resp?.entries))
    .catch((err) => console.error('[sattrack-embed] priorities', err));
}

/** The globe panel's full-screen button: the frame alone fills the screen,
    with the crop taken off (panels.css, .embed-frame:fullscreen) so the
    embed's foot and its zoom buttons show. Esc, or the button again from
    another window, leaves it. Shown only where the browser allows it. */
function mountGlobeFullscreen() {
  const btn = document.getElementById('globe-full');
  const host = document.getElementById('globe-embed')?.closest('.embed-frame');
  if (!btn || !host || !document.fullscreenEnabled) return;
  btn.hidden = false;
  btn.addEventListener('click', () => {
    if (document.fullscreenElement === host) document.exitFullscreen().catch(() => {});
    else host.requestFullscreen().catch((err) => console.error('[sattrack-embed] full screen', err));
  });
  document.addEventListener('fullscreenchange', () => {
    const on = document.fullscreenElement === host;
    btn.setAttribute('aria-pressed', String(on));
  });
}

/** Take the saved priority list; repaint only when its numbers changed, so
    the globe does not reload for a save that changed weights alone. */
function setPriorities(entries) {
  if (!Array.isArray(entries)) return;
  const next = entries.map((p) => Number(p.norad_cat_id)).filter(Number.isFinite);
  if (next.length === priorityNorads.length && next.every((n, i) => n === priorityNorads[i])) return;
  priorityNorads = next;
  paint();
}

/** Point both frames at a spacecraft. */
export function setEmbedSatellite(nextNorad, name) {
  norad = nextNorad;
  satName = name || null;
  paint();
}
