/* The theme, before first paint. Loaded from <head> as a plain blocking
   script ahead of every stylesheet, so a wall pinned to ?theme=daylight never
   paints one frame of the dark console. It sets <html data-theme>, which
   selects the theme's block in css/tokens.css, and keeps
   <meta name="color-scheme"> in step. Nothing else: js/panels/theme.js takes
   over once the modules load (the picker, Auto, other tabs, the console
   warning for a bad ?theme=).

   A separate file rather than an inline script because a
   Content-Security-Policy of script-src 'self' would block an inline one.
   It repeats js/core/prefs.js in a few lines, since a module would run too
   late; frontend/tests/theme-head.test.mjs holds the two to the same answers:
     ?theme= space|daylight|night|contrast, exactly; else the saved choice
     (localStorage gs.theme, which may be auto); else space. Auto follows the
     system: light is daylight, dark is space. */
(function (doc) {
  'use strict';
  var THEME = /^(space|daylight|night|contrast)$/;
  var theme = null;
  var saved = null;
  try { theme = new URLSearchParams(location.search).get('theme'); } catch (e) { theme = null; }
  if (theme === null || !THEME.test(theme)) {
    theme = null;
    try { saved = localStorage.getItem('gs.theme'); } catch (e) { saved = null; }
    if (saved === 'auto') {
      try {
        theme = matchMedia('(prefers-color-scheme: light)').matches ? 'daylight' : 'space';
      } catch (e) { theme = null; }
    } else if (saved !== null && THEME.test(saved)) {
      theme = saved;
    }
  }
  theme = theme || 'space';
  doc.documentElement.setAttribute('data-theme', theme);
  var meta = doc.querySelector('meta[name="color-scheme"]');
  if (meta) meta.setAttribute('content', theme === 'daylight' ? 'light' : 'dark');
}(document));
