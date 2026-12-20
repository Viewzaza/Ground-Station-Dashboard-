/* Rotator polar plot.

   Zenith at the centre, north up, horizon at the rim — the view an operator
   reads to see where the antenna is against where the satellite is.

   When the rotctld link is down the antenna marker disappears and the plot
   says so, rather than leaving the last known position drawn as though it were
   current. A dashboard that shows a stale pointing position during a pass is
   worse than one that admits it does not know.

   Drawn as a scope face set into the console, in whichever theme is on
   screen: it re-reads its palette on "themechange" and redraws at once. The
   horizon disc is filled with --sunk, a well cut into the card, so the plot
   reads as an instrument
   rather than as lines floating on the card. The horizon ring and the rim ticks
   are --scope-line (at least 3:1 on the well and the card). The inner rings and
   spokes are the quiet --scope-line-soft. Colour roles on this canvas:
     --contact   the satellite in view (with a static glow: it is the live reading)
     --polar-sat-out  the satellite out of view (--ink-4 on space)
     --track     the predicted pass arc
     --observer  the antenna, us
     --ink       N; E/S/W in --ink-3
     --bad       "ROTATOR LINK DOWN" only. Coral here always means a fault.
*/

import { fit, palette, fontStack, onThemeChange } from '../lib/canvas.js';
import { store } from '../core/store.js';
import { deg } from '../core/format.js';

const $ = (id) => document.getElementById(id);

export class PolarPlot {
  constructor(canvas) {
    this.canvas = canvas;
    // The palette and the console's mono stack, read once (and the palette
    // again on a theme change): getComputedStyle per frame would cost a style
    // recalc every tick.
    this.pal = palette();
    this.mono = fontStack('--mono');
    this.track = null;          // [{az, el}] for the current pass
    this.offTheme = onThemeChange(() => this.refreshTheme());
  }

  /** A new theme is on screen: new palette, and repaint now rather than at
      the next 1 Hz tick. draw() repaints every layer, so nothing else holds
      an old colour. */
  refreshTheme() {
    this.pal = palette();
    this.draw();
  }

  setTrack(samples) {
    this.track = samples;
  }

  /** Elevation to radius: 90 deg (zenith) at the centre, 0 at the rim. */
  _rk(el) { return Math.max(0, Math.min(1, (90 - el) / 90)); }

  _xy(az, el, cx, cy, r) {
    const a = ((az - 90) * Math.PI) / 180;    // 0 deg az = up
    const k = this._rk(el) * r;
    return [cx + k * Math.cos(a), cy + k * Math.sin(a)];
  }

  draw() {
    const { ctx, w, h } = fit(this.canvas);
    const cx = w / 2;
    const cy = h / 2;
    const r = Math.min(w, h) / 2 - 12;
    ctx.clearRect(0, 0, w, h);
    if (r <= 10) return;

    // --- the scope face: the horizon disc, a well in the card ---
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = this.pal.panel2;
    ctx.fill();

    // --- rings at 0 / 30 / 60 degrees elevation ---
    ctx.lineWidth = 1;
    for (const el of [0, 30, 60]) {
      ctx.beginPath();
      ctx.arc(cx, cy, this._rk(el) * r, 0, Math.PI * 2);
      ctx.strokeStyle = el === 0 ? this.pal.line : this.pal.lineSoft;
      ctx.stroke();
    }

    // --- cardinal spokes ---
    ctx.strokeStyle = this.pal.lineSoft;
    ctx.beginPath();
    for (let az = 0; az < 360; az += 30) {
      const [x, y] = this._xy(az, 0, cx, cy, r);
      ctx.moveTo(cx, cy); ctx.lineTo(x, y);
    }
    ctx.stroke();

    // --- rim ticks: a compass bezel, drawn inward from the horizon ring ---
    // Every 10 deg a short tick, every 30 deg a long one, so an azimuth can be
    // read off the rim to about 5 deg without a number on it.
    ctx.strokeStyle = this.pal.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let az = 0; az < 360; az += 10) {
      const a = ((az - 90) * Math.PI) / 180;
      const len = az % 30 === 0 ? 7 : 4;
      const c = Math.cos(a);
      const s = Math.sin(a);
      ctx.moveTo(cx + r * c, cy + r * s);
      ctx.lineTo(cx + (r - len) * c, cy + (r - len) * s);
    }
    ctx.stroke();

    // --- labels, after every line so nothing is drawn across them ---
    // Each one gets a 3px halo in the scope-face colour first. That cuts the
    // ring, the north spoke and the long tick away behind the glyph instead of
    // striking it through. Outside the disc the halo is --sunk on the --panel
    // card, which is near enough the same dark not to show.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = this.pal.panel2;

    // Elevation ring labels.
    ctx.font = `9px ${this.mono}`;
    ctx.fillStyle = this.pal.dim;
    for (const el of [30, 60]) {
      const ly = cy - this._rk(el) * r;
      ctx.strokeText(`${el}°`, cx + 2, ly);
      ctx.fillText(`${el}°`, cx + 2, ly);
    }

    // Cardinal letters, sitting on the rim (_rk clamps el -7 to the horizon).
    // N in ink, E/S/W in --ink-3: north is the reference, not an alarm.
    for (const [label, az] of [['N', 0], ['E', 90], ['S', 180], ['W', 270]]) {
      const [x, y] = this._xy(az, -7, cx, cy, r);
      const north = az === 0;
      ctx.font = `${north ? 700 : 600} 10px ${this.mono}`;
      ctx.strokeText(label, x, y);
      ctx.fillStyle = north ? this.pal.text : this.pal.muted;
      ctx.fillText(label, x, y);
    }
    // Back to the defaults, so the antenna triangle keeps its sharp corners.
    ctx.lineWidth = 1;
    ctx.lineJoin = 'miter';

    // --- predicted arc for the current pass ---
    if (this.track?.length) {
      ctx.beginPath();
      let pen = false;
      for (const s of this.track) {
        if (s.el < 0) { pen = false; continue; }
        const [x, y] = this._xy(s.az, s.el, cx, cy, r);
        if (!pen) { ctx.moveTo(x, y); pen = true; } else { ctx.lineTo(x, y); }
      }
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = this.pal.accent2;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // --- live satellite ---
    const pos = store.satpos;
    if (pos && pos.el > -2) {
      const [x, y] = this._xy(pos.az, Math.max(0, pos.el), cx, cy, r);
      const inView = pos.el >= 0;
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      // Out of view it is --polar-sat-out (--ink-4 on space), not data.
      ctx.fillStyle = inView ? this.pal.ok : this.pal.polarSatOut;
      // Only the live reading glows, and only while it is live. The glow is
      // static and is never the signal: the hue and the position already are.
      ctx.save();
      if (inView && this.pal.glow) {
        ctx.shadowColor = this.pal.contact;
        ctx.shadowBlur = 8;
      }
      ctx.fill();
      ctx.restore();
      // Keyline in --scope-halo (--void on the dark themes, white on
      // daylight), so the dot stands off the arc, the rings and the well alike.
      ctx.strokeStyle = this.pal.void;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // --- antenna, when the rotator bridge is connected ---
    const rot = store.rotator;
    if (rot && rot.link === 'up') {
      const [x, y] = this._xy(rot.az_rose, Math.max(0, rot.el), cx, cy, r);
      ctx.beginPath();
      ctx.moveTo(x, y - 6); ctx.lineTo(x - 5, y + 4); ctx.lineTo(x + 5, y + 4);
      ctx.closePath();
      ctx.strokeStyle = this.pal.warn;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else {
      ctx.fillStyle = rot ? this.pal.bad : this.pal.dim;
      ctx.font = `9px ${this.mono}`;
      // r + 8, not r + 6: at +6 the top of this line clipped the foot of the S
      // on the rim. Still inside the 12px margin fit() leaves below the disc.
      ctx.fillText(rot ? 'ROTATOR LINK DOWN' : 'no rotator link', cx, cy + r + 8);
    }
  }
}

export function paintRotatorReadout() {
  const rot = store.rotator;

  if (!rot) {
    $('rot-az').textContent = '—';
    $('rot-el').textContent = '—';
    $('rot-err').textContent = '—';
    $('rot-source').textContent = 'offline';
    return;
  }

  // The raw azimuth is shown first: a reading of 412° means the rotator is
  // wound past north, which matters for cable wrap. The 0-360 value is only a
  // convenience for reading against a compass.
  const wound = rot.wrap && rot.wrap !== 'none';
  $('rot-az').textContent = wound
    ? `${rot.az_raw.toFixed(1)}° (${rot.az_rose.toFixed(1)}°)`
    : deg(rot.az_raw, 1);
  $('rot-az').classList.toggle('wound', !!wound);
  $('rot-az').title = wound
    ? `wound ${rot.wrap === 'cw' ? 'clockwise' : 'anticlockwise'} past north`
    : '';

  $('rot-el').textContent = deg(rot.el, 1);
  $('rot-source').textContent = rot.link === 'up'
    ? `${rot.source} · ${Math.round(rot.latency_ms)} ms`
    : `${rot.source} · LINK ${rot.link.toUpperCase()}`;

  // The pointing error is computed by the backend, against the same schedule
  // the antenna is driven from — not re-derived here from a different source.
  const err = store.pointing;
  const errEl = $('rot-err');
  if (!err) {
    errEl.textContent = '—';
    errEl.className = '';
  } else {
    errEl.textContent = deg(err.total_error_deg, 1);
    // SatNOGS itself tracks with a 4-degree deadband, so anything under about
    // 5 degrees is normal operation, not a fault worth colouring red.
    errEl.className = err.total_error_deg > 5 ? 'err-bad' : '';
  }
}
