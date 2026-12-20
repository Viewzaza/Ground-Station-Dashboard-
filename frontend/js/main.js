/* Boot.

   Order matters: config first (the whole UI is driven by it), then the cameras,
   because they are the operator's primary view and should appear before the
   slower orbit work finishes.

   The render loop runs at 1 Hz, not per animation frame. Nothing on this
   display changes faster than that, and a wall panel runs for months. */

import { api } from './core/api.js';
import { ws } from './core/ws.js';
import { store, set, setStatus } from './core/store.js';
import { Orbit } from './lib/orbit.js';
import { mountSattrackEmbeds, setEmbedSatellite } from './panels/sattrack-embed.js?v=20261220-globe-prio';
import { PolarPlot, paintRotatorReadout } from './panels/rotator.js';
import { mountCameras } from './panels/cameras.js';
import { mountHeader } from './panels/header.js';
import { mountSatSelect } from './panels/satselect.js?v=20261221-satnogs';
import { mountPasses } from './panels/passes.js';
import { mountGrafana } from './panels/grafana.js';
import { mountSatnogs } from './panels/satnogs.js';
import { mountControl, tickControl } from './panels/control.js';
import { mountRadio } from './panels/radio.js';
import { mountTelemetry } from './panels/telemetry.js';
// ?v= on this import too: Caddy sends no Cache-Control, so a browser can keep
// serving an old schedule.js after main.js itself was re-fetched.
import { mountSchedule } from './panels/schedule.js?v=20261221-satnogs';
import { mountTheme } from './panels/theme.js';

let orbit = null;
let polar = null;

async function boot() {
  // --- theme -------------------------------------------------------------
  // Before config, because it needs nothing from the backend: the picker
  // under ⚙ works even while the station is unreachable. theme-boot.js
  // already put the right theme on screen; this wires the picker, Auto and
  // other tabs to it.
  mountTheme();

  // --- config ------------------------------------------------------------
  try {
    set('config', await api.config());
    setStatus('api', 'ok');
  } catch (err) {
    console.error('[boot] backend unreachable:', err);
    setStatus('api', 'down', String(err));
    return;
  }

  // The live link carries rotator position, pointing error and status.
  ws.connect();

  mountHeader();
  mountGrafana();
  mountPasses();
  mountSatnogs();
  mountControl();
  mountRadio();
  mountTelemetry();
  mountSchedule();

  // Cameras first — they are why the operator is looking at this screen.
  mountCameras();

  polar = new PolarPlot(document.getElementById('polar'));

  // Ground track and orbit are SattrackSlop's embed (two iframes).
  mountSattrackEmbeds();

  await mountSatSelect(selectSatellite);
  await selectSatellite(store.config.default_norad);

  // --- loops -------------------------------------------------------------
  setInterval(tick, 1000);
  setInterval(refreshPass, 60_000);
  window.addEventListener('resize', debounce(() => {
    polar?.draw();
  }, 150));
  tick();
}

async function selectSatellite(norad) {
  // The embeds fetch their own element sets, so point them first: a failed
  // TLE request here still leaves the ground track and orbit on screen.
  setEmbedSatellite(norad);
  try {
    const tle = await api.tle(norad);
    set('tle', tle);
    set('satellite', { norad, name: tle.name });
    setEmbedSatellite(norad, tle.name);
    setStatus('tle', tle.state === 'stale' ? 'down'
                   : tle.state === 'aging' ? 'degraded' : 'ok');

    orbit = new Orbit(
      { tle1: tle.tle1, tle2: tle.tle2, name: tle.name, norad },
      store.config.station,
    );
    await refreshPass();
    tick();
  } catch (err) {
    console.error('[select]', err);
    setStatus('tle', 'down', String(err));
  }
}

async function refreshPass() {
  const norad = store.satellite?.norad;
  if (!norad) return;
  try {
    const next = await api.nextPass(norad);
    set('nextPass', next);
    if (next) {
      const track = await api.passTrack(next.pass_id);
      polar?.setTrack(track.samples);
    } else {
      polar?.setTrack(null);
    }
  } catch (err) {
    console.warn('[passes]', err);
  }
}

function tick() {
  if (orbit) {
    const downlink = store.satellite?.norad === 67683 ? 400_630_000 : null;
    const sample = orbit.sample(new Date(), downlink);
    if (sample) set('satpos', sample);
  }
  polar?.draw();
  paintRotatorReadout();
  tickControl();
}

function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

boot();
