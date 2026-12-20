/* The header's ⚙ Display settings popover: choices that belong to THIS
   screen (the colour theme, js/panels/theme.js, and the Grafana window,
   js/panels/grafana.js), as opposed to the station settings behind ☰ then ⚙.

   A disclosure, not a modal. The panel follows its button in the DOM, so Tab
   walks straight into it. It is position:fixed and placed from the button's
   box, because .hdr clips its overflow and a fixed box is the one kind that
   escapes that clip (css/settings.css).

   Both theme.js and grafana.js call mountDisplayPopover(): the theme is
   offered on every station, the Grafana window only where Grafana is
   configured, and whichever mounts first reveals the gear. The second call
   finds the popover already wired and does nothing, so no listener is ever
   added twice. */

const $ = (id) => document.getElementById(id);

const wired = new WeakSet();

/** Reveal the gear and wire its popover, once per button. Returns true when
    the popover is (now or already) wired. */
export function mountDisplayPopover() {
  const btn = $('display-settings-toggle');
  const pop = $('display-settings');
  if (!btn || !pop) return false;
  btn.hidden = false;
  if (wired.has(btn)) return true;
  wired.add(btn);

  const place = () => {
    const r = btn.getBoundingClientRect();
    const vw = document.documentElement.clientWidth || globalThis.innerWidth || 0;
    const vh = document.documentElement.clientHeight || globalThis.innerHeight || 0;
    // Right-aligned under the gear, but never off either edge: the CSS width
    // is min(288px, 100vw - 24px), so a 12px margin always fits.
    const w = pop.offsetWidth || 288;
    pop.style.top = `${Math.round(r.bottom + 6)}px`;
    pop.style.right = `${Math.max(12, Math.min(Math.round(vw - r.right), vw - w - 12))}px`;
    // Scrolls inside itself rather than running off a short screen.
    pop.style.maxHeight = `${Math.max(160, Math.round(vh - r.bottom - 18))}px`;
  };
  const open = () => {
    pop.hidden = false;               // first, so place() can measure it
    place();
    btn.setAttribute('aria-expanded', 'true');
    globalThis.addEventListener('resize', place);
    globalThis.addEventListener('scroll', place, { passive: true });
  };
  const close = (refocus) => {
    pop.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    globalThis.removeEventListener('resize', place);
    globalThis.removeEventListener('scroll', place, { passive: true });
    if (refocus) btn.focus();
  };

  btn.addEventListener('click', () => (pop.hidden ? open() : close(false)));
  document.addEventListener('click', (ev) => {
    if (pop.hidden || pop.contains(ev.target) || btn.contains(ev.target)) return;
    close(false);
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || pop.hidden) return;
    const active = document.activeElement;
    close(active === btn || pop.contains(active));
  });
  // Tabbing out of the panel closes it, so it never lingers over the wall.
  // A null relatedTarget is a click on the panel's own padding: stay open.
  pop.addEventListener('focusout', (ev) => {
    const to = ev.relatedTarget;
    if (to && to !== btn && !pop.contains(to)) close(false);
  });
  return true;
}
