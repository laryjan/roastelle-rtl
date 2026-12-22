/*!
 * Roastelle, coffee roastery & café HTML template 1.0.0
 * No libraries. Every feature starts only when its markup is on the page.
 *
 *  1  helpers and settings          12  carousel, slideshow, films
 *  2  header, mega menus            13  flavour wheel, origin map, quiz
 *  3  drawer, search, dialogs       14  countdowns, timer, calculators
 *  4  appearance panel              15  product page, gift cards, wishlist
 *  5  cart (panel, page, checkout)  16  account, tracking, order ahead
 *  6  origin hero (Home 01)         17  forms (PHP handlers, demo forms)
 *  7  filters and sorting           18  lightbox, copy link, FAQ menu
 *  8  subscription builder          19  reveal on scroll
 *  9  tabs                          20  café open status, today rows
 * 10  qty steppers                  21  page transition (pour)
 * 11  toast
 */
(function () {
  'use strict';

  /* ---------------------------------------------------------- 1 helpers */
  var doc = document;
  var root = doc.documentElement;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var STORE = 'roastelle-settings';
  var CART = 'roastelle-cart';
  var CUR = '$';
  // The roastery's time zone: café open status, today rows and the weekly countdowns use it, so every
  // visitor sees the same times wherever they are (form-check.php uses the same zone for date fields).
  var ROASTELLE_TZ = 'America/New_York';
  var rtl = function () { return root.dir === 'rtl'; };
  var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };

  // localStorage with an in-memory copy: when the browser blocks storage or a write fails (quota),
  // the page keeps working for this visit and the memory copy wins over an older saved value.
  // Every other read goes to localStorage, so a page restored with Back or changed in another tab
  // never works on an old copy. Callers always check the shape of what comes back.
  var mem = {};
  var memOnly = {};
  function read(key, fallback) {
    if (memOnly[key]) return mem[key];
    try {
      var v = JSON.parse(localStorage.getItem(key));
      return v === null ? fallback : v;
    } catch (e) {
      return own(mem, key) ? mem[key] : fallback;
    }
  }
  function write(key, value) {
    mem[key] = value;
    try { localStorage.setItem(key, JSON.stringify(value)); delete memOnly[key]; } catch (e) { memOnly[key] = true; }
  }
  function has(key) {
    if (memOnly[key]) return true;
    try { return localStorage.getItem(key) !== null; } catch (e) { return own(mem, key); }
  }
  // a list of short keys (wishlist): strings only, no duplicates, at most 40
  function keyList(key) {
    var v = read(key, []);
    if (!Array.isArray(v)) return [];
    return v.filter(function (x, i) { return typeof x === 'string' && /^[a-z0-9-]{1,40}$/.test(x) && v.indexOf(x) === i; }).slice(0, 40);
  }
  // sessionStorage, the same way (page transition flag)
  var sMem = {};
  function sGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return own(sMem, k) ? sMem[k] : null; } }
  function sSet(k, v) { sMem[k] = v; try { sessionStorage.setItem(k, v); } catch (e) { /* memory copy only */ } }
  function sDel(k) { delete sMem[k]; try { sessionStorage.removeItem(k); } catch (e) { /* memory copy only */ } }

  var reduceMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function motionOn() { return root.getAttribute('data-motion') !== 'off'; }
  // Effects that run on their own (slideshows, films, the ticker) listen for this and stop at once
  // when motion is switched off in the panel or in the system settings.
  function motionChanged() { doc.dispatchEvent(new CustomEvent('roastelle:motion', { detail: { on: motionOn() } })); }
  function onMotion(fn) { doc.addEventListener('roastelle:motion', function (e) { fn(e.detail.on); }); }

  // the date and time now in the roastery's time zone, as plain numbers
  function tzNow() {
    var parts = {};
    var now = new Date();
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: ROASTELLE_TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', weekday: 'short' })
        .formatToParts(now).forEach(function (p) { parts[p.type] = p.value; });
    } catch (e) {
      return { y: now.getFullYear(), mo: now.getMonth() + 1, d: now.getDate(), h: now.getHours(), mi: now.getMinutes(), s: now.getSeconds(), wd: now.getDay() };
    }
    return { y: +parts.year, mo: +parts.month, d: +parts.day, h: +parts.hour % 24, mi: +parts.minute, s: +parts.second,
      wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday) };
  }
  // Date fields: from today up to N years ahead, both in the roastery's time zone. The year is added
  // like PHP's DateTime::modify('+N years') (29 Feb -> 1 Mar). Refreshed when the page is shown
  // again and before every submit, so a page left open over midnight never keeps yesterday.
  function isoDay(dt) {
    var two = function (n) { return (n < 10 ? '0' : '') + n; };
    return dt.getUTCFullYear() + '-' + two(dt.getUTCMonth() + 1) + '-' + two(dt.getUTCDate());
  }
  function dateBounds(input) {
    var years = Number(input.getAttribute('data-date-years')) || 2;
    var t = tzNow();
    var last = new Date(Date.UTC(t.y, t.mo - 1, t.d));
    last.setUTCFullYear(t.y + years);
    input.min = isoDay(new Date(Date.UTC(t.y, t.mo - 1, t.d)));
    input.max = isoDay(last);
  }
  function refreshDates() { $$('input[data-date-years]').forEach(dateBounds); }

  function money(v) {
    var s = (Math.round(v * 100) / 100).toFixed(2);
    return CUR + s.replace(/\.00$/, '');
  }
  function on(el, ev, fn) { if (el) el.addEventListener(ev, fn); }

  // only these values are ever applied or saved (settings.js in <head> checks the same lists)
  var ALLOWED = { theme: ['light', 'dark'], preset: ['lilac', 'matcha', 'cherry', 'caramel', 'berry', 'mint'], motion: ['on', 'off'] };
  function okSetting(k, v) { return own(ALLOWED, k) && ALLOWED[k].indexOf(v) > -1; }
  function settings() {
    var raw = read(STORE, {});
    var clean = {};
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      Object.keys(ALLOWED).forEach(function (k) { if (okSetting(k, raw[k])) clean[k] = raw[k]; });
    }
    return clean;
  }

  function setSetting(name, value) {
    if (!okSetting(name, value)) return;
    var s = settings();
    // a theme switch on a page designed dark changes only that page
    if (!(name === 'theme' && root.hasAttribute('data-theme-page'))) {
      s[name] = value;
      write(STORE, s);
    }
    root.setAttribute('data-' + name, value);
    syncSettings();
    if (name === 'motion') motionChanged();
  }
  // no saved motion choice: follow the system setting, also when it changes while the page is open
  if (reduceMq.addEventListener) {
    reduceMq.addEventListener('change', function () {
      if (!settings().motion) { root.setAttribute('data-motion', reduceMq.matches ? 'off' : 'on'); syncSettings(); motionChanged(); }
    });
  }

  function syncSettings() {
    $$('[data-setting]').forEach(function (input) {
      input.checked = root.getAttribute('data-' + input.getAttribute('data-setting')) === input.value;
    });
    $$('[data-theme-toggle]').forEach(function (b) {
      b.setAttribute('aria-label', root.getAttribute('data-theme') === 'dark' ? 'Light theme' : 'Dark theme');
    });
  }

  /* ------------------------------------------------ 2 header, mega menus */
  var header = $('[data-header]');
  if (header) {
    var onScroll = function () { header.classList.toggle('is-stuck', window.scrollY > 10); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  var megas = $$('[data-mega]');
  var hoverable = window.matchMedia('(hover: hover) and (pointer: fine)');
  function closeMegas(except) {
    megas.forEach(function (li) {
      if (li === except) return;
      var b = $('button', li);
      b.setAttribute('aria-expanded', 'false');
      $('.mega', li).hidden = true;
    });
  }
  megas.forEach(function (li) {
    var b = $('button', li);
    var panel = $('.mega', li);
    var timer;
    var open = function () { closeMegas(li); b.setAttribute('aria-expanded', 'true'); panel.hidden = false; };
    var close = function () { b.setAttribute('aria-expanded', 'false'); panel.hidden = true; };
    b.addEventListener('click', function () { if (b.getAttribute('aria-expanded') === 'true') close(); else open(); });
    li.addEventListener('mouseenter', function () { if (hoverable.matches) { clearTimeout(timer); open(); } });
    li.addEventListener('mouseleave', function () { if (hoverable.matches) timer = setTimeout(close, 200); });
    li.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) { close(); b.focus(); } });
    li.addEventListener('focusout', function (e) { if (!li.contains(e.relatedTarget)) close(); });
    var prev = $('[data-home-preview] img', panel);
    if (prev) {
      $$('a[data-thumb]', panel).forEach(function (a) {
        var swap = function () { prev.src = a.getAttribute('data-thumb'); prev.removeAttribute('srcset'); };
        a.addEventListener('mouseenter', swap);
        a.addEventListener('focus', swap);
      });
    }
  });
  doc.addEventListener('click', function (e) { if (!e.target.closest('[data-mega]')) closeMegas(); });

  $$('[data-theme-toggle]').forEach(function (b) {
    b.addEventListener('click', function () {
      setSetting('theme', root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });
  });

  /* ----------------------------------------- 3 drawer, search, dialogs */
  var lastFocus = null;
  var openNow = null;

  // While the menu, the cart, the search or the photo viewer is open, everything around it is inert
  // and hidden from screen readers; the earlier values come back when it closes.
  var modalSaved = [];
  function setModal(box, isOn) {
    modalSaved.forEach(function (x) {
      if (x[1] === null) x[0].removeAttribute('aria-hidden'); else x[0].setAttribute('aria-hidden', x[1]);
      x[0].inert = x[2];
    });
    modalSaved = [];
    if (!isOn) return;
    for (var n = box; n && n !== doc.body; n = n.parentNode) {
      Array.prototype.forEach.call(n.parentNode.children, function (sib) {
        if (sib === n || /^(SCRIPT|STYLE|TEMPLATE)$/.test(sib.tagName) || sib.hasAttribute('data-toast')) return;
        modalSaved.push([sib, sib.getAttribute('aria-hidden'), sib.inert]);
        sib.setAttribute('aria-hidden', 'true');
        sib.inert = true;
      });
    }
  }

  function openPanel(panel, trigger) {
    if (!panel) return;
    if (openNow && openNow !== panel) closePanel(openNow, true);
    closeTweak();
    lastFocus = trigger || doc.activeElement;
    panel.hidden = false;
    openNow = panel;
    setModal(panel, true);
    doc.body.style.overflow = 'hidden';
    var first = $('input[type="search"]', panel) || $('button, a, input', panel);
    if (first) setTimeout(function () { first.focus(); }, 30);
    $$('[aria-controls="' + panel.id + '"]').forEach(function (b) { if (b.hasAttribute('aria-expanded')) b.setAttribute('aria-expanded', 'true'); });
  }

  function closePanel(panel, silent) {
    if (!panel || panel.hidden) return;
    panel.hidden = true;
    openNow = null;
    setModal(null, false);
    doc.body.style.overflow = '';
    $$('[aria-controls="' + panel.id + '"]').forEach(function (b) { if (b.hasAttribute('aria-expanded')) b.setAttribute('aria-expanded', 'false'); });
    if (silent) return;
    // the opener may be hidden now (inside the closed menu): fall back to a visible header button
    var back = lastFocus && lastFocus.offsetParent !== null ? lastFocus : $$('[data-drawer-open], [data-cart-open]').filter(function (b) { return b.offsetParent !== null; })[0];
    if (back && back.focus) back.focus();
  }

  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
  function trap(panel, e) {
    var items = $$(FOCUSABLE, panel).filter(function (el) { return el.offsetParent !== null && !el.closest('.hp'); });
    if (!items.length) { e.preventDefault(); return; }
    var first = items[0];
    var last = items[items.length - 1];
    var inside = panel.contains(doc.activeElement);
    if (e.shiftKey && (doc.activeElement === first || !inside)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (doc.activeElement === last || !inside)) { e.preventDefault(); first.focus(); }
  }

  var drawer = $('#drawer');
  var cartPanel = $('#cart');
  var searchPanel = $('#search');
  $$('[data-drawer-open]').forEach(function (b) { b.addEventListener('click', function () { openPanel(drawer, b); }); });
  $$('[data-drawer-close]').forEach(function (b) {
    b.addEventListener('click', function () {
      // one-page anchors: close, then let the browser jump to the section
      if (b.tagName === 'A') { closePanel(drawer, true); return; }
      closePanel(drawer);
    });
  });
  $$('[data-cart-open]').forEach(function (b) { b.addEventListener('click', function () { renderCart(); openPanel(cartPanel, b); }); });
  $$('[data-cart-close]').forEach(function (b) { b.addEventListener('click', function () { closePanel(cartPanel); }); });
  $$('[data-search-open]').forEach(function (b) { b.addEventListener('click', function () { openPanel(searchPanel, b); }); });
  $$('[data-search-close]').forEach(function (b) { b.addEventListener('click', function () { closePanel(searchPanel); }); });

  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (openNow) closePanel(openNow);
      else if (tweakPanel && !tweakPanel.hidden) { closeTweak(); tweakBtn.focus(); }
    }
    if (e.key === 'Tab' && openNow) trap(openNow, e);
    if (e.key === '/' && searchPanel && !openNow && !/input|textarea|select/i.test(doc.activeElement.tagName)) { e.preventDefault(); openPanel(searchPanel); }
  });

  // site search: coffees, gear and pages, no server needed
  var INDEX = [
    ['Kochere Bloom', 'product.html', 'Coffee', 'ethiopia floral jasmine peach light filter'],
    ['Huila Sunday', 'product.html', 'Coffee', 'colombia caramel apple cocoa medium'],
    ['Nyeri Fizz', 'product.html', 'Coffee', 'kenya blackcurrant grapefruit fruity'],
    ['Cerrado Velvet', 'product.html', 'Coffee', 'brazil hazelnut chocolate nutty espresso'],
    ['Mocha Rocket', 'product.html', 'Coffee', 'espresso blend dark chocolate'],
    ['Decaf Daydream', 'product.html', 'Coffee', 'decaf peru swiss water cocoa'],
    ['Guji Sunrise', 'product.html', 'Coffee', 'ethiopia natural strawberry rose'],
    ['Antigua Orchard', 'product.html', 'Coffee', 'guatemala orange cocoa'],
    ['Lintong Night', 'product.html', 'Coffee', 'indonesia sumatra cedar spice dark espresso'],
    ['Kivu Lantern', 'product.html', 'Coffee', 'rwanda currant tea lime'],
    ['Foundry House', 'product.html', 'Coffee', 'house blend espresso chocolate caramel'],
    ['Glass pour-over set', 'product-gear.html', 'Gear', 'v60 dripper filter brewer'],
    ['Hand grinder', 'equipment.html', 'Gear', 'grinder burr'],
    ['Brew gear', 'equipment.html', 'Shop', 'gear kettle scale tin mug cups'],
    ['Coffee subscription', 'subscription.html', 'Shop', 'subscribe plan delivery save'],
    ['Coffee finder quiz', 'coffee-finder.html', 'Shop', 'quiz match help choose'],
    ['Gift cards', 'gift-cards.html', 'Shop', 'gift card present voucher'],
    ['Track an order', 'order-tracking.html', 'Shop', 'tracking delivery parcel'],
    ['Our cafés', 'cafes.html', 'Cafés', 'cafe visit hours address'],
    ['Bar menu', 'menu.html', 'Cafés', 'menu drinks flat white latte cake prices'],
    ['Order ahead', 'order-ahead.html', 'Cafés', 'pickup order queue'],
    ['Classes & cuppings', 'events.html', 'Cafés', 'events class cupping latte art tour'],
    ['Stamp card', 'loyalty.html', 'Cafés', 'loyalty stamps free coffee'],
    ['Brew guides', 'brew-guides.html', 'Learn', 'v60 aeropress chemex cafetiere moka espresso cold brew'],
    ['V60 brew guide', 'brew-guide.html', 'Learn', 'v60 pour-over recipe'],
    ['Origins', 'origins.html', 'Learn', 'farms countries map ethiopia kenya colombia brazil'],
    ['The roastery', 'roastery.html', 'Learn', 'roasting roast curve tour'],
    ['Journal', 'blog.html', 'Learn', 'blog stories news'],
    ['Wholesale', 'wholesale.html', 'Company', 'business cafe office samples'],
    ['Our story', 'about.html', 'Company', 'about history team'],
    ['FAQ', 'faq.html', 'Company', 'questions help shipping returns'],
    ['Shipping & returns', 'shipping.html', 'Company', 'delivery returns refund'],
    ['Contact', 'contact.html', 'Company', 'email phone message']
  ];
  var sInput = $('[data-search-input]');
  var sList = $('[data-search-results]');
  function runSearch() {
    var q = sInput.value.trim().toLowerCase();
    sList.innerHTML = '';
    if (q.length < 2) return;
    var hits = INDEX.filter(function (r) { return (r[0] + ' ' + r[2] + ' ' + r[3]).toLowerCase().indexOf(q) > -1; }).slice(0, 7);
    if (!hits.length) {
      var li = doc.createElement('li');
      li.textContent = 'Nothing found for "' + sInput.value.trim() + '". Try a country or a brew method.';
      sList.appendChild(li);
      return;
    }
    hits.forEach(function (r) {
      var li = doc.createElement('li');
      var a = doc.createElement('a');
      a.href = r[1];
      a.innerHTML = '<span></span><small></small>';
      a.firstChild.textContent = r[0];
      a.lastChild.textContent = r[2];
      li.appendChild(a);
      sList.appendChild(li);
    });
  }
  if (sInput) {
    sInput.addEventListener('input', runSearch);
    $$('[data-search-chip]').forEach(function (c) {
      c.addEventListener('click', function () { sInput.value = c.textContent; runSearch(); sInput.focus(); });
    });
  }

  /* -------------------------------------------------- 4 appearance panel */
  var tweakBtn = $('[data-tweak-open]');
  var tweakPanel = $('#tweak-panel');

  function closeTweak() {
    if (!tweakPanel || tweakPanel.hidden) return;
    tweakPanel.hidden = true;
    tweakBtn.setAttribute('aria-expanded', 'false');
  }

  if (tweakBtn) {
    tweakBtn.addEventListener('click', function () {
      var open = !tweakPanel.hidden;
      tweakPanel.hidden = open;
      tweakBtn.setAttribute('aria-expanded', String(!open));
    });
    doc.addEventListener('click', function (e) {
      if (!e.target.closest('[data-tweak]')) closeTweak();
    });
  }

  $$('[data-setting]').forEach(function (input) {
    input.addEventListener('change', function () { setSetting(input.getAttribute('data-setting'), input.value); });
  });
  syncSettings();

  /* ---------------------------------------------------------------- 5 cart */
  // The bag lives in localStorage ("roastelle-cart"). Anything read back is checked line by line,
  // and the same limits apply when a line is added, so nothing accepted can vanish on reload.
  var MAX_LINES = 30;
  var MAX_QTY = 20;
  function okLine(i) {
    return i && typeof i === 'object' && typeof i.id === 'string' && /^[a-z0-9-]{1,80}$/.test(i.id) &&
      typeof i.name === 'string' && i.name.length > 0 && i.name.length <= 120 &&
      (i.meta === undefined || (typeof i.meta === 'string' && i.meta.length <= 200)) &&
      typeof i.price === 'number' && isFinite(i.price) && i.price > 0 && i.price <= 1000 &&
      (i.color === undefined || (typeof i.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(i.color))) &&
      typeof i.qty === 'number' && i.qty % 1 === 0 && i.qty >= 1 && i.qty <= MAX_QTY;
  }
  function loadCart() {
    var v = read(CART, []);
    return Array.isArray(v) ? v.filter(okLine).slice(0, MAX_LINES) : [];
  }
  var cart = loadCart();
  // BREW10 takes 10% off one-off coffee and gear. Subscriptions (already 15% off) and gift cards
  // are left out, so two discounts never stack. The code is kept until checkout.
  var PROMO = 'roastelle-promo';
  var discount = read(PROMO, '') === 'BREW10' ? 0.1 : 0;
  function promoBase() {
    return cart.reduce(function (n, i) { return /-sub$|^gift-/.test(i.id) ? n : n + i.price * i.qty; }, 0);
  }

  function cartTotal() { return cart.reduce(function (n, i) { return n + i.price * i.qty; }, 0); }

  function saveCart() {
    write(CART, cart);
    var count = cart.reduce(function (n, i) { return n + i.qty; }, 0);
    $$('[data-cart-count]').forEach(function (el) {
      el.textContent = count;
      el.classList.remove('is-bump');
      void el.offsetWidth;
      el.classList.add('is-bump');
    });
  }

  function cartItem(item, idx, rerender) {
    var li = doc.createElement('li');
    li.className = 'ci';
    li.setAttribute('data-id', item.id);
    li.innerHTML = '<span class="ci__sw" aria-hidden="true"></span>' +
      '<div><p class="ci__name"></p><p class="ci__meta"></p>' +
      '<p class="ci__qty"><button type="button" data-q="-1"></button><span></span>' +
      '<button type="button" data-q="1"></button></p></div>' +
      '<p class="ci__price"></p>';
    li.querySelector('.ci__sw').style.setProperty('--c', item.color || '#b9a4ff');
    li.querySelector('.ci__name').textContent = item.name;
    li.querySelector('.ci__meta').textContent = item.meta || '';
    li.querySelector('.ci__qty span').textContent = item.qty;
    var less = li.querySelector('[data-q="-1"]');
    var more = li.querySelector('[data-q="1"]');
    less.textContent = '−';
    more.textContent = '+';
    less.setAttribute('aria-label', 'One less ' + item.name);
    more.setAttribute('aria-label', 'One more ' + item.name);
    li.querySelector('.ci__price').textContent = money(item.price * item.qty);
    if (item.qty >= MAX_QTY) {
      more.disabled = true;
      more.setAttribute('aria-label', item.name + ': the most for one order (' + MAX_QTY + ') is reached');
    }
    [less, more].forEach(function (b) {
      b.addEventListener('click', function () {
        // remember where the visitor is (drawer or cart page, which item, which button)
        var hostSel = b.closest('[data-cart-list]') ? '[data-cart-list]' : '[data-cart-page]';
        var q = b.getAttribute('data-q');
        item.qty = Math.min(MAX_QTY, item.qty + Number(q));
        if (item.qty < 1) cart.splice(idx, 1);
        saveCart();
        rerender();
        // focus the same button of the same item in the same list; if the item is gone, the
        // next item (or the one before); if the list is empty, a visible control of that place
        var host = $(hostSel);
        var rows = host ? $$('.ci', host) : [];
        var row = rows.filter(function (r) { return r.getAttribute('data-id') === item.id; })[0];
        var target = row && (row.querySelector('[data-q="' + q + '"]:not(:disabled)') || row.querySelector('[data-q]:not(:disabled)'));
        if (!target && rows.length) target = rows[Math.min(idx, rows.length - 1)].querySelector('[data-q]:not(:disabled)');
        if (!target) target = hostSel === '[data-cart-list]' ? $('[data-cart-close]') : $('[data-cart-page-empty] a');
        if (target) target.focus();
      });
    });
    return li;
  }

  function shipBar(scope, total) {
    var ship = $('[data-free-ship]', scope);
    if (!ship) return;
    var goal = Number(ship.getAttribute('data-free-ship'));
    var left = Math.max(0, goal - total);
    $('[data-ship-text]', ship).textContent = left > 0 ? 'Add ' + money(left) + ' more for free standard delivery.' : 'Free standard delivery unlocked. Nice one!';
    $('[data-ship-bar]', ship).style.width = Math.min(100, total / goal * 100) + '%';
  }

  function renderCart() {
    var list = $('[data-cart-list]');
    if (list) {
      list.innerHTML = '';
      cart.forEach(function (item, idx) { list.appendChild(cartItem(item, idx, renderAll)); });
      $('[data-cart-empty]').hidden = cart.length > 0;
      $('[data-cart-total]').textContent = money(cartTotal());
      shipBar(cartPanel, cartTotal());
    }
  }

  function renderPage() {
    var page = $('[data-cart-page]');
    if (page) {
      page.innerHTML = '';
      cart.forEach(function (item, idx) { page.appendChild(cartItem(item, idx, renderAll)); });
      $('[data-cart-page-empty]').hidden = cart.length > 0;
      shipBar(page.parentNode, cartTotal());
    }
    var items = $('[data-sum-items]');
    if (items) {
      items.innerHTML = '';
      cart.forEach(function (i) {
        var li = doc.createElement('li');
        li.innerHTML = '<span></span><b></b>';
        li.firstChild.textContent = i.qty + ' x ' + i.name;
        li.lastChild.textContent = money(i.price * i.qty);
        items.appendChild(li);
      });
    }
    summary();
  }

  function summary() {
    if (!$('[data-sum-sub]')) return;
    var sub = cartTotal();
    var shipIn = $('input[name="ship"]:checked');
    var ship = shipIn ? Number(shipIn.getAttribute('data-ship')) : 4.5;
    if (sub >= 40 && (!shipIn || shipIn.value === 'standard')) ship = 0;
    if (!sub) ship = 0;
    var disc = Math.round(promoBase() * discount * 100) / 100;
    $('[data-sum-sub]').textContent = money(sub);
    $('[data-sum-ship]').textContent = ship ? money(ship) : 'Free';
    $('[data-sum-disc-row]').hidden = !disc;
    $('[data-sum-disc]').textContent = '-' + money(disc);
    $$('[data-sum-total]').forEach(function (el) { el.textContent = money(sub - disc + ship); });
  }

  function renderAll() { renderCart(); renderPage(); }

  // returns true when the bag took the item, false (with a message) when a limit stopped it
  function addToCart(data) {
    var add = data.qty || 1;
    data.qty = add;
    var found = cart.filter(function (i) { return i.id === data.id; })[0];
    var msg = null;
    if (!okLine(found ? { id: found.id, name: found.name, meta: found.meta, price: found.price, color: found.color, qty: Math.min(found.qty + add, MAX_QTY) } : data)) msg = 'Sorry, this item could not be added.';
    else if (found && found.qty + add > MAX_QTY) msg = 'At most ' + MAX_QTY + ' of one item per order. Please contact us for bigger orders.';
    else if (!found && cart.length >= MAX_LINES) msg = 'Your bag is full (' + MAX_LINES + ' different items). Check out or remove something first.';
    if (msg) { toast(msg); return false; }
    if (found) found.qty += add; else cart.push(data);
    saveCart();
    renderAll();
    toast(data.name + ' added to your bag');
    return true;
  }

  doc.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-add]');
    if (!btn) return;
    var item;
    try { item = JSON.parse(btn.getAttribute('data-add')); } catch (err) { return; }
    addToCart(item);
  });

  on($('[data-cart-seed]'), 'click', function () {
    [['kochere-250', 'Kochere Bloom', 18, '#b9a4ff'], ['huila-250', 'Huila Sunday', 16, '#f3b765'], ['rocket-250', 'Mocha Rocket', 15, '#3a241a']].forEach(function (s) {
      addToCart({ id: s[0], name: s[1], meta: '250 g, whole bean', price: s[2], color: s[3] });
    });
  });

  var promo = $('[data-promo]');
  on(promo, 'submit', function (e) {
    e.preventDefault();
    var code = promo.code.value.trim().toUpperCase();
    var msg = $('[data-promo-msg]', promo);
    discount = code === 'BREW10' ? 0.1 : 0;
    write(PROMO, discount ? 'BREW10' : '');
    msg.classList.toggle('is-error', !discount);
    msg.textContent = discount ? 'BREW10 applied: 10% off one-off coffee and gear (not subscriptions or gift cards). Kept for checkout.' : (code ? 'That code does not work. Try BREW10.' : 'Enter a code first.');
    summary();
  });
  if (promo && discount) promo.code.value = 'BREW10';
  // Checkout: pick-up at the roastery needs no delivery address. The fields are hidden and not
  // required then; synced on load and when the browser restores the page with an earlier choice.
  function syncShip() {
    var box = $('[data-address]');
    var chosen = $('input[name="ship"]:checked');
    if (!box) return;
    var pick = !!chosen && chosen.value === 'pickup';
    box.hidden = pick;
    $$('input, select', box).forEach(function (i) { if (i.hasAttribute('data-req')) i.required = !pick; });
    summary();
  }
  $$('[data-address] [required]').forEach(function (i) { i.setAttribute('data-req', ''); });
  $$('input[name="ship"]').forEach(function (r) { r.addEventListener('change', syncShip); });
  window.addEventListener('pageshow', syncShip);
  syncShip();
  // another tab or Back: show the bag as it is now
  window.addEventListener('storage', function (e) { if (e.key === CART) { cart = loadCart(); saveCart(); renderAll(); } });
  window.addEventListener('pageshow', function (e) { if (e.persisted) { cart = loadCart(); saveCart(); renderAll(); } });

  saveCart();
  renderAll();

  /* --------------------------------------------------------- 6 origin hero */
  $$('[data-origin-hero]').forEach(function (hero) {
    var tabs = $$('[role="tab"]', hero);
    var slides = $$('[role="tabpanel"]', hero);
    var pauseBtn = $('[data-ho-pause]', hero);
    var DUR = 6000;
    var current = 0;
    var timer = null;
    var userPaused = false;
    var hoverPaused = false;
    var focusPaused = false;

    function show(i, focus) {
      current = (i + tabs.length) % tabs.length;
      tabs.forEach(function (t, k) {
        var sel = k === current;
        t.setAttribute('aria-selected', String(sel));
        t.tabIndex = sel ? 0 : -1;
        if (sel) {
          var bar = t.querySelector('.ho__progress');
          bar.style.animation = 'none';
          void bar.offsetWidth;
          bar.style.animation = '';
        }
      });
      slides.forEach(function (s, k) {
        var sel = k === current;
        s.classList.toggle('is-active', sel);
        if (sel) { s.removeAttribute('aria-hidden'); s.inert = false; } else { s.setAttribute('aria-hidden', 'true'); s.inert = true; }
      });
      hero.style.setProperty('--stage', tabs[current].getAttribute('data-color'));
      if (focus) tabs[current].focus();
      schedule();
    }

    function schedule() {
      clearTimeout(timer);
      if (userPaused || hoverPaused || focusPaused || !motionOn()) return;
      timer = setTimeout(function () { show(current + 1); }, DUR);
    }

    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { show(i); });
      t.addEventListener('keydown', function (e) {
        var k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (rtl() && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) k = -k;
        if (k) { e.preventDefault(); show(current + k, true); }
        if (e.key === 'Home') { e.preventDefault(); show(0, true); }
        if (e.key === 'End') { e.preventDefault(); show(tabs.length - 1, true); }
      });
    });

    function setPaused(p) {
      userPaused = p;
      pauseBtn.setAttribute('aria-pressed', String(p));
      pauseBtn.querySelector('.sr-only').textContent = p ? 'Play the origin slideshow' : 'Pause the origin slideshow';
      hero.classList.toggle('is-paused', p);
      schedule();
    }
    pauseBtn.addEventListener('click', function () { setPaused(!userPaused); });

    // Hover over the picture and keyboard focus anywhere in the hero (tabs, slides, pause button)
    // each pause the slideshow; it starts again only when neither applies.
    var stage = $('.ho__stage', hero);
    function resume() {
      if (hoverPaused || focusPaused) return;
      if (!userPaused) hero.classList.remove('is-paused');
      clearTimeout(timer);
      if (!userPaused && motionOn()) timer = setTimeout(function () { show(current + 1); }, DUR / 2);
    }
    stage.addEventListener('mouseenter', function () { hoverPaused = true; hero.classList.add('is-paused'); clearTimeout(timer); });
    stage.addEventListener('mouseleave', function () { hoverPaused = false; resume(); });
    hero.addEventListener('focusin', function () { focusPaused = true; hero.classList.add('is-paused'); clearTimeout(timer); });
    hero.addEventListener('focusout', function (e) {
      if (e.relatedTarget && hero.contains(e.relatedTarget)) return;   // focus stays inside the hero
      focusPaused = false;
      resume();
    });

    if (!motionOn()) { userPaused = true; pauseBtn.setAttribute('aria-pressed', 'true'); hero.classList.add('is-paused'); }
    onMotion(function (isOn) { if (!isOn) setPaused(true); });
    schedule();

    stage.addEventListener('pointermove', function (e) {
      if (!motionOn() || e.pointerType !== 'mouse') return;
      var r = stage.getBoundingClientRect();
      stage.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
      stage.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    });
  });

  /* -------------------------------------------------- 7 filters, sorting */
  // One helper for every chip filter: buttons carry data-<key>, items carry data-<itemKey> (space separated).
  function chipFilter(group, key, items, itemKey, scope) {
    var chips = $$('[data-' + key + ']', group);
    var count = $('[data-count]', scope);
    var empty = $('[data-empty]', scope);
    function apply(val) {
      var n = 0;
      chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-' + key) === val)); });
      items.forEach(function (card) {
        var show = val === 'all' || (card.getAttribute('data-' + itemKey) || '').split(' ').indexOf(val) > -1;
        card.classList.toggle('is-hidden', !show);
        if (show) {
          n++;
          card.classList.add('is-in');
          card.classList.remove('is-pop');
          void card.offsetWidth;
          card.classList.add('is-pop');
        }
      });
      if (count) count.textContent = n;
      if (empty) empty.hidden = n > 0;
    }
    chips.forEach(function (chip) { chip.addEventListener('click', function () { apply(chip.getAttribute('data-' + key)); }); });
    $$('[data-taste-reset]', scope).forEach(function (b) { b.addEventListener('click', function () { apply('all'); }); });
  }
  function sectionOf(el) { return el.closest('section') || doc; }
  $$('[data-taste-filter]').forEach(function (g) { var s = sectionOf(g); chipFilter(g, 'taste', $$('[data-tastes]', s), 'tastes', s); });
  $$('[data-cat-filter]').forEach(function (g) { var s = sectionOf(g); chipFilter(g, 'cat', $$('.gc', s), 'cat', s); });
  $$('[data-kind-filter]').forEach(function (g) { var s = sectionOf(g); chipFilter(g, 'kind', $$('.ev', s), 'kind', s); });
  $$('[data-diff-filter]').forEach(function (g) { var s = sectionOf(g); chipFilter(g, 'diff', $$('.gd', s), 'diff', s); });
  $$('[data-post-filter]').forEach(function (g) { var s = sectionOf(g); chipFilter(g, 'pcat', $$('.post', s), 'cat', s); });

  $$('[data-sort]').forEach(function (sel) {
    var box = $('[data-sortable]', sectionOf(sel));
    if (!box) return;
    sel.addEventListener('change', function () {
      var p = sel.value.split('-');
      var key = p[0] === 'featured' ? 'order' : p[0];
      var dir = p[1] === 'desc' ? -1 : 1;
      $$('[data-order]', box).sort(function (a, b) {
        return (Number(a.getAttribute('data-' + key)) - Number(b.getAttribute('data-' + key))) * dir;
      }).forEach(function (el) { box.appendChild(el); });
    });
  });

  /* ------------------------------------------------ 8 subscription builder */
  $$('[data-sub]').forEach(function (form) {
    var out = $('[data-sub-price]', form);
    var was = $('[data-sub-was]', form);
    var month = $('[data-sub-month]', form);
    function calc() {
      var size = $('input[name="size"]:checked', form);
      var every = Number($('input[name="every"]:checked', form).value);
      var full = Number(size.getAttribute('data-price'));
      var price = full * 0.85;
      out.textContent = money(price);
      was.textContent = money(full);
      month.textContent = 'About ' + money(price * 4.33 / every) + ' a month, delivery included';
    }
    form.addEventListener('change', calc);
    calc();
  });

  /* ---------------------------------------------------------------- 9 tabs */
  // role="tablist" inside [data-tabs] (menus, product info, account) and the flavour wheel.
  function tabset(list, onSelect) {
    var tabs = $$('[role="tab"]', list);
    var vertical = list.getAttribute('aria-orientation') === 'vertical';
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var sel = t === tab;
        t.setAttribute('aria-selected', String(sel));
        t.tabIndex = sel ? 0 : -1;
        var panel = doc.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !sel;
      });
      if (focus) tab.focus();
      if (onSelect) onSelect(tab);
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t); });
      t.addEventListener('keydown', function (e) {
        var next = vertical ? { ArrowDown: 1, ArrowUp: -1 }[e.key] : { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!vertical && rtl() && next) next = -next;
        if (next) { e.preventDefault(); select(tabs[(i + next + tabs.length) % tabs.length], true); }
        if (e.key === 'Home') { e.preventDefault(); select(tabs[0], true); }
        if (e.key === 'End') { e.preventDefault(); select(tabs[tabs.length - 1], true); }
      });
    });
    return select;
  }
  $$('[data-tabs] [role="tablist"]').forEach(function (l) { tabset(l); });

  /* ------------------------------------------------------- 10 qty steppers */
  doc.addEventListener('click', function (e) {
    var b = e.target.closest('.qty [data-step]');
    if (!b) return;
    var input = $('input', b.parentNode);
    var v = Math.min(Number(input.max || 99), Math.max(Number(input.min || 0), Number(input.value || 0) + Number(b.getAttribute('data-step'))));
    input.value = v;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

  /* ----------------------------------------------------------------- 11 toast */
  var toastTimer;
  function toast(msg) {
    var t = $('[data-toast]');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-on'); }, 2600);
  }
  $$('[data-toast-msg]').forEach(function (b) { b.addEventListener('click', function () { toast(b.getAttribute('data-toast-msg')); }); });

  /* ---------------------------------------- 12 carousel, slideshow, films */
  $$('[data-carousel]').forEach(function (box) {
    var track = $('[data-car-track]', box);
    var bar = $('[data-car-bar]', box);
    var step = function () { var item = track.firstElementChild; return item ? item.getBoundingClientRect().width + 20 : 300; };
    var dir = function () { return rtl() ? -1 : 1; };
    on($('[data-car-prev]', box), 'click', function () { track.scrollBy({ left: -step() * dir(), behavior: motionOn() ? 'smooth' : 'auto' }); });
    on($('[data-car-next]', box), 'click', function () { track.scrollBy({ left: step() * dir(), behavior: motionOn() ? 'smooth' : 'auto' }); });
    var progress = function () {
      var max = track.scrollWidth - track.clientWidth;
      var part = track.clientWidth / track.scrollWidth;
      var pos = max > 0 ? Math.abs(track.scrollLeft) / max : 0;
      bar.style.width = part * 100 + '%';
      bar.style.marginInlineStart = pos * (1 - part) * 100 + '%';
    };
    track.addEventListener('scroll', progress, { passive: true });
    window.addEventListener('resize', progress);
    progress();
    // drag with a mouse; touch uses native scrolling
    var x0 = 0;
    var s0 = 0;
    var moved = false;
    var down = false;
    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse') return;
      down = true; moved = false; x0 = e.clientX; s0 = track.scrollLeft;
    });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - x0;
      if (Math.abs(dx) > 5) { moved = true; track.classList.add('is-drag'); }
      if (moved) track.scrollLeft = s0 - dx;
    });
    window.addEventListener('pointerup', function () { down = false; track.classList.remove('is-drag'); });
    track.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    track.addEventListener('keydown', function (e) {
      if (e.target !== track) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); track.scrollBy({ left: step() }); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); track.scrollBy({ left: -step() }); }
    });
  });

  $$('[data-hero-slides]').forEach(function (box) {
    var slides = $$('.hs__slide', box);
    var dots = $$('[data-slide]', box);
    var pause = $('[data-slide-pause]', box);
    var cur = 0;
    var timer = null;
    var paused = !motionOn();
    function go(n, user) {
      cur = (n + slides.length) % slides.length;
      slides.forEach(function (s, i) {
        var act = i === cur;
        s.classList.toggle('is-active', act);
        if (act) { s.removeAttribute('aria-hidden'); s.inert = false; } else { s.setAttribute('aria-hidden', 'true'); s.inert = true; }
      });
      dots.forEach(function (d, i) { if (i === cur) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
      if (user) schedule();
    }
    function schedule() {
      clearInterval(timer);
      if (!paused) timer = setInterval(function () { go(cur + 1); }, 6500);
    }
    dots.forEach(function (d, i) { d.addEventListener('click', function () { go(i, true); }); });
    on($('[data-slide-prev]', box), 'click', function () { go(cur - 1, true); });
    on($('[data-slide-next]', box), 'click', function () { go(cur + 1, true); });
    function setPause(p) {
      paused = p;
      pause.setAttribute('aria-pressed', String(p));
      $('.sr-only', pause).textContent = p ? 'Play slideshow' : 'Pause slideshow';
      schedule();
    }
    on(pause, 'click', function () { setPause(!paused); });
    box.addEventListener('focusin', function () { clearInterval(timer); });
    box.addEventListener('focusout', function (e) { if (!box.contains(e.relatedTarget)) schedule(); });
    onMotion(function (isOn) { if (!isOn) setPause(true); });
    setPause(paused);
  });

  $$('[data-film]').forEach(function (f) {
    var v = $('video', f);
    var b = $('[data-film-toggle]', f);
    var userPaused = !motionOn();
    var set = function (p) {
      f.classList.toggle('is-paused', p);
      if (b) { b.setAttribute('aria-pressed', String(p)); $('.sr-only', b).textContent = p ? 'Play film' : 'Pause film'; }
    };
    set(true);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        en.forEach(function (e) {
          if (e.isIntersecting && !userPaused) {
            v.preload = 'auto';
            var p = v.play();
            if (p && p.catch) p.catch(function () { set(true); });
            set(false);
          } else if (!e.isIntersecting) { v.pause(); }
        });
      }, { threshold: 0.2 }).observe(f);
    }
    on(b, 'click', function () {
      userPaused = !v.paused;
      if (v.paused) { v.preload = 'auto'; var p = v.play(); if (p && p.catch) p.catch(function () { set(true); }); set(false); } else { v.pause(); set(true); }
    });
    onMotion(function (isOn) { if (!isOn) { userPaused = true; v.pause(); set(true); } });
  });

  // Moving ticker bands: a Pause button; they also stop with reduced motion
  $$('[data-ticker]').forEach(function (band) {
    var b = $('[data-ticker-toggle]', band);
    if (!b) return;
    var set = function (p) {
      band.classList.toggle('is-paused', p);
      b.setAttribute('aria-pressed', String(p));
      $('.sr-only', b).textContent = p ? 'Play the moving text' : 'Pause the moving text';
    };
    b.addEventListener('click', function () { set(!band.classList.contains('is-paused')); });
    onMotion(function (isOn) { if (!isOn) set(true); });
    set(!motionOn());
  });

  /* ------------------------------------------ 13 wheel, origin map, quiz */
  $$('[data-wheel]').forEach(function (box) {
    var rot = $('[data-wheel-rot]', box);
    var list = $('[role="tablist"]', box);
    tabset(list, function (tab) {
      rot.style.transform = 'rotate(' + tab.getAttribute('data-angle') + 'deg)';
      var key = tab.id.replace('hw-tab-', '');
      $$('.hw__seg', box).forEach(function (s) { s.classList.toggle('is-dim', s.getAttribute('data-seg') !== key); });
    });
    var first = $('[aria-selected="true"]', list);
    rot.style.transform = 'rotate(' + first.getAttribute('data-angle') + 'deg)';
    $$('.hw__seg', box).forEach(function (s) {
      s.classList.toggle('is-dim', s.getAttribute('data-seg') !== first.id.replace('hw-tab-', ''));
    });
  });

  $$('[data-map]').forEach(function (box) {
    var pins = $$('[data-pin]', box);
    pins.forEach(function (p) {
      p.addEventListener('click', function () {
        pins.forEach(function (o) {
          var act = o === p;
          o.setAttribute('aria-pressed', String(act));
          doc.getElementById(o.getAttribute('aria-controls')).hidden = !act;
        });
      });
    });
  });

  $$('[data-quiz]').forEach(function (form) {
    var coffees = JSON.parse(form.getAttribute('data-quiz'));
    var qs = $$('[data-q]', form);
    var res = $('[data-quiz-result]', form);
    var back = $('[data-quiz-back]', form);
    var stepOut = $('[data-quiz-step]', form);
    var bar = $('[data-quiz-bar]', form);
    var step = 0;
    function show(n) {
      step = n;
      qs.forEach(function (q, i) { q.hidden = i !== n; });
      res.hidden = n < qs.length;
      back.hidden = n === 0 || n >= qs.length;
      stepOut.textContent = Math.min(n + 1, qs.length);
      bar.style.width = Math.min(100, (n + 1) / qs.length * 100) + '%';
    }
    function answer(name) {
      var r = $('input[name$="-' + name + '"]:checked', form);
      return r ? r.value : '';
    }
    function result() {
      var milk = answer('milk') === 'milk';
      var taste = answer('taste');
      var brew = answer('brew');
      var best = null;
      var bestScore = -1;
      coffees.forEach(function (c) {
        var s = 0;
        if (c.t.indexOf(taste) > -1) s += 3;
        if (c.b === brew || c.b === 'both' || brew === 'both') s += 2;
        if (milk ? c.r >= 3 : c.r <= 3) s += 1;
        if (s > bestScore) { bestScore = s; best = c; }
      });
      $$('.quiz__res', form).forEach(function (r) { r.hidden = r.getAttribute('data-key') !== best.k; });
      show(qs.length);
      res.focus();
    }
    qs.forEach(function (q, i) {
      $$('input', q).forEach(function (input) {
        input.addEventListener('change', function () {
          setTimeout(function () {
            if (i < qs.length - 1) { show(i + 1); var f = $('input', qs[i + 1]); if (f) f.focus(); } else result();
          }, motionOn() ? 260 : 0);
        });
      });
    });
    back.addEventListener('click', function () { show(step - 1); var f = $('input:checked', qs[step]) || $('input', qs[step]); if (f) f.focus(); });
    on($('[data-quiz-reset]', form), 'click', function () {
      form.reset();
      show(0);
      $('input', qs[0]).focus();
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    show(0);
  });

  /* ------------------------------------- 14 countdowns, timer, calculators */
  // data-countdown="+60d": a sample opening date 60 days after the first visit (kept, and moved on
  // again when it has passed, so the demo never shows zero). data-countdown="thu-18:30": the next
  // Thursday at 18:30 in the roastery's time zone, the same for every visitor.
  // data-countdown="2027-01-21T18:30:00-05:00": a fixed date and time with the roastery's UTC offset.
  var DAYS = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
  function secondsLeft(spec, saved) {
    if (saved) return Math.max(0, Math.floor((saved - Date.now()) / 1000));
    var p = spec.split('-');
    var hm = p[1].split(':');
    var n = tzNow();
    var nowWall = Date.UTC(n.y, n.mo - 1, n.d, n.h, n.mi, n.s);
    var add = (DAYS[p[0]] - n.wd + 7) % 7;
    var t = Date.UTC(n.y, n.mo - 1, n.d + add, Number(hm[0]), Number(hm[1]), 0);
    if (t <= nowWall) t = Date.UTC(n.y, n.mo - 1, n.d + add + 7, Number(hm[0]), Number(hm[1]), 0);
    return Math.floor((t - nowWall) / 1000);
  }
  $$('[data-countdown]').forEach(function (box) {
    var spec = box.getAttribute('data-countdown');
    var saved = 0;
    var m = /^\+(\d+)d$/.exec(spec);
    if (m) {
      saved = read('roastelle-open', 0);
      if (typeof saved !== 'number' || !isFinite(saved) || saved < Date.now() || saved > Date.now() + 400 * 864e5) { saved = Date.now() + Number(m[1]) * 864e5; write('roastelle-open', saved); }
    } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/.test(spec)) {
      saved = Date.parse(spec);   // a fixed date with the roastery's offset, e.g. 2027-01-21T18:30:00-05:00
    } else if (!/^(sun|mon|tue|wed|thu|fri|sat)-\d{1,2}:\d{2}$/.test(spec)) return;
    var cells = {};
    $$('[data-cd]', box).forEach(function (c) { cells[c.getAttribute('data-cd')] = c; });
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var tick = function () {
      var s = secondsLeft(spec, saved);
      cells.d.textContent = pad(Math.floor(s / 86400));
      cells.h.textContent = pad(Math.floor(s % 86400 / 3600));
      cells.m.textContent = pad(Math.floor(s % 3600 / 60));
      cells.s.textContent = pad(s % 60);
    };
    tick();
    setInterval(tick, 1000);
  });

  $$('[data-timer]').forEach(function (box) {
    var total = Number(box.getAttribute('data-timer'));
    var left = total;
    var out = $('[data-timer-out]', box);
    var status = $('[data-timer-status]', box);
    var startBtn = $('[data-timer-start]', box);
    var t = null;
    var fmt = function (s) { return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };
    var stop = function () { clearInterval(t); t = null; $('span', startBtn).textContent = left < total && left > 0 ? 'Resume' : 'Start'; };
    startBtn.addEventListener('click', function () {
      if (t) { stop(); status.textContent = 'Timer paused at ' + fmt(left); return; }
      if (left <= 0) left = total;
      $('span', startBtn).textContent = 'Pause';
      status.textContent = 'Timer started';
      t = setInterval(function () {
        left--;
        out.textContent = fmt(left);
        if (left === 135 || left === 75) status.textContent = fmt(left) + ' left, keep pouring';
        if (left <= 0) { stop(); status.textContent = 'Time is up. Enjoy your coffee!'; }
      }, 1000);
    });
    $('[data-timer-reset]', box).addEventListener('click', function () { stop(); left = total; out.textContent = fmt(total); $('span', startBtn).textContent = 'Start'; status.textContent = 'Timer reset'; });
  });

  $$('[data-ratio]').forEach(function (form) {
    var calc = function () {
      var w = Math.max(0, Number(form.water.value) || 0);
      var r = Number($('input[name="ratio"]:checked', form).value);
      $('[data-ratio-out]', form).textContent = Math.round(w / r) + ' g';
      $('[data-ratio-water]', form).textContent = w + ' ml';
    };
    form.addEventListener('input', calc);
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    calc();
  });

  /* ---------------------------------- 15 product page, gift cards, wishlist */
  $$('[data-gallery]').forEach(function (g) {
    var btns = $$('[data-show]', g);
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        var n = b.getAttribute('data-show');
        btns.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        $$('[data-view]', g).forEach(function (v) { v.hidden = v.getAttribute('data-view') !== n; });
      });
    });
  });

  $$('[data-product]').forEach(function (form) {
    var base = JSON.parse(form.getAttribute('data-product'));
    var qty = $('[data-qty]', form);
    var calc = function () {
      var size = $('input[name$="-size"]:checked', form);
      var sub = $('input[data-sub-buy]:checked', form);
      var unit = base.price * Number(size.getAttribute('data-mult')) * (sub ? 0.85 : 1);
      var once = $('[data-p-once]', form);
      var subOut = $('[data-p-sub]', form);
      if (once) once.textContent = money(base.price * Number(size.getAttribute('data-mult')));
      if (subOut) subOut.textContent = money(base.price * Number(size.getAttribute('data-mult')) * 0.85) + ' every 2 weeks';
      $('[data-p-total]', form).textContent = money(unit * Math.max(1, Number(qty.value) || 1));
      return { unit: unit, size: size.value, sub: !!sub };
    };
    form.addEventListener('change', calc);
    form.addEventListener('input', calc);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var c = calc();
      var grind = $('select', form);
      var q = qty.value.trim();
      var msg = $('[data-form-msg]', form);
      if (!/^\d+$/.test(q) || +q < 1 || +q > MAX_QTY) {
        if (msg) { msg.classList.add('is-error'); msg.textContent = 'Please choose a whole number from 1 to ' + MAX_QTY + '.'; }
        qty.focus();
        return;
      }
      if (msg) { msg.classList.remove('is-error'); msg.textContent = ''; }
      addToCart({
        id: (base.id + '-' + c.size + (grind ? '-' + grind.value : '') + (c.sub ? '-sub' : '')).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80),
        name: base.name,
        meta: c.size + (grind ? ', ' + grind.value.toLowerCase() : '') + (c.sub ? ', subscription' : ''),
        price: Math.round(c.unit * 100) / 100,
        color: base.color,
        qty: +q
      });
    });
    calc();
  });

  // Wishlist ("roastelle-wish"): a list of coffee keys. Storage is read again before every change,
  // so another tab or a page restored with Back never overwrites newer choices.
  var WISH = 'roastelle-wish';
  function syncWish() {
    var wish = keyList(WISH);
    $$('[data-wish]').forEach(function (b) {
      var onList = wish.indexOf(b.getAttribute('data-wish')) > -1;
      b.setAttribute('aria-pressed', String(onList));
    });
    $$('[data-wishlist]').forEach(function (list) {
      // until the visitor saves anything, the page shows three sample coffees with a note
      var chosen = has(WISH);
      var shown = 0;
      $$('[data-wl-key]', list).forEach(function (li) {
        var show = chosen ? wish.indexOf(li.getAttribute('data-wl-key')) > -1 : li.hasAttribute('data-wl-sample');
        li.hidden = !show;
        if (show) shown++;
      });
      var box = list.parentNode;
      $('[data-empty]', box).hidden = shown > 0;
      $('[data-wl-note]', box).hidden = chosen;
    });
  }
  doc.addEventListener('click', function (e) {
    var b = e.target.closest('[data-wish]');
    if (!b) return;
    var wish = keyList(WISH);
    var key = b.getAttribute('data-wish');
    var i = wish.indexOf(key);
    if (i > -1) wish.splice(i, 1);
    else if (wish.length >= 40) { toast('Your wishlist is full (40 coffees).'); return; }
    else wish.push(key);
    write(WISH, wish);
    syncWish();
    toast(i > -1 ? 'Removed from your wishlist' : 'Saved to your wishlist');
  });
  $$('[data-wishlist]').forEach(function (list) {
    list.addEventListener('click', function (e) {
      var b = e.target.closest('[data-remove]');
      if (!b) return;
      var li = b.closest('li');
      var wish = keyList(WISH);
      // removing a sample item starts the visitor's own list with the other samples in it
      if (!has(WISH)) wish = $$('[data-wl-sample]', list).map(function (x) { return x.getAttribute('data-wl-key'); });
      write(WISH, wish.filter(function (k) { return k !== li.getAttribute('data-wl-key'); }));
      syncWish();
      toast('Removed from your wishlist');
      var next = $$('[data-wl-key]', list).filter(function (x) { return !x.hidden; })[0];
      if (next) $('button', next).focus(); else { var empty = $('[data-empty] a', list.parentNode) || $('h1'); if (empty) empty.focus(); }
    });
  });
  syncWish();
  window.addEventListener('pageshow', function (e) { if (e.persisted) syncWish(); });
  window.addEventListener('storage', function (e) { if (e.key === WISH) syncWish(); });

  $$('[data-gift]').forEach(function (form) {
    var card = $('[data-gift-card]');
    var val = $('[data-gift-val]');
    var to = $('[data-gift-to]');
    var msg = $('[data-gift-msg]');
    var calc = function () {
      var amount = $('input[name="gift-amount"]:checked', form).value;
      var design = $('input[name="gift-design"]:checked', form);
      val.textContent = money(Number(amount));
      card.style.setProperty('--gc', design.getAttribute('data-color'));
      card.classList.toggle('is-light', design.value !== 'espresso');
      to.textContent = form['gift-to'].value.trim() ? 'For ' + form['gift-to'].value.trim() : 'For someone who loves coffee';
      msg.textContent = form['gift-msg'].value.trim() || 'Any coffee, any café';
      return amount;
    };
    // "Send on": from today (roastery time) up to one year ahead
    var gd = form['gift-date'];
    if (gd) { gd.setAttribute('data-date-years', '1'); dateBounds(gd); }
    form.addEventListener('input', calc);
    form.addEventListener('change', calc);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (gd) dateBounds(gd);
      if (gd && gd.value && (!/^\d{4}-\d{2}-\d{2}$/.test(gd.value) || gd.value < gd.min || gd.value > gd.max)) {
        gd.setCustomValidity('Choose a day from today up to one year ahead.');
      } else if (gd) gd.setCustomValidity('');
      if (!form.checkValidity()) { form.reportValidity(); return; }
      var amount = calc();
      var design = $('input[name="gift-design"]:checked', form);
      var ok = addToCart({ id: 'gift-' + amount + '-' + Date.now(), name: 'Gift card ' + money(Number(amount)), meta: ('For ' + form['gift-to'].value.trim() + (gd && gd.value ? ', send on ' + gd.value : '')).slice(0, 120), price: Number(amount), color: design.getAttribute('data-color') });
      $('[data-form-msg]', form).textContent = ok ? 'Gift card added to your bag (demo: nothing is sent to the recipient).' : 'The gift card was not added. See the message above.';
    });
    calc();
  });

  /* ---------------------------------------- 16 account, tracking, order ahead */
  $$('[data-subcard]').forEach(function (card) {
    var state = $('[data-sub-state]', card);
    var orig = state.textContent;
    on($('[data-sub-skip]', card), 'click', function (e) {
      var b = e.currentTarget;
      var skipped = b.getAttribute('data-skipped') === '1';
      b.setAttribute('data-skipped', skipped ? '0' : '1');
      $('span', b).textContent = skipped ? 'Skip this delivery' : 'Undo skip';
      state.textContent = skipped ? orig : 'Skipped (demo). Next roast ' + card.getAttribute('data-skip-to');
      toast(skipped ? 'Delivery back on (demo)' : 'Delivery skipped (demo, on this page only)');
    });
    on($('[data-sub-pause]', card), 'click', function (e) {
      var b = e.currentTarget;
      var p = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(p));
      $('span', b).textContent = p ? 'Resume subscription' : 'Pause subscription';
      card.classList.toggle('is-paused', p);
      state.textContent = p ? 'Paused (demo, on this page only).' : orig;
      toast(p ? 'Subscription paused (demo)' : 'Subscription resumed (demo)');
    });
  });

  $$('[data-track]').forEach(function (form) {
    var res = $('[data-track-result]');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = $('[data-form-msg]', form);
      if (!form.checkValidity()) { msg.classList.add('is-error'); msg.textContent = 'Please enter your order number and email.'; form.reportValidity(); return; }
      msg.classList.remove('is-error');
      msg.textContent = 'Found it! Sample tracking shown below.';
      $('[data-track-no]', res).textContent = form.order.value.trim().toUpperCase();
      res.classList.remove('is-pop');
      void res.offsetWidth;
      res.classList.add('is-pop');
      res.focus();
    });
  });

  $$('[data-order-ahead]').forEach(function (form) {
    var out = $('[data-oa-total]', form);
    var calc = function () {
      var t = 0;
      $$('[data-oa-price]', form).forEach(function (row) { t += Number(row.getAttribute('data-oa-price')) * (Number($('input', row).value) || 0); });
      out.textContent = money(t);
      return t;
    };
    form.addEventListener('input', calc);
    form.addEventListener('submit', function (e) {
      if (!calc()) {
        e.preventDefault();
        e.stopImmediatePropagation();
        var msg = $('[data-form-msg]', form);
        msg.classList.add('is-error');
        msg.textContent = 'Add at least one drink first.';
      }
    });
    calc();
  });

  /* ------------------------------------------------------------- 17 forms */
  // Forms with data-ajax-form post to their action (assets/php/contact.php or newsletter.php).
  // The live demo sets <meta name="demo-mode" content="1">: forms answer at once and send nothing.
  // Optional Google reCAPTCHA v3: on only when <meta name="recaptcha-site-key"> has a value
  // (paste the secret key into assets/php/recaptcha.php as well).
  // Every PHP form has a hidden "form" field that names its rule in assets/php/form-rules.php.
  // The script load has a 10 second limit; a failed load is tried again on the next send.
  var demoMode = (($('meta[name="demo-mode"]') || {}).content || '') === '1';
  var rcKey = ($('meta[name="recaptcha-site-key"]') || {}).content || '';
  var rcReady = null;
  var FAIL = 'Sorry, the form was not sent. Please try again, or email hello@roastelle.example.';

  function rcToken() {
    if (!rcKey) return Promise.resolve('');
    if (!rcReady) {
      rcReady = new Promise(function (res, rej) {
        var sc = doc.createElement('script');
        var t = setTimeout(function () { rej(new Error('reCAPTCHA timeout')); }, 10000);
        sc.src = '../../../www.google.com/recaptcha/api3398.js?render=' + encodeURIComponent(rcKey);
        sc.async = true;
        sc.onload = function () {
          if (!window.grecaptcha || !window.grecaptcha.ready) { clearTimeout(t); rej(new Error('reCAPTCHA missing')); return; }
          window.grecaptcha.ready(function () { clearTimeout(t); res(); });
        };
        sc.onerror = function () { clearTimeout(t); rej(new Error('reCAPTCHA blocked')); };
        doc.head.appendChild(sc);
      }).catch(function (err) { rcReady = null; throw err; });
    }
    return rcReady.then(function () { return window.grecaptcha.execute(rcKey, { action: 'submit' }); });
  }

  function send(form) {
    if (demoMode) return Promise.resolve({ ok: true, demo: true });
    if (location.protocol === 'file:') {
      return Promise.reject(new Error('Forms need a web server with PHP. Upload the template or use a local server.'));
    }
    // the reCAPTCHA token comes first, then the FormData is built with it
    return rcToken().then(function (t) {
      var fd = new FormData(form);
      if (t) fd.set('g-recaptcha-response', t);
      return fetch(form.action, { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
    }, function () {
      throw new Error('The spam check could not load. Please check your connection and try again.');
    }).then(function (r) {
      return r.json().catch(function () {
        throw new Error('The server did not answer as expected (status ' + r.status + '). Please try again later or email us.');
      });
    }).then(function (j) {
      if (!j || j.ok !== true) throw new Error((j && typeof j.message === 'string' && j.message) || FAIL);
      return j;
    }, function (err) {
      throw new Error(err && err.message && !/Failed to fetch|NetworkError|Load failed/i.test(err.message) ? err.message : FAIL);
    });
  }

  // the time the form was shown: the server refuses forms without it, too fast, or older than 24 hours.
  // A page left open longer gets a fresh stamp when the visitor comes back to a form.
  var stamp = function (scope) { $$('[data-started]', scope).forEach(function (f) { f.value = Math.floor(Date.now() / 1000); }); };
  var STALE = 20 * 3600;
  var stale = function (f) { var st = $('[data-started]', f); return !!st && Date.now() / 1000 - (+st.value || 0) > STALE; };
  var restampStale = function () { $$('form').forEach(function (f) { if (stale(f)) stamp(f); }); };
  doc.addEventListener('focusin', function (e) {
    var f = e.target.closest && e.target.closest('form');
    if (f && stale(f)) stamp(f);
  });
  doc.addEventListener('visibilitychange', function () { if (!doc.hidden) { restampStale(); refreshDates(); } });
  window.addEventListener('pageshow', function () { restampStale(); refreshDates(); });
  // demo forms ship with a disabled submit button, so they cannot be sent without JavaScript
  $$('[data-js-enable]').forEach(function (b) { b.disabled = false; });

  function invalidFirst(form) {
    var bad = null;
    $$('input, select, textarea', form).forEach(function (i) {
      if (i.type === 'hidden' || i.classList.contains('hp') || !i.willValidate) return;
      var ok = i.checkValidity();
      if (i.required || i.value) i.setAttribute('aria-invalid', ok ? 'false' : 'true');
      if (!ok && !bad) bad = i;
    });
    return bad;
  }

  $$('form[data-ajax-form]').forEach(function (form) {
    var started = doc.createElement('input');
    started.type = 'hidden';
    started.name = 'started';
    started.setAttribute('data-started', '');
    form.appendChild(started);
    stamp(form);
    // date fields: the same range as form-check.php, from today (roastery time) up to two years ahead
    $$('input[type="date"]', form).forEach(function (d) {
      if (!d.hasAttribute('data-date-years')) d.setAttribute('data-date-years', '2');
      dateBounds(d);
    });
    form.setAttribute('novalidate', '');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      $$('input[data-date-years]', form).forEach(dateBounds);
      var msg = $('[data-form-msg]', form);
      var bad = invalidFirst(form);
      msg.classList.remove('is-error');
      if (bad) { msg.classList.add('is-error'); msg.textContent = 'Please check the highlighted fields.'; bad.focus(); return; }
      // still too old (the page slept with this field focused): renew it and ask for one more press
      if (stale(form)) {
        stamp(form);
        msg.textContent = 'This page was open for a long time. Please wait a few seconds and press the button again.';
        return;
      }
      var btn = $('[type="submit"]', form);
      if (btn) btn.disabled = true;
      msg.textContent = 'Sending...';
      send(form).then(function (res) {
        if (res.demo) msg.textContent = 'Thank you. This is the live demo, so nothing was sent.';
        else msg.textContent = res.message;   // the server's own words, e.g. a saved message whose e-mail failed
        if (res.saved_only) msg.classList.add('is-error');
        form.reset();
        stamp(form);
        $$('[aria-invalid]', form).forEach(function (i) { i.removeAttribute('aria-invalid'); });
      }).catch(function (err) {
        msg.classList.add('is-error');
        msg.textContent = err.message;
      }).then(function () {
        if (btn) btn.disabled = false;
      });
    });
  });

  // Sign-in, account settings, checkout and order ahead are demos: nothing is sent anywhere,
  // and password or card fields are cleared at once.
  $$('form[data-demo-form], form[data-checkout]').forEach(function (form) {
    form.setAttribute('novalidate', '');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = $('[data-form-msg]', form);
      var bad = invalidFirst(form);
      msg.classList.remove('is-error');
      if (bad) { msg.classList.add('is-error'); msg.textContent = 'Please check the highlighted fields.'; bad.focus(); return; }
      $$('input[type="password"], .cardbox input', form).forEach(function (i) { i.value = ''; });
      if (form.hasAttribute('data-checkout')) {
        if (!cart.length) { msg.classList.add('is-error'); msg.textContent = 'Your bag is empty. Add a coffee first.'; return; }
        // the bag stays as it is: nothing was ordered
        msg.textContent = 'Demo checkout: no order was placed, no payment was taken and nothing was sent. Connect your own shop and payment provider here.';
        return;
      }
      if (form.hasAttribute('data-order-ahead')) {
        msg.textContent = 'Demo: no order was sent to the café and nothing was paid. Connect your own ordering system here.';
        return;
      }
      msg.textContent = 'Demo form: nothing was sent and no account was used. Connect your own user system in a real project.';
    });
  });

  /* ------------------------------------------- 18 lightbox, copy, FAQ menu */
  var lbLinks = $$('[data-lightbox]');
  if (lbLinks.length) {
    var lb = doc.createElement('div');
    lb.className = 'lb';
    lb.hidden = true;
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', 'Photo viewer');
    lb.innerHTML = '<img class="lb__img" alt=""><p class="lb__count" aria-live="polite"></p>' +
      '<button class="lb__btn lb__close" type="button" aria-label="Close photo">&times;</button>' +
      '<button class="lb__btn lb__prev" type="button" aria-label="Previous photo">&lsaquo;</button>' +
      '<button class="lb__btn lb__next" type="button" aria-label="Next photo">&rsaquo;</button>';
    doc.body.appendChild(lb);
    var lbI = 0;
    var lbSet = [];
    var lbFrom = null;
    var lbShow = function (n) {
      lbI = (n + lbSet.length) % lbSet.length;
      var a = lbSet[lbI];
      var im = $('img', a);
      $('.lb__img', lb).src = a.getAttribute('href');
      var alt = a.getAttribute('data-alt') || (im ? im.alt : '');
      $('.lb__img', lb).alt = alt;
      $('.lb__count', lb).textContent = 'Photo ' + (lbI + 1) + ' of ' + lbSet.length + (alt ? ': ' + alt : '');
    };
    var lbClose = function () { lb.hidden = true; setModal(null, false); doc.body.style.overflow = ''; if (lbFrom) lbFrom.focus(); };
    lbLinks.forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        lbFrom = a;
        lbSet = lbLinks.filter(function (o) { return o.getAttribute('data-lightbox') === a.getAttribute('data-lightbox'); });
        lbShow(lbSet.indexOf(a));
        lb.hidden = false;
        setModal(lb, true);
        doc.body.style.overflow = 'hidden';
        $('.lb__close', lb).focus();
      });
    });
    $('.lb__close', lb).addEventListener('click', lbClose);
    $('.lb__prev', lb).addEventListener('click', function () { lbShow(lbI - 1); });
    $('.lb__next', lb).addEventListener('click', function () { lbShow(lbI + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) lbClose(); });
    lb.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') lbClose();
      if (e.key === 'ArrowRight') lbShow(lbI + (rtl() ? -1 : 1));
      if (e.key === 'ArrowLeft') lbShow(lbI - (rtl() ? -1 : 1));
      if (e.key === 'Tab') trap(lb, e);
    });
  }

  $$('[data-copy-link]').forEach(function (b) {
    b.addEventListener('click', function () {
      var done = function () { toast('Link copied'); };
      // fallback when the Clipboard API is missing or refused: copy from a hidden field
      var old = function () {
        var t = doc.createElement('textarea');
        t.value = location.href;
        t.setAttribute('readonly', '');
        t.style.position = 'fixed';
        t.style.opacity = '0';
        doc.body.appendChild(t);
        t.select();
        var ok = false;
        try { ok = doc.execCommand('copy'); } catch (e) { ok = false; }
        t.remove();
        toast(ok ? 'Link copied' : 'Copy did not work here. The page address is in the address bar.');
      };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(location.href).then(done, old); else old();
    });
  });

  $$('[data-spy]').forEach(function (nav) {
    var links = $$('a[href^="#"]', nav);
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) links.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === '#' + en.target.id); });
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    links.forEach(function (a) { var t = doc.getElementById(a.getAttribute('href').slice(1)); if (t) io.observe(t); });
  });

  /* ------------------------------------------------------------ 19 reveal */
  var revealed = $$('[data-reveal]');
  if ('IntersectionObserver' in window && motionOn()) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        var siblings = $$('[data-reveal]', el.parentNode).filter(function (s) { return s.parentNode === el.parentNode; });
        el.style.transitionDelay = Math.min(siblings.indexOf(el), 5) * 90 + 'ms';
        el.classList.add('is-in');
        setTimeout(function () { el.style.transitionDelay = ''; }, 1400);
        io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    revealed.forEach(function (el) { io.observe(el); });
  } else {
    revealed.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ------------------------------------------- 20 café status, today rows */
  // Open or closed is worked out from the opening hours in the roastery's time zone (ROASTELLE_TZ),
  // not the visitor's clock, and refreshed every minute.
  function minutes(hhmm) { var p = hhmm.split(':'); return Number(p[0]) * 60 + Number(p[1]); }
  function cafeStatus() {
    var n = tzNow();
    var t = n.h * 60 + n.mi;
    $$('[data-hours]').forEach(function (cafe) {
      var spec = n.wd === 0 || n.wd === 6 ? cafe.getAttribute('data-weekend') : cafe.getAttribute('data-hours');
      var badge = $('[data-open-status]', cafe);
      if (!badge || !/^\d{2}:\d{2}-\d{2}:\d{2}$/.test(spec || '')) return;
      var span = spec.split('-');
      var open = t >= minutes(span[0]) && t < minutes(span[1]);
      var opensToday = t < minutes(span[0]);
      badge.classList.toggle('is-open', open);
      $('[data-open-text]', badge).textContent = open ? 'Open now, until ' + span[1] : (opensToday ? 'Closed, opens at ' + span[0] : 'Closed for today');
    });
    $$('[data-hours-table] tr').forEach(function (tr) { tr.classList.toggle('is-today', tr.getAttribute('data-day') === String(n.wd)); });
  }
  cafeStatus();
  setInterval(cafeStatus, 60000);
  $$('[data-spots]').forEach(function (list) {
    var d = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][tzNow().wd];
    $$('[data-day="' + d + '"]', list).forEach(function (li) {
      li.classList.add('is-today');
      var p = doc.createElement('span');
      p.className = 'sr-only';
      p.textContent = ' (today)';
      $('.spot__day', li).appendChild(p);
    });
  });

  /* ------------------------------------------- 21 page transition (pour) */
  var pour = $('.pour');
  if (pour) {
    if (sGet('roastelle-pour') === '1') {
      sDel('roastelle-pour');
      if (motionOn()) {
        pour.classList.add('is-entering');
        requestAnimationFrame(function () {
          requestAnimationFrame(function () { pour.classList.add('go'); });
        });
        setTimeout(function () { pour.classList.remove('is-entering', 'go'); }, 900);
      }
    }

    doc.addEventListener('click', function (e) {
      var a = e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      var href = a.getAttribute('href');
      if (!motionOn() || a.target === '_blank' || a.hasAttribute('download') || href.charAt(0) === '#' || /^(mailto|tel|https?):/i.test(href) || !/\.html(\?|#|$)/.test(href)) return;
      if (href.split('#')[0] === location.pathname.split('/').pop()) return;
      e.preventDefault();
      sSet('roastelle-pour', '1');
      pour.classList.add('is-leaving');
      setTimeout(function () { location.href = a.href; }, 520);
    });

    window.addEventListener('pageshow', function (e) {
      if (e.persisted) pour.classList.remove('is-leaving', 'is-entering', 'go');
    });
  }
})();
