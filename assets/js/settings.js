/*!
 * Roastelle 1.0.0, appearance settings.
 * Runs in <head> before the page paints, so the saved theme, colour preset and motion
 * setting are applied without a flash. main.js updates the same storage key and checks
 * the same lists: only these values are ever applied.
 */
(function () {
  var root = document.documentElement;
  var ALLOWED = { theme: ['light', 'dark'], preset: ['lilac', 'matcha', 'cherry', 'caramel', 'berry', 'mint'], motion: ['on', 'off'] };
  var ok = function (k, v) { return typeof v === 'string' && ALLOWED[k].indexOf(v) > -1; };
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem('roastelle-settings')); } catch (e) { saved = null; }
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) saved = {};
  var url = new URLSearchParams(location.search);
  var preset = ok('preset', url.get('preset')) ? url.get('preset') : (ok('preset', saved.preset) ? saved.preset : null);
  // Pages designed dark (data-theme-page) keep their own theme unless the address asks for one.
  var theme = ok('theme', url.get('theme')) ? url.get('theme') : (!root.hasAttribute('data-theme-page') && ok('theme', saved.theme) ? saved.theme : null);
  if (preset) root.setAttribute('data-preset', preset);
  if (theme) root.setAttribute('data-theme', theme);
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var motion = ok('motion', url.get('motion')) ? url.get('motion') : (ok('motion', saved.motion) ? saved.motion : (reduce ? 'off' : 'on'));
  root.setAttribute('data-motion', motion);
  root.classList.remove('no-js');
})();
