/*!
 * MyBonsai (mybonsai.co.uk) – storefront modules v1.0
 * Requires mybonsai-config.js (window.MB_CONFIG) loaded first.
 * Hosted on GitHub, served by jsDelivr (…/mybonsai.min.js is minified automatically).
 * Each module runs inside try/catch: if one breaks, the others keep working.
 * Switch a module off in mybonsai-config.js → modules.{name} = false.
 */
(function () {
  'use strict';
  var C = window.MB_CONFIG;
  if (!C || window.__MB_LOADED__) return;
  window.__MB_LOADED__ = true;

  /* ================= helpers ================= */
  var D = document, H = D.documentElement;
  var M = C.modules || {};
  function log() { if (C.debug && window.console) console.log.apply(console, ['[MyBonsai]'].concat([].slice.call(arguments))); }
  function safe(name, fn) { return function () { try { return fn.apply(this, arguments); } catch (e) { if (window.console) console.warn('[MyBonsai] ' + name + ' failed:', e); } }; }
  function $(s, r) { return (r || D).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || D).querySelectorAll(s)); }
  function first(list, r) { list = [].concat(list || []); for (var i = 0; i < list.length; i++) { var el = $(list[i], r); if (el) return el; } return null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function el(html) { var t = D.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
  function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function ssGet(k, d) { try { var v = sessionStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function isDesktop() { return window.matchMedia('(min-width: 1024px)').matches; }
  function attr(p, name) { var a = (p && p.attributes) || []; for (var i = 0; i < a.length; i++) if ((a[i].name || '').toLowerCase() === String(name).toLowerCase()) return a[i].value || ''; return ''; }
  function inStock(p) { return p && p.inStock !== false && (p.unlimited || p.quantity == null || p.quantity > 0); }
  function priceText(p) { return p.defaultDisplayedPriceFormatted || (C.currency + (p.price != null ? Number(p.price).toFixed(2) : '')); }
  function spLive(s) { return !!(s && s.categoryId); } /* rūšis su įjungta kategorija */
  function speciesBy(key, val) { val = String(val || '').toLowerCase(); return (C.species || []).filter(function (s) { return String(s[key] || '').toLowerCase() === val; })[0] || null; }
  function hasCat(p, id) { return !!(id && p && p.categoryIds && p.categoryIds.indexOf(Number(id)) > -1); }
  function ico(path, size) { return '<svg aria-hidden="true" width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>'; }
  var I = {
    van: '<path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.6"/><circle cx="17.5" cy="17.5" r="1.6"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    leaf: '<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19l7-7"/>'
  };

  /* Ecwid REST (public token: reads enabled products only) */
  var apiCache = {};
  function api(path, params) {
    if (!C.storeId || !C.publicToken || /X{6}/.test(C.publicToken)) return Promise.reject(new Error('storeId/publicToken not set'));
    var q = Object.assign({}, C.apiUrlParams || {}, params || {});
    var qs = Object.keys(q).filter(function (k) { return q[k] !== '' && q[k] != null; }).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(q[k]); }).join('&');
    var url = 'https://app.ecwid.com/api/v3/' + C.storeId + '/' + path + (qs ? '?' + qs : '');
    if (apiCache[url]) return apiCache[url];
    var pr = fetch(url, { headers: { Authorization: 'Bearer ' + C.publicToken } }).then(function (r) { if (!r.ok) throw new Error('API ' + r.status); return r.json(); });
    apiCache[url] = pr;
    pr.catch(function () { delete apiCache[url]; });
    return pr;
  }
  var FIELDS = 'total,items(id,name,url,price,defaultDisplayedPriceFormatted,inStock,quantity,unlimited,categoryIds,thumbnailUrl,imageUrl,subtitle,attributes(name,value),createTimestamp,isGiftCard)';
  function products(params) { return api('products', Object.assign({ enabled: 'true', responseFields: FIELDS }, params)).then(function (d) { return d || { total: 0, items: [] }; }); }

  /* Categories: the config holds URL slugs; their IDs are looked up once via REST (cached 1 h) */
  var CID = {}, CATNAME = {}, CATS_KEY = 'mb_cats_v1';
  function slugOf(c) { return c.customSlug || String(c.url || '').split('?')[0].replace(/\/$/, '').split('/').pop() || ''; }
  var catsReady = (function () {
    function apply(list) {
      var bySlug = {};
      list.forEach(function (c) { bySlug[c.slug] = c.id; CATNAME[c.id] = c.name; });
      Object.keys(C.categories || {}).forEach(function (k) { CID[k] = bySlug[C.categories[k]] || 0; });
      (C.species || []).forEach(function (s) { s.categoryId = bySlug[s.category] || 0; });
      log('categories', CID);
      return CID;
    }
    var c = lsGet(CATS_KEY, null);
    if (c && c.t > Date.now() - 3600000 && c.list && c.list.length) return Promise.resolve(apply(c.list));
    return api('categories', { limit: 100, responseFields: 'items(id,name,url,customSlug)' }).then(function (d) {
      var list = (d.items || []).map(function (x) { return { id: x.id, name: x.name, slug: slugOf(x) }; });
      lsSet(CATS_KEY, { t: Date.now(), list: list });
      return apply(list);
    }).catch(function (e) { log('categories', e); return apply((c && c.list) || []); });
  })();

  /* Care-guide product IDs (cached 1 h) */
  var ARTS_KEY = 'mb_arts_v1';
  function articleIds() {
    return catsReady.then(function () {
      var catId = CID.careGuides;
      if (!catId) return [];
      var c = lsGet(ARTS_KEY, null);
      if (c && c.t > Date.now() - 3600000 && c.cat === catId) return c.ids;
      return api('products', { category: catId, limit: 100, responseFields: 'items(id)' }).then(function (d) {
        var ids = (d.items || []).map(function (i) { return i.id; });
        lsSet(ARTS_KEY, { t: Date.now(), cat: catId, ids: ids });
        return ids;
      }).catch(function () { return (c && c.ids) || []; });
    });
  }

  function storeRoot() { return first(C.selectors.storeRoot); }
  function clearDyn() { $$('.mb-dyn').forEach(function (n) { n.remove(); }); H.classList.remove('mb-article', 'mb-artcat', 'mb-cat-trees', 'mb-hide-subcats', 'mb-sticky-on'); }
  function insertTop(node) { var r = storeRoot(); if (!r) return false; r.insertBefore(node, r.firstChild); return true; }
  function waitFor(selectors, timeout) {
    return new Promise(function (res) {
      var found = first(selectors); if (found) return res(found);
      var done = false, obs = new MutationObserver(function () { var f = first(selectors); if (f && !done) { done = true; obs.disconnect(); res(f); } });
      obs.observe(D.body, { childList: true, subtree: true });
      setTimeout(function () { if (!done) { done = true; obs.disconnect(); res(null); } }, timeout || 6000);
    });
  }
  function go(url) { location.href = url; }
  function openSearch(params) {
    if (window.Ecwid && Ecwid.openPage) { Ecwid.openPage('search', params); return; }
    var qs = Object.keys(params).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&');
    go((C.storeBase || '/products') + '/search?' + qs);
  }

  /* ================= 1. Cookie consent ================= */
  var Consent = {
    get: function () { return lsGet(C.consent.storageKey, null); },
    apply: function (s) {
      var g = { analytics_storage: s.analytics ? 'granted' : 'denied', ad_storage: s.marketing ? 'granted' : 'denied', ad_user_data: s.marketing ? 'granted' : 'denied', ad_personalization: s.marketing ? 'granted' : 'denied' };
      window.dataLayer = window.dataLayer || [];
      if (typeof window.gtag === 'function') window.gtag('consent', 'update', g);
      window.dataLayer.push({ event: 'mb_consent_update', mb_analytics: !!s.analytics, mb_marketing: !!s.marketing });
      var e = Consent.ecwidValue(s);
      var setE = function () { try { if (window.Ecwid && Ecwid.setTrackingConsent) Ecwid.setTrackingConsent(e); } catch (x) {} };
      setE(); onEcwid(setE);
      return e;
    },
    ecwidValue: function (s) { return s.analytics && s.marketing ? 'ACCEPTED' : s.analytics ? 'ANALYTICS_ONLY' : s.marketing ? 'PERSONALIZATION_ONLY' : 'DECLINED'; },
    save: function (a, m) {
      var s = { v: 1, analytics: !!a, marketing: !!m, ts: new Date().toISOString() };
      lsSet(C.consent.storageKey, s); var e = this.apply(s); this.close();
      // Ecwid gives the head config priority over setTrackingConsent; if it did not take the new value, reload once.
      setTimeout(function () { try { var g = window.Ecwid && Ecwid.getTrackingConsent && Ecwid.getTrackingConsent(); if (g && g.userResponse && g.userResponse !== e) location.reload(); } catch (x) {} }, 400);
    },
    close: function () { var b = $('#mb-consent'); if (b) b.hidden = true; closeSheet(); },
    banner: function () {
      if ($('#mb-consent')) { $('#mb-consent').hidden = false; return; }
      var b = el('<div class="mb-consent" id="mb-consent" role="region" aria-label="Cookies">' +
        '<div class="mb-consent__txt"><strong>Cookies, if that is all right</strong>We use essential cookies to run the shop. With your permission we also use analytics and marketing cookies to understand what works and to show you relevant ads. <a href="' + esc(C.consent.policyUrl) + '">Cookie policy</a></div>' +
        '<div class="mb-consent__btns"><button type="button" class="mb-btn mb-btn--line" data-c="settings">Settings</button><button type="button" class="mb-btn mb-btn--line" data-c="reject">Reject all</button><button type="button" class="mb-btn" data-c="accept">Accept all</button></div></div>');
      b.addEventListener('click', function (e) {
        var t = e.target.closest('[data-c]'); if (!t) return;
        var c = t.getAttribute('data-c');
        if (c === 'accept') Consent.save(true, true); else if (c === 'reject') Consent.save(false, false); else Consent.settings();
      });
      D.body.appendChild(b);
    },
    settings: function () {
      var s = this.get() || { analytics: false, marketing: false };
      var row = function (id, title, text, on, dis) { return '<div class="mb-consent-row"><div><strong>' + title + '</strong><span>' + text + '</span></div><label class="mb-switch"><span class="mb-sr">' + title + '</span><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + (dis ? ' disabled' : '') + '><i></i></label></div>'; };
      openSheet('<h2 class="mb-h3" id="mb-sheet-title">Cookie settings</h2>' +
        '<p class="mb-small" style="margin-top:8px">Choose which cookies we may use. You can change this any time from the link in the footer.</p>' +
        row('mb-c-ess', 'Essential', 'Basket, checkout, security and your cookie choice. Always on.', true, true) +
        row('mb-c-an', 'Analytics', 'Anonymous statistics, such as Google Analytics, that show us which pages help.', s.analytics) +
        row('mb-c-mk', 'Marketing', 'Ads on Google, Meta and similar, and measuring whether they work.', s.marketing) +
        '<div class="mb-consent__btns" style="margin-top:20px"><button type="button" class="mb-btn mb-btn--line" data-cs="reject">Reject all</button><button type="button" class="mb-btn" data-cs="save">Save my choice</button></div>', 'mb-consent-modal');
      var sh = $('.mb-sheet');
      sh.addEventListener('click', function (e) {
        var t = e.target.closest('[data-cs]'); if (!t) return;
        if (t.getAttribute('data-cs') === 'reject') Consent.save(false, false); else Consent.save($('#mb-c-an').checked, $('#mb-c-mk').checked);
      });
    },
    init: function () {
      var s = this.get();
      if (s) this.apply(s); else this.banner();
      D.addEventListener('click', function (e) {
        var a = e.target.closest('a[href$="#cookie-settings"], [data-mb-cookie-settings]');
        if (!a) return; e.preventDefault(); Consent.settings();
      });
    }
  };

  /* ================= sheet (modal) ================= */
  var lastFocus = null;
  function openSheet(inner, cls) {
    closeSheet(); lastFocus = D.activeElement;
    var bg = el('<div class="mb-sheet-bg mb-sheetpart"></div>');
    var sh = el('<div class="mb-sheet mb-sheetpart ' + (cls || '') + '" role="dialog" aria-modal="true" aria-labelledby="mb-sheet-title"><button type="button" class="mb-sheet__close" aria-label="Close">×</button>' + inner + '</div>');
    bg.addEventListener('click', closeSheet);
    sh.querySelector('.mb-sheet__close').addEventListener('click', closeSheet);
    D.body.appendChild(bg); D.body.appendChild(sh);
    var f = sh.querySelector('button:not(.mb-sheet__close), a, input'); (f || sh).focus();
  }
  function closeSheet() { $$('.mb-sheetpart').forEach(function (n) { n.remove(); }); if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} } lastFocus = null; }
  D.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });

  /* ================= 2. Footer ================= */
  function buildFooter() {
    if ($('#mb-footer')) return;
    var F = C.footer || {};
    var cols = (F.columns || []).map(function (c) {
      return '<nav class="mb-footer__col" aria-label="' + esc(c.title) + '"><b>' + esc(c.title) + '</b>' + c.links.map(function (l) {
        return l[1] === '#cookie-settings' ? '<button type="button" data-mb-cookie-settings>' + esc(l[0]) + '</button>' : '<a href="' + esc(l[1]) + '">' + esc(l[0]) + '</a>';
      }).join('') + '</nav>';
    }).join('');
    var mail = '<a href="mailto:' + esc(C.contact.email) + '">' + esc(C.contact.email) + '</a>';
    var f = el('<footer class="mb-footer" id="mb-footer"><div class="mb-footer__inner"><div class="mb-footer__top">' +
      '<div class="mb-footer__brand"><img src="' + esc(F.logo) + '" alt="MyBonsai" width="150" height="36" loading="lazy"><em>' + esc(F.tagline) + '</em><p>' + esc(F.text || '').replace('{email}', mail) + '</p>' + (F.social || []).map(function (l) { return '<a href="' + esc(l[1]) + '" rel="noopener" target="_blank">' + esc(l[0]) + '</a>'; }).join(' · ') + '</div>' + cols + '</div>' +
      ((F.payments || []).length ? '<div class="mb-footer__pay">' + F.payments.map(function (p) { return '<span>' + esc(p) + '</span>'; }).join('') + '</div>' : '') +
      '<p class="mb-footer__legal">' + esc(F.legal) + '</p></div></footer>');
    var nat = $('.ins-tile--footer');
    if (nat && nat.parentNode) nat.parentNode.insertBefore(f, nat); else ($('.ins-tiles') || D.body).appendChild(f);
    H.classList.add('mb-has-footer');
  }

  /* ================= 3. Mega menu (desktop) ================= */
  function buildMega() {
    if (!isDesktop() || $('.mb-mega')) return;
    var header = $('.ins-header') || $('header');
    if (!header) return;
    var links = $$('a', header);
    (C.menu || []).forEach(function (m, idx) {
      if (!m.columns) return;
      var a = links.filter(function (x) {
        var t = (x.textContent || '').trim().toLowerCase(), h = x.getAttribute('href') || '';
        return t === m.label.toLowerCase() || (m.url && h.replace(location.origin, '').replace(/\/$/, '') === m.url);
      })[0];
      if (!a) { log('mega: link not found', m.label); return; }
      var cols = m.columns.map(function (c) {
        var items = c.species ? c.species.map(function (slug) { var s = speciesBy('slug', slug); return spLive(s) ? '<li><a href="' + esc(s.url) + '">' + esc(s.name) + ' bonsai<small>' + esc(s.latin) + '</small></a></li>' : ''; }).join('') :
          (c.links || []).map(function (l) { return '<li><a href="' + esc(l[1]) + '">' + esc(l[0]) + '</a></li>'; }).join('');
        return '<div class="mb-mega__col"><h4>' + esc(c.title) + '</h4><ul>' + items + '</ul></div>';
      }).join('');
      for (var pad = m.columns.length; m.cta && pad < 3; pad++) cols += '<div class="mb-mega__col"></div>';
      var cta = m.cta ? '<div class="mb-mega__cta"><span class="mb-eyebrow">' + esc(m.cta.eyebrow) + '</span><strong>' + esc(m.cta.title) + '</strong><p>' + esc(m.cta.text) + '</p><a class="mb-btn mb-btn--gold mb-btn--small" href="' + esc(m.cta.url) + '">' + esc(m.cta.button) + '</a></div>' : '';
      var all = m.columns.some(function (c) { return c.species; }) && C.allSpeciesLink ? '<a class="mb-mega__all" href="' + esc(C.allSpeciesLink[1]) + '">' + esc(C.allSpeciesLink[0]) + ' →</a>' : '';
      var panel = el('<div class="mb mb-mega" id="mb-mega-' + idx + '" role="region" aria-label="' + esc(m.label) + '"><div class="mb-mega__inner" style="' + (m.cta ? '' : 'grid-template-columns: repeat(4, 1fr)') + '">' + cols + cta + all + '</div></div>');
      if (getComputedStyle(header).position === 'static') header.style.position = 'relative';
      header.appendChild(panel);
      var li = a.closest('li') || a.parentNode;
      $$('ul, [class*="submenu"], [class*="dropdown"]', li).forEach(function (n) { if (!n.contains(a)) n.classList.add('mb-native-sub'); });
      a.setAttribute('aria-expanded', 'false'); a.setAttribute('aria-controls', panel.id);
      var t;
      function open() { clearTimeout(t); $$('.mb-mega.is-open').forEach(function (p) { if (p !== panel) p.classList.remove('is-open'); }); panel.classList.add('is-open'); a.setAttribute('aria-expanded', 'true'); }
      function close() { t = setTimeout(function () { panel.classList.remove('is-open'); a.setAttribute('aria-expanded', 'false'); }, 160); }
      [li, panel].forEach(function (n) { n.addEventListener('mouseenter', open); n.addEventListener('mouseleave', close); });
      a.addEventListener('focus', open);
      panel.addEventListener('focusout', function (e) { if (!panel.contains(e.relatedTarget) && e.relatedTarget !== a) close(); });
      D.addEventListener('keydown', function (e) { if (e.key === 'Escape' && panel.classList.contains('is-open')) { panel.classList.remove('is-open'); a.focus(); } });
    });
  }

  /* ================= 4. Search suggestions ================= */
  function expandQuery(q) {
    var l = q.toLowerCase().trim(), out = { q: q.trim(), mapped: '', species: [] };
    var syn = (C.search && C.search.synonyms) || {};
    Object.keys(syn).forEach(function (k) { if (l === k || l.indexOf(k) > -1) out.mapped = syn[k]; });
    (C.species || []).forEach(function (s) {
      var hay = [s.name, s.value, s.latin].concat(s.synonyms || []).map(function (x) { return String(x).toLowerCase(); });
      var hit = hay.some(function (h) { return h.indexOf(l) === 0 || h.split(' ').some(function (w) { return w.indexOf(l) === 0; }) || (l.length > 3 && l.indexOf(h) > -1); });
      if (hit) { out.species.push(s); var exact = (s.synonyms || []).some(function (x) { return String(x).toLowerCase() === l; }); if (exact && !out.mapped) out.mapped = s.value; }
    });
    return out;
  }
  function mark(text, q) {
    var t = esc(text); if (!q) return t;
    var i = String(text).toLowerCase().indexOf(q.toLowerCase());
    return i < 0 ? t : esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  }
  var Search = {
    box: null, input: null, active: -1, reqId: 0,
    sel: function () { return (C.search.inputSelectors || []).join(','); },
    init: function () {
      var self = this;
      D.addEventListener('input', function (e) { if (e.target.matches && e.target.matches(self.sel())) { self.input = e.target; self.run(e.target.value); } });
      D.addEventListener('focusin', function (e) { if (e.target.matches && e.target.matches(self.sel())) { self.input = e.target; if (!e.target.value) self.empty(); } });
      D.addEventListener('keydown', function (e) { if (self.input && e.target === self.input) self.keys(e); });
      D.addEventListener('click', function (e) { if (self.box && !self.box.contains(e.target) && e.target !== self.input) self.hide(); });
      window.addEventListener('resize', debounce(function () { self.place(); }, 100));
    },
    ensure: function () {
      if (!this.box) { this.box = el('<div class="mb-suggest" id="mb-suggest" role="listbox" hidden></div>'); D.body.appendChild(this.box); }
      if (this.input) { this.input.setAttribute('aria-controls', 'mb-suggest'); this.input.setAttribute('aria-autocomplete', 'list'); this.input.setAttribute('autocomplete', 'off'); }
      return this.box;
    },
    place: function () {
      if (!this.box || this.box.hidden || !this.input) return;
      var r = this.input.getBoundingClientRect(), w = Math.min(720, window.innerWidth - 24);
      var left = Math.max(12, Math.min(r.left, window.innerWidth - w - 12));
      this.box.style.top = (r.bottom + window.scrollY + 8) + 'px';
      this.box.style.left = (left + window.scrollX) + 'px';
    },
    show: function (html) { var b = this.ensure(); b.innerHTML = html; b.hidden = false; this.active = -1; this.place(); },
    hide: function () { if (this.box) this.box.hidden = true; },
    empty: function () {
      var pop = (C.search.popular || []).map(function (p) { return '<a href="#" data-q="' + esc(p) + '">' + esc(p) + '</a>'; }).join('');
      var sp = (C.species || []).filter(spLive).slice(0, 8).map(function (s) { return '<a href="' + esc(s.url) + '">' + esc(s.name) + '</a>'; }).join('');
      this.show('<div class="mb-suggest__sec"><p class="mb-suggest__title">Popular searches</p><div class="mb-suggest__chips">' + pop + '</div></div><div class="mb-suggest__sec"><p class="mb-suggest__title">Browse by species</p><div class="mb-suggest__chips">' + sp + '</div></div>');
      this.bindChips();
    },
    bindChips: function () {
      var self = this;
      $$('[data-q]', this.box).forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); self.input.value = a.getAttribute('data-q'); self.submit(); }); });
    },
    run: debounce(function (v) {
      var self = Search, q = (v || '').trim();
      if (q.length < (C.search.minChars || 2)) { if (!q) self.empty(); else self.hide(); return; }
      var x = expandQuery(q), id = ++self.reqId;
      var terms = [q]; if (x.mapped && x.mapped.toLowerCase() !== q.toLowerCase()) terms.push(x.mapped);
      Promise.all(terms.map(function (t) { return products({ keyword: t, searchMethod: 'STOREFRONT', limit: 10 }).catch(function () { return { items: [] }; }); }))
        .then(function (res) { return articleIds().then(function (arts) { return [res, arts]; }); })
        .then(function (pair) {
          if (id !== self.reqId) return;
          var seen = {}, all = [], total = 0;
          pair[0].forEach(function (r) { total = Math.max(total, r.total || 0); (r.items || []).forEach(function (p) { if (!seen[p.id]) { seen[p.id] = 1; all.push(p); } }); });
          var arts = all.filter(function (p) { return pair[1].indexOf(p.id) > -1 || hasCat(p, CID.careGuides); });
          var prods = all.filter(function (p) { return arts.indexOf(p) < 0; }).sort(function (a, b) { return (inStock(b) ? 1 : 0) - (inStock(a) ? 1 : 0); }).slice(0, 5);
          var html = '';
          var liveSp = x.species.filter(spLive);
          if (liveSp.length) html += '<div class="mb-suggest__sec"><p class="mb-suggest__title">Species</p>' + liveSp.slice(0, 3).map(function (s) {
            return '<a class="mb-suggest__row" role="option" href="' + esc(s.url) + '"><span class="mb-suggest__name">' + mark(s.name + ' bonsai', q) + '<span class="mb-suggest__meta"><i>' + esc(s.latin) + '</i></span></span><span class="mb-suggest__price">' + ico(I.arrow, 17) + '</span></a>';
          }).join('') + '</div>';
          if (prods.length) html += '<div class="mb-suggest__sec"><p class="mb-suggest__title">Trees & products</p>' + prods.map(function (p) {
            var meta = [attr(p, C.attributes.latin) || p.subtitle, attr(p, C.attributes.where)].filter(Boolean).join(' · ');
            return '<a class="mb-suggest__row" role="option" href="' + esc(p.url) + '" data-id="' + p.id + '"><img src="' + esc(p.thumbnailUrl || p.imageUrl || '') + '" alt="" loading="lazy"><span class="mb-suggest__name">' + mark(p.name, q) + (meta ? '<span class="mb-suggest__meta">' + esc(meta) + '</span>' : '') + '</span>' +
              (inStock(p) ? '<span class="mb-suggest__price">' + esc(priceText(p)) + '</span>' : '<span class="mb-suggest__sold">FOUND ITS HOME</span>') + '</a>';
          }).join('') + '</div>';
          if (arts.length) html += '<div class="mb-suggest__sec"><p class="mb-suggest__title">Care guides</p>' + arts.slice(0, 3).map(function (p) {
            return '<a class="mb-suggest__row" role="option" href="' + esc(p.url) + '"><img src="' + esc(p.thumbnailUrl || '') + '" alt="" loading="lazy"><span class="mb-suggest__name">' + mark(p.name, q) + '<span class="mb-suggest__meta">Read the guide</span></span></a>';
          }).join('') + '</div>';
          if (!html) html = '<div class="mb-suggest__empty">No matches for “' + esc(q) + '” yet. Press Enter to search everything, or <a href="' + esc(C.urls.finder) + '">try the tree finder</a>.</div>';
          else html += '<a class="mb-suggest__all" href="#" data-all>See all results for “' + esc(x.mapped || q) + '” →</a>';
          self.show(html);
          var all2 = $('[data-all]', self.box); if (all2) all2.addEventListener('click', function (e) { e.preventDefault(); self.submit(); });
        });
    }, 220),
    rows: function () { return this.box ? $$('.mb-suggest__row', this.box) : []; },
    keys: function (e) {
      var rows = this.rows();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!rows.length || this.box.hidden) return; e.preventDefault();
        this.active = (this.active + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length;
        rows.forEach(function (r, i) { r.classList.toggle('is-active', i === Search.active); });
        rows[this.active].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter') {
        if (this.active > -1 && rows[this.active]) { e.preventDefault(); e.stopPropagation(); go(rows[this.active].href); return; }
        var x = expandQuery(this.input.value || '');
        if (x.mapped && window.Ecwid && Ecwid.openPage) { e.preventDefault(); e.stopPropagation(); this.submit(); }
        this.hide();
      } else if (e.key === 'Escape') this.hide();
    },
    submit: function () {
      var v = (this.input && this.input.value || '').trim(); if (!v) return;
      var x = expandQuery(v); this.hide();
      openSearch({ keyword: x.mapped || v });
    }
  };

  /* ================= 4b. Header search bar (canvas: logo · search · icons, menu below) ================= */
  function headerSearch() {
    if ($('.mb-hsearch')) return;
    var row = $('.ins-header__row'); if (!row) return;
    var ph = isDesktop() ? 'Search trees, species, pots, tools' : 'Search trees, pots, tools';
    var f = el('<form class="mb-hsearch" role="search" action="' + esc((C.storeBase || '/products') + '/search') + '"><label class="mb-sr" for="mb-hq">Search the shop</label>' +
      '<input id="mb-hq" class="mb-hsearch__input" type="search" name="keyword" placeholder="' + esc(ph) + '" autocomplete="off">' +
      '<button type="submit" aria-label="Search">' + ico('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', 19) + '</button></form>');
    var input = $('input', f);
    f.addEventListener('submit', function (e) { e.preventDefault(); if (!input.value.trim()) { input.focus(); return; } Search.input = input; Search.submit(); });
    row.appendChild(f);
    H.classList.add('mb-has-hsearch');
  }

  /* ================= 4c. Homepage: Our latest trees (newest trees from the shop, canvas cards) ================= */
  var LFIELDS = 'total,items(id,name,url,price,defaultDisplayedPriceFormatted,inStock,quantity,unlimited,categoryIds,thumbnailUrl,hdThumbnailUrl,imageUrl,subtitle,attributes(name,value),options(name))';
  function shortName(n) { return String(n || '').replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+[–-]\s+[A-Z][a-z]+ [a-z]+.*$/, '').replace(/\s+/g, ' ').trim(); }
  function treeMeta(p) {
    var age = attr(p, C.attributes.age), h = attr(p, C.attributes.height).replace(/\s*incl\.?\s*pot/i, ''), w = attr(p, C.attributes.where);
    if (age && !/^approx/i.test(age)) age = 'Approx. ' + age.replace(/years?/i, 'yrs');
    return [age, h, w].filter(Boolean).join(' · ');
  }
  function latestCard(p) {
    var one = attr(p, C.attributes.treeType).toLowerCase() === String(C.attributes.oneOfAKind || 'One of a kind').toLowerCase();
    var simple = !(p.options && p.options.length) && !one;
    var name = shortName(p.name), latin = attr(p, C.attributes.latin) || p.subtitle || '', meta = treeMeta(p);
    var img = p.hdThumbnailUrl || p.imageUrl || p.thumbnailUrl || '';
    var cta = simple ? '<button type="button" class="mb-latest__cta" data-mb-add="' + p.id + '">Add to basket</button>' : '<a class="mb-latest__cta" href="' + esc(p.url) + '">' + (one ? 'View this tree' : 'Choose options') + '</a>';
    return '<article class="mb-latest__card"><a class="mb-latest__img" href="' + esc(p.url) + '" tabindex="-1" aria-hidden="true"><img src="' + esc(img) + '" alt="" loading="lazy">' +
      '<span class="mb-latest__badge' + (one ? ' is-one' : '') + '">' + (one ? 'ONE OF A KIND' : 'SMALL BATCH') + '</span></a>' +
      '<div class="mb-latest__body"><h3><a href="' + esc(p.url) + '">' + esc(name) + '</a></h3>' + (latin ? '<i>' + esc(latin) + '</i>' : '') + (meta ? '<span class="mb-latest__meta">' + esc(meta) + '</span>' : '') +
      '<div class="mb-latest__foot"><strong>' + esc(priceText(p)) + '</strong>' + cta + '</div></div></article>';
  }
  function latestTrees() {
    $$('[data-mb-latest]').forEach(function (box) {
      if (box.getAttribute('data-mb-done') || !CID.bonsaiTrees) return;
      box.setAttribute('data-mb-done', '1');
      var n = Number(box.getAttribute('data-mb-latest')) || 4;
      api('products', { enabled: 'true', category: CID.bonsaiTrees, includeProductsFromSubcategories: 'true', sortBy: 'ADDED_TIME_DESC', limit: 24, responseFields: LFIELDS }).then(function (d) {
        var items = ((d && d.items) || []).filter(inStock).slice(0, n);
        if (!items.length) { box.removeAttribute('data-mb-done'); return; }
        box.innerHTML = items.map(latestCard).join('');
        box.classList.add('is-ready');
        $$('[data-mb-add]', box).forEach(function (b) {
          b.addEventListener('click', function () {
            var id = Number(b.getAttribute('data-mb-add')), p = items.filter(function (x) { return x.id === id; })[0];
            if (!(window.Ecwid && Ecwid.Cart && Ecwid.Cart.addProduct)) { go(p.url); return; }
            b.disabled = true; b.textContent = 'Adding…';
            Ecwid.Cart.addProduct({ id: id, quantity: 1, callback: function (ok) {
              if (!ok) { go(p.url); return; }
              var a = el('<a class="mb-latest__cta is-added" href="' + esc((C.storeBase || '/products') + '/cart') + '">Added ✓ View basket</a>');
              b.replaceWith(a);
            } });
          });
        });
      }).catch(function (e) { box.removeAttribute('data-mb-done'); log('latest', e); });
    });
  }

  /* ================= 5. Search page: guides strip, no results, finder header ================= */
  function searchPage(page) {
    var kw = (page.keywords || '').trim();
    var fr = ssGet('mb_finder', null);
    if (fr && Date.now() - fr.ts < 120000 && M.finder) {
      ssSet('mb_finder', null);
      insertTop(el('<div class="mb mb-dyn mb-finderhead"><div><strong>Trees for you</strong><p>Your answers: ' + esc(fr.labels.join(' · ')) + (fr.note ? '. ' + esc(fr.note) : '') + '</p></div><a href="' + esc(C.urls.finder) + '">Change my answers</a></div>'));
    }
    if (!kw) return;
    var x = expandQuery(kw);
    articleIds().then(function (arts) {
      var tasks = [products({ keyword: kw, searchMethod: 'STOREFRONT', limit: 100, responseFields: 'total,items(id,categoryIds)' })];
      if (CID.careGuides) tasks.push(products({ keyword: kw, searchMethod: 'STOREFRONT', category: CID.careGuides, limit: 3 }));
      return Promise.all(tasks).then(function (r) {
        var nonArt = (r[0].items || []).filter(function (p) { return arts.indexOf(p.id) < 0 && !hasCat(p, CID.careGuides); }).length;
        var guides = r[1] ? r[1].items || [] : [];
        if (guides.length) {
          insertTop(el('<div class="mb mb-dyn mb-searchbox"><h2 class="mb-h3">Care guides for “' + esc(kw) + '”</h2><div class="mb-arts">' + guides.map(function (g) {
            return '<a class="mb-art" href="' + esc(g.url) + '"><img src="' + esc(g.thumbnailUrl || '') + '" alt="" loading="lazy"><span><small>CARE GUIDE</small><strong>' + esc(g.name) + '</strong></span></a>';
          }).join('') + '</div></div>'));
        }
        if (nonArt === 0) {
          var did = x.mapped && x.mapped.toLowerCase() !== kw.toLowerCase() ? '<p class="mb-lead" style="margin-top:10px">Did you mean <a href="#" data-mb-kw="' + esc(x.mapped) + '"><b>' + esc(x.mapped) + '</b></a>?</p>' : '';
          var pop = (C.search.popular || []).map(function (p) { return '<a class="mb-pill" href="#" data-mb-kw="' + esc(p) + '">' + esc(p) + '</a>'; }).join('');
          var sp = (C.species || []).filter(spLive).map(function (s) { return '<a class="mb-pill" href="' + esc(s.url) + '">' + esc(s.name) + '</a>'; }).join('');
          var wa = C.contact.whatsapp ? 'https://wa.me/' + C.contact.whatsapp + '?text=' + encodeURIComponent('Hi, I am looking for: ' + kw) : '';
          var nr = el('<div class="mb mb-dyn mb-noresults"><h2 class="mb-h2">No results for “' + esc(kw) + '”</h2>' + did +
            '<p class="mb-lead" style="margin-top:10px">We sell bonsai trees, soil and care supplies, and nothing called “' + esc(kw) + '” yet. Check the spelling, or try one of these.</p>' +
            '<p class="mb-label" style="margin-top:22px">Popular searches:</p><div class="mb-pills">' + pop + '</div>' +
            '<p class="mb-label" style="margin-top:22px">Browse by species</p><div class="mb-pills">' + sp + '</div>' +
            '<div class="mb-pills" style="margin-top:26px"><a class="mb-btn" href="' + esc(C.urls.finder) + '">Find my tree</a>' + (wa ? '<a class="mb-btn mb-btn--line" href="' + esc(wa) + '" target="_blank" rel="noopener">' + ico(I.chat, 18) + ' Ask a bonsai keeper</a>' : '') + '</div></div>');
          nr.addEventListener('click', function (e) { var a = e.target.closest('[data-mb-kw]'); if (!a) return; e.preventDefault(); openSearch({ keyword: a.getAttribute('data-mb-kw') }); });
          insertTop(nr);
        }
      });
    }).catch(function (e) { log('search page', e); });
  }

  /* ================= 6. Articles (care guides as products) ================= */
  function markArticleCards(arts) {
    $$(C.selectors.gridItem).forEach(function (card) {
      var m = (card.className.match(/grid-product--id-(\d+)/) || [])[1];
      if (!m) { var a = card.querySelector('a[href]'); var h = a && a.getAttribute('href') || ''; m = (h.match(/-p(\d+)(?:$|[/?#])/) || [])[1]; }
      if (m && arts.indexOf(Number(m)) > -1) card.classList.add('mb-artcard');
    });
  }
  function articlesOnPage(page) {
    return articleIds().then(function (arts) {
      if (page.type === 'PRODUCT' && arts.indexOf(Number(page.productId)) > -1) H.classList.add('mb-article');
      if (page.type === 'CATEGORY' && Number(page.categoryId) === Number(CID.careGuides)) H.classList.add('mb-artcat');
      if (page.type === 'CATEGORY' || page.type === 'SEARCH') { markArticleCards(arts); setTimeout(function () { markArticleCards(arts); }, 800); }
      return arts;
    });
  }

  /* ================= 7. Product page ================= */
  function londonParts(d) {
    var f = new Intl.DateTimeFormat('en-GB', { timeZone: C.delivery.timeZone || 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' });
    var o = {}; f.formatToParts(d || new Date()).forEach(function (p) { o[p.type] = p.value; });
    return { y: +o.year, m: +o.month, d: +o.day, hh: +o.hour, mm: +o.minute };
  }
  function iso(dt) { return dt.toISOString().slice(0, 10); }
  function addDays(dt, n) { var x = new Date(dt.getTime()); x.setUTCDate(x.getUTCDate() + n); return x; }
  function deliveryEstimate() {
    var R = C.delivery, p = londonParts(), today = new Date(Date.UTC(p.y, p.m - 1, p.d));
    var hol = R.holidays || [], cut = String(R.cutoff || '14:00').split(':'), cutMin = (+cut[0]) * 60 + (+cut[1] || 0), nowMin = p.hh * 60 + p.mm;
    var paused = R.pausedUntil ? new Date(R.pausedUntil + 'T00:00:00Z') : null;
    function isDispatch(dt) { return R.dispatchDays.indexOf(dt.getUTCDay()) > -1 && hol.indexOf(iso(dt)) < 0 && (!paused || dt >= paused); }
    function isWork(dt) { var w = dt.getUTCDay(); return w > 0 && w < 6 && hol.indexOf(iso(dt)) < 0; }
    var disp = today, sameDay = isDispatch(today) && nowMin < cutMin;
    if (!sameDay) { disp = addDays(today, 1); for (var i = 0; i < 30 && !isDispatch(disp); i++) disp = addDays(disp, 1); }
    var td = [].concat(R.transitDays || 1), arr = disp, n = Number(td[td.length - 1]) || 1;
    while (n > 0) { arr = addDays(arr, 1); if (isWork(arr)) n--; }
    var fmt = function (dt) { return dt.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }); };
    var left = cutMin - nowMin, h = Math.floor(left / 60), mi = left % 60;
    return { sameDay: sameDay, left: (h ? h + ' h ' : '') + mi + ' min', dispatch: fmt(disp), arrive: fmt(arr), tomorrow: iso(disp) === iso(addDays(today, 1)) };
  }
  function deliveryHtml() {
    var e = deliveryEstimate();
    var main = e.sameDay ? 'Order in the next <strong>' + e.left + '</strong> and it arrives by <strong>' + e.arrive + '</strong>.' :
      'Order now and we dispatch it ' + (e.tomorrow ? 'tomorrow' : 'on ' + e.dispatch) + '. It arrives by <strong>' + e.arrive + '</strong>.';
    return '<div class="mb mb-dyn mb-delivery" id="mb-delivery">' + ico(I.van, 22) + '<div>' + main + '<small>Tracked UK delivery, carefully packed. ' + esc(C.delivery.remoteNote || '') + ' <a href="' + esc(C.urls.delivery) + '">How we work out the date</a></small></div></div>';
  }
  var deliveryTimer = null;

  function askSheet(p) {
    var url = location.href.split('#')[0];
    var name = p ? p.name : D.title;
    var msg = 'Hi, I have a question about ' + name + (p && inStock(p) ? ' (' + priceText(p) + ')' : '') + ': ' + url;
    var wa = C.contact.whatsapp ? 'https://wa.me/' + C.contact.whatsapp + '?text=' + encodeURIComponent(msg) : '';
    var mail = 'mailto:' + C.contact.email + '?subject=' + encodeURIComponent('Question about ' + name) + '&body=' + encodeURIComponent(msg + '\n\n');
    var sub = p ? [attr(p, C.attributes.treeType), inStock(p) ? priceText(p) : 'Found its home'].filter(Boolean).join(' · ') : '';
    openSheet('<h2 class="mb-h3" id="mb-sheet-title">Ask about this tree</h2>' +
      (p ? '<div class="mb-sheet__tree"><img src="' + esc(p.thumbnailUrl || '') + '" alt=""><div><strong>' + esc(name) + '</strong><br><span>' + esc(sub) + '</span></div></div>' : '') +
      '<div class="mb-sheet__opts">' + (wa ? '<a class="mb-btn" href="' + esc(wa) + '" target="_blank" rel="noopener">' + ico(I.chat, 20) + ' WhatsApp a bonsai keeper</a>' : '') +
      '<a class="mb-btn mb-btn--line" href="' + esc(mail) + '">' + ico(I.mail, 20) + ' Email ' + esc(C.contact.email) + '</a></div>' +
      '<p class="mb-sheet__note">' + esc(C.contact.replyNote || '') + ' The link to this tree is added to your message.</p>');
  }
  D.addEventListener('click', function (e) {
    var a = e.target.closest('[data-mb-ask]'); if (!a) return; e.preventDefault(); askSheet(window.__mbProduct || null);
  });

  /* Species follow: the Omnisend forms live on the Instant Site page C.follow.pageUrl (one form per species) */
  function followUrl(sp) { return C.follow.pageUrl + (sp ? '?species=' + encodeURIComponent(sp.slug) + '#follow-' + sp.slug : ''); }
  function followCta(sp, variant) {
    var name = sp ? (sp.inText || sp.name.toLowerCase()) : 'new';
    return el('<div class="mb mb-follow ' + (variant || '') + '"><h3 class="mb-h3" style="font-size:20px">' + (sp ? 'New ' + esc(name) + ' trees, straight to your inbox' : 'New trees, straight to your inbox') + '</h3>' +
      '<p class="mb-small" style="margin-top:6px">When at least three new trees you follow arrive, we send one email with all of them. Never more than one a week.</p>' +
      '<a class="mb-btn mb-btn--small" style="margin-top:14px" href="' + esc(followUrl(sp)) + '" data-mb-follow="' + esc(sp ? sp.slug : '') + '">' + (sp ? 'Follow ' + esc(sp.inText || sp.name.toLowerCase()) : 'Choose species to follow') + '</a></div>');
  }
  D.addEventListener('click', function (e) {
    var a = e.target.closest('[data-mb-follow]'); if (!a) return;
    window.dataLayer = window.dataLayer || []; window.dataLayer.push({ event: 'mb_follow_click', mb_species: a.getAttribute('data-mb-follow') });
  });
  /* Follow page: show the form of the chosen species (?species=… or #follow-…) */
  function followPage() {
    var root = $('.mb-followpage'); if (!root) return;
    function show(slug) {
      var box = slug && $('#follow-' + slug, root);
      $$('.mb-followbox', root).forEach(function (b) { b.classList.toggle('is-active', b === box); });
      $$('.mb-followpick a', root).forEach(function (a) { a.setAttribute('aria-current', a.getAttribute('href') === '#follow-' + slug ? 'true' : 'false'); });
      root.classList.toggle('has-active', !!box);
    }
    var q = (location.search.match(/[?&]species=([a-z0-9-]+)/) || [])[1] || (location.hash.match(/^#follow-([a-z0-9-]+)/) || [])[1];
    show(q);
    root.addEventListener('click', function (e) { var a = e.target.closest('.mb-followpick a'); if (!a) return; e.preventDefault(); var s = a.getAttribute('href').replace('#follow-', ''); show(s); try { history.replaceState(null, '', '?species=' + s + '#follow-' + s); } catch (x) {} var box = $('#follow-' + s, root); if (box) box.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    window.addEventListener('omnisendForms', function (ev) {
      try { if (ev.detail && /submit/i.test(ev.detail.type || '')) { var act = $('.mb-followbox.is-active', root); window.dataLayer = window.dataLayer || []; window.dataLayer.push({ event: 'mb_follow_species', mb_species: act ? act.id.replace('follow-', '') : '' }); } } catch (x) {}
    });
  }

  /* Product page per canvas: care at a glance, specs, details (species data can be overridden in config: C.care) */
  var CARE = Object.assign({
    'chinese-elm': ['Bright window or sheltered garden', 'When the top of the soil feels dry', 'Indoors, or outside with frost protection', 'chinese-elm-bonsai-care'],
    'ficus': ['Bright window, no hot midday sun', 'When the top of the soil feels dry', 'Indoors all year, away from radiators', 'ficus-bonsai-care'],
    'carmona': ['The brightest window you have', 'Keep evenly moist, never soggy', 'Indoors, above 12 °C', 'carmona-bonsai-care'],
    'zanthoxylum': ['Bright window', 'When the top of the soil feels dry', 'Indoors, above 10 °C', 'zanthoxylum-bonsai-care'],
    'araucaria': ['Bright, indirect light', 'Keep lightly moist', 'Indoors, cool and bright', ''],
    'ligustrum': ['Bright window or garden', 'When the top of the soil feels dry', 'Outdoors with frost shelter, or indoors', ''],
    'japanese-maple': ['Morning sun, afternoon shade', 'Keep moist, daily in summer', 'Outdoors, shelter the pot from hard frost', 'japanese-maple-bonsai-care'],
    'juniper': ['Full sun, outdoors', 'When the top of the soil feels dry', 'Outdoors all year, hardy', 'juniper-bonsai-care'],
    'pine': ['Full sun, outdoors', 'Let the top dry slightly between waterings', 'Outdoors all year, hardy', ''],
    'ginkgo': ['Sun or part shade, outdoors', 'Keep moist in summer', 'Outdoors, bare in winter', ''],
    'buxus': ['Part shade, outdoors', 'Keep lightly moist', 'Outdoors, hardy', '']
  }, C.care || {});
  var PI = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    drop: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>',
    snow: '<path d="M12 2v20M4.9 7l14.2 10M4.9 17l14.2-10"/>',
    leaf: I.leaf, box: '<path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7"/>', camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'
  };
  function productPlus(p, sp, one) {
    var side = $('.product-details__sidebar'), titleW = $('.product-details__product-title-wrapper') || first(C.selectors.productTitle);
    if (!side || !titleW || $('.mb-pbadge')) return;
    H.classList.add('mb-pd'); if (one) H.classList.add('mb-pd-one');
    var type = attr(p, C.attributes.treeType), sold = !inStock(p);
    if (type) titleW.parentNode.insertBefore(el('<span class="mb mb-dyn mb-pbadge' + (one ? ' is-one' : '') + '">' + (one ? (sold ? 'ONE OF A KIND · SOLD' : 'ONE OF A KIND · ONLY 1') : 'SMALL BATCH') + '</span>'), titleW);
    var latin = attr(p, C.attributes.latin) || p.subtitle || '', age = attr(p, C.attributes.age), where = attr(p, C.attributes.where);
    var meta = [age ? 'approx. ' + age.replace(/^approx\.?\s*/i, '') + ' old' : '', where ? where.toLowerCase() + ' tree' : ''].filter(Boolean);
    if (latin || meta.length) titleW.parentNode.insertBefore(el('<p class="mb mb-dyn mb-pmeta">' + (latin ? '<i>' + esc(latin) + '</i>' : '') + (latin && meta.length ? ' · ' : '') + esc(meta.join(' · ')) + '</p>'), titleW.nextSibling);
    var priceRow = $('.product-details__product-price-row');
    if (type && priceRow) priceRow.parentNode.insertBefore(el('<div class="mb mb-dyn mb-ppromise"><img src="' + esc((C.footer.logo || '').replace(/[^/]+$/, 'seal-red.png')) + '" alt="" width="46" height="46">' +
      (one ? '<span><b>The tree you see is the tree you get.</b> A bonsai keeper checks it and packs it by hand before it leaves us.</span>' : '<span><b>Grown in a small batch.</b> Yours will be very like the one shown, but never identical.</span>') + '</div>'), priceRow.nextSibling);
    var gal = $('.details-gallery__wrap-inner') || $('.product-details__gallery');
    if (type && gal) gal.appendChild(el('<div class="mb mb-dyn mb-pgnote">' + ico(PI.camera, 22) + (one ? '<span>These are photos of <b>this exact tree</b>. Want another angle? <a href="#" data-mb-ask>Ask us</a> and we will photograph it for you.</span>' :
      '<span><b>Typical tree shown.</b> Trees in this batch vary slightly in shape and size.</span>') + '</div>'));
    var panel = $('.product-details__action-panel') || $('.details-product-purchase');
    var key = sp && sp.slug, care = key && CARE[key];
    var html = '';
    if (care) {
      var lvl = attr(p, C.attributes.care) || attr(p, 'Care level');
      html += '<div class="mb-glance" aria-label="Care at a glance">' + [[PI.sun, 'LIGHT', care[0]], [PI.drop, 'WATER', care[1]], [PI.snow, 'WINTER', care[2]], [PI.leaf, 'LEVEL', lvl ? (/beginner/i.test(lvl) ? 'Beginner friendly' : lvl) : '']].filter(function (x) { return x[2]; }).map(function (x) {
        return '<div>' + ico(x[0], 22) + '<small>' + x[1] + '</small><span>' + esc(x[2]) + '</span></div>'; }).join('') + '</div>';
    }
    var specs = [['SPECIES', attr(p, C.attributes.species)], ['AGE', age ? 'Approx. ' + age.replace(/^approx\.?\s*/i, '') : ''], ['HEIGHT', attr(p, C.attributes.height)], ['WHERE IT LIVES', where]].filter(function (x) { return x[1]; });
    if (specs.length > 1) html += '<dl class="mb-specs">' + specs.map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl>';
    if (html && panel) panel.parentNode.insertBefore(el('<div class="mb mb-dyn mb-pcare">' + html + '</div>'), panel.nextSibling);
    var descSec = $('.product-details__sidebar .collapsible-section');
    if (descSec) {
      H.classList.add('mb-pd-open');
      var t = $('.collapsible-section__title', descSec); if (t) t.textContent = 'About this tree';
      var host = descSec.parentNode, guide = care && care[3] ? (C.storeBase || '/products') + '/' + care[3] : (where && /out/i.test(where) && !/in/i.test(where) ? (C.storeBase || '/products') + '/outdoor-bonsai-winter-uk' : (C.storeBase || '/products') + '/indoor-bonsai-light');
      var more = (type ? '<details class="mb-pdet"><summary>Care</summary><p>' + (care ? esc(care[0]) + '. Water ' + esc(care[1].charAt(0).toLowerCase() + care[1].slice(1)) + '. ' : '') + '<a href="' + esc(guide) + '">Read the full ' + esc(sp ? (sp.inText || sp.name.toLowerCase()) : 'bonsai') + ' care guide</a>.</p></details>' : '') +
        '<details class="mb-pdet"><summary>What is in the box</summary><p>' + (type ? 'Your tree in its pot, packed upright in a sturdy box marked as a live plant, so it arrives settled.' : 'Your order, carefully packed in a sturdy box.') + '</p></details>' +
        '<details class="mb-pdet"><summary>Delivery and returns</summary><p>Tracked UK delivery. We dispatch Monday to Wednesday, so trees never wait in a depot over the weekend. <a href="' + esc(C.urls.delivery) + '">Delivery</a> · <a href="' + esc(C.urls.returns) + '">Returns</a></p></details>';
      host.parentNode.insertBefore(el('<div class="mb mb-dyn mb-pdets">' + more + '</div>'), host.nextSibling);
    }
  }

  /* Gift card page per canvas: card with the chosen amount, amount pills, gift trees below */
  function giftPage(p) {
    if ($('.mb-gcardp')) return;
    H.classList.add('mb-gift', 'mb-pd', 'mb-pd-open');
    var titleW = $('.product-details__product-title-wrapper') || first(C.selectors.productTitle);
    if (titleW) titleW.parentNode.insertBefore(el('<span class="mb mb-dyn mb-geyebrow">GIFTS</span>'), titleW);
    var gal = $('.product-details__gallery'), logo = C.footer.logo || '', seal = logo.replace(/[^/]+$/, 'seal-red.png');
    if (gal) gal.appendChild(el('<div class="mb mb-dyn mb-gcardp"><div class="mb-gcard" role="img" aria-label="MyBonsai e-gift card"><span class="mb-gcard__r1"></span><span class="mb-gcard__r2"></span>' +
      '<img class="mb-gcard__logo" src="' + esc(logo) + '" alt=""><div class="mb-gcard__b"><div><small>E-GIFT CARD</small><strong class="mb-gcard__amt"></strong></div><img class="mb-gcard__seal" src="' + esc(seal) + '" alt=""></div></div></div>'));
    function amount() {
      var c = $('.details-product-options input[type="radio"]:checked'), a = $('.mb-gcard__amt');
      if (a) a.textContent = c ? String(c.value).replace(/\.00$/, '') : '£25';
    }
    amount(); setTimeout(amount, 800);
    if (!giftPage.bound) { giftPage.bound = true; D.addEventListener('change', function (e) { if (e.target.matches && e.target.matches('.details-product-options input')) setTimeout(amount, 50); }); }
    var t = $('.product-details__sidebar .collapsible-section__title'); if (t) t.textContent = 'How it works';
    var tile = $('.ins-tile--product-browser') || (storeRoot() && storeRoot().parentNode);
    if (tile && CID.gifts) {
      api('products', { enabled: 'true', category: CID.gifts, includeProductsFromSubcategories: 'true', sortBy: 'ADDED_TIME_DESC', limit: 24, responseFields: LFIELDS }).then(function (d) {
        var items = ((d && d.items) || []).filter(function (x) { return inStock(x) && !x.isGiftCard && x.id !== p.id; }).slice(0, 4);
        if (!items.length || $('.mb-gifttrees')) return;
        var sec = el('<section class="mb mb-dyn mb-sec mb-gifttrees" aria-labelledby="mb-gt-h"><div class="mb-wrap"><div class="mb-head"><div><span class="mb-eyebrow">Prefer to send a tree?</span><h2 class="mb-h2" id="mb-gt-h">Gift trees they will love</h2></div><a class="mb-head__link" href="' + esc(C.urls.gifts) + '">Shop all gifts →</a></div><div class="mb-latest is-ready">' + items.map(latestCard).join('') + '</div></div></section>');
        tile.parentNode.insertBefore(sec, tile.nextSibling);
        $$('[data-mb-add]', sec).forEach(function (b) {
          b.addEventListener('click', function () {
            var id = Number(b.getAttribute('data-mb-add')), it = items.filter(function (x) { return x.id === id; })[0];
            if (!(window.Ecwid && Ecwid.Cart && Ecwid.Cart.addProduct)) { go(it.url); return; }
            b.disabled = true; b.textContent = 'Adding…';
            Ecwid.Cart.addProduct({ id: id, quantity: 1, callback: function (ok) { if (!ok) { go(it.url); return; } b.replaceWith(el('<a class="mb-latest__cta is-added" href="' + esc((C.storeBase || '/products') + '/cart') + '">Added ✓ View basket</a>')); } });
          });
        });
      }).catch(function (e) { log('gift trees', e); });
    }
  }

  function productPage(page) {
    var id = Number(page.productId);
    if (H.classList.contains('mb-article')) return;
    if (M.recent) Recent.add(id);
    products({ productId: id }).then(function (d) {
      var p = (d.items || [])[0]; if (!p) return;
      window.__mbProduct = p;
      waitFor(C.selectors.purchase, 6000).then(function (purchase) {
        var anchor = purchase || first(C.selectors.productTitle);
        if (!anchor) { log('product: no anchor'); return; }
        var spv = attr(p, C.attributes.species), sp = speciesBy('value', spv);
        var one = attr(p, C.attributes.treeType).toLowerCase() === String(C.attributes.oneOfAKind).toLowerCase();
        var after = anchor;
        function put(node) { after.parentNode.insertBefore(node, after.nextSibling); after = node; }
        if (p.isGiftCard) { safe('giftPage', giftPage)(p); return; }
        if (M.productPlus !== false) safe('productPlus', productPlus)(p, sp, one);
        if (inStock(p)) { put(el('<button type="button" class="mb-dyn mb-askbtn mb-askbtn--big" data-mb-ask>' + ico(I.chat, 18) + ' Ask about this tree</button>')); put(el('<p class="mb-dyn mb-asknote">Email a bonsai keeper · ' + esc((C.contact.replyNote || '').replace(/^A bonsai keeper replies /i, 'replies ')) + '</p>')); }
        if (inStock(p)) {
          var dl = el(deliveryHtml()); put(dl);
          clearInterval(deliveryTimer);
          deliveryTimer = setInterval(function () { var cur = $('#mb-delivery'); if (cur) cur.outerHTML = deliveryHtml(); else clearInterval(deliveryTimer); }, 60000);
        } else if (one) {
          var panel = el('<div class="mb mb-dyn mb-sold"><span class="mb-sold__badge">FOUND ITS HOME</span><h2 class="mb-h3">This tree has found its home</h2>' +
            '<p class="mb-small">Every one-of-a-kind tree is sold only once. ' + (sp ? 'Here are the ' + esc(sp.inText || sp.name.toLowerCase()) + ' trees we have now, or follow ' + esc(sp.inText || sp.name.toLowerCase()) + ' and we will tell you when new ones arrive.' : 'Browse similar trees, or ask us to find one for you.') + '</p>' +
            '<div class="mb-sold__actions">' + (spLive(sp) ? '<a class="mb-btn" href="' + esc(sp.url) + '">See all ' + esc(sp.inText || sp.name.toLowerCase()) + ' trees</a>' : '<a class="mb-btn" href="' + esc(C.urls.bonsaiTrees) + '">See all trees</a>') +
            '<button type="button" class="mb-btn mb-btn--line" data-mb-ask>Ask us to find one</button></div></div>');
          if (M.follow) panel.appendChild(followCta(sp));
          put(panel);
        }
        if (!inStock(p)) { var ask = el('<button type="button" class="mb-dyn mb-askbtn" data-mb-ask>' + ico(I.chat, 18) + ' Ask about this tree</button>'); put(ask); }
        if (inStock(p) && M.sticky) Sticky.init(p);
      });
      if (M.recent) Recent.render(id);
    }).catch(function (e) { log('product', e); });
  }

  /* ================= 8. Sticky add to basket (mobile) ================= */
  var Sticky = {
    obs: null,
    init: function (p) {
      this.destroy();
      if (isDesktop()) return;
      var btn = first(C.selectors.addToBag); if (!btn) return;
      var bar = el('<div class="mb mb-dyn mb-sticky" id="mb-sticky" aria-hidden="true"><img src="' + esc(p.thumbnailUrl || '') + '" alt=""><div class="mb-sticky__txt"><span class="mb-sticky__name">' + esc(p.name) + '</span><span class="mb-sticky__price">' + esc(priceText(p)) + '</span></div><button type="button" class="mb-btn" tabindex="-1">Add to basket</button></div>');
      bar.querySelector('button').addEventListener('click', function () { btn.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(function () { btn.click(); }, 350); });
      D.body.appendChild(bar);
      this.obs = new IntersectionObserver(function (en) {
        var e = en[0], on = !e.isIntersecting && e.boundingClientRect.top < 0;
        bar.classList.toggle('is-on', on); bar.setAttribute('aria-hidden', on ? 'false' : 'true');
        bar.querySelector('button').tabIndex = on ? 0 : -1;
        H.classList.toggle('mb-sticky-on', on);
      });
      this.obs.observe(btn);
    },
    destroy: function () { if (this.obs) { this.obs.disconnect(); this.obs = null; } var b = $('#mb-sticky'); if (b) b.remove(); }
  };

  /* ================= 9. Recently viewed ================= */
  var Recent = {
    key: 'mb_recent_v1',
    add: function (id) { var l = lsGet(this.key, []).filter(function (x) { return x !== id; }); l.unshift(id); lsSet(this.key, l.slice(0, 12)); },
    render: function (currentId, target) {
      var ids = lsGet(this.key, []).filter(function (x) { return x !== currentId; }).slice(0, 8);
      if (ids.length < 2) return;
      Promise.all([products({ productId: ids.join(',') }), articleIds()]).then(function (r) {
        var map = {}; (r[0].items || []).forEach(function (p) { map[p.id] = p; });
        var list = ids.map(function (i) { return map[i]; }).filter(function (p) { return p && r[1].indexOf(p.id) < 0; });
        if (list.length < 2) return;
        var box = el('<section class="mb mb-dyn mb-recent" aria-label="Recently viewed"><h2 class="mb-h3">Recently viewed</h2><div class="mb-recent__row">' + list.map(function (p) {
          return '<a class="mb-recent__item" href="' + esc(p.url) + '"><img src="' + esc(p.thumbnailUrl || '') + '" alt="' + esc(p.name) + '" loading="lazy"><span class="mb-recent__body"><span class="mb-recent__name">' + esc(p.name) + '</span>' + (inStock(p) ? '<span class="mb-recent__price">' + esc(priceText(p)) + '</span>' : '<span class="mb-recent__sold">FOUND ITS HOME</span>') + '</span></a>';
        }).join('') + '</div></section>');
        var t = target || first(C.selectors.productRoot) || storeRoot(); if (!t) return;
        if (target) t.appendChild(box); else t.parentNode.insertBefore(box, t.nextSibling);
      }).catch(function (e) { log('recent', e); });
    }
  };

  /* ================= 10. Cart: tree sold while in basket ================= */
  function cartCheck() {
    if (!(window.Ecwid && Ecwid.Cart && Ecwid.Cart.get)) return;
    Ecwid.Cart.get(function (cart) {
      var items = (cart && cart.items) || []; if (!items.length) return;
      var ids = items.map(function (i) { return i.product && i.product.id; }).filter(Boolean);
      products({ productId: ids.join(',') }).then(function (d) {
        var map = {}; (d.items || []).forEach(function (p) { map[p.id] = p; });
        var sold = items.filter(function (i) { var p = map[i.product.id]; return p && (p.inStock === false || (!p.unlimited && p.quantity != null && p.quantity < i.quantity)); });
        if (!sold.length) return;
        var names = sold.map(function (i) { return i.product.name; });
        var sp = sold.map(function (i) { return speciesBy('value', attr(map[i.product.id], C.attributes.species)); }).filter(Boolean)[0];
        var note = el('<div class="mb mb-dyn mb-cartnote" role="alert"><strong>' + (sold.length > 1 ? sold.length + ' trees have' : 'One tree has') + ' just found a home.</strong>' +
          esc(names.join(', ')) + ': someone else ordered ' + (sold.length > 1 ? 'them' : 'it') + ' first. A basket does not hold one-of-a-kind trees. Please remove ' + (sold.length > 1 ? 'them' : 'it') + ' to check out; you have not been charged.' +
          (spLive(sp) ? ' <a href="' + esc(sp.url) + '">See all ' + esc(sp.inText || sp.name.toLowerCase()) + ' trees</a>' : '') + '</div>');
        waitFor(C.selectors.cartTop, 5000).then(function (top) {
          if (!top) return; top.parentNode.insertBefore(note, top);
          $$('.ec-cart-item').forEach(function (row) { var t = (row.textContent || ''); if (names.some(function (n) { return t.indexOf(n) > -1; })) row.classList.add('mb-cart-sold'); });
        });
      }).catch(function (e) { log('cart', e); });
    });
  }

  /* ================= 11. Tree finder + prefiltered links ================= */
  function mergeParams(list) {
    var out = {};
    list.forEach(function (p) {
      Object.keys(p || {}).forEach(function (k) {
        if (!out[k]) { out[k] = p[k]; return; }
        var a = String(out[k]).split(','), b = String(p[k]).split(','), both = a.filter(function (x) { return b.indexOf(x) > -1; });
        out[k] = (both.length ? both : b).join(',');
      });
    });
    return out;
  }
  function finderInit() {
    $$('form[data-mb-finder]').forEach(function (f) {
      if (f.__mb) return; f.__mb = 1;
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var F = C.finder, w = (f.querySelector('[name=where]:checked') || {}).value, t = (f.querySelector('[name=time]:checked') || {}).value, who = (f.querySelector('[name=who]:checked') || {}).value || 'me';
        var err = f.querySelector('.mb-finder__err');
        if (!w || !t) { if (err) err.textContent = !w ? 'Choose where your tree will live.' : 'Choose how much time you can give it.'; return; }
        var parts = [F.where[w], F.time[t], F.who[who]].filter(Boolean);
        var params = mergeParams(parts.map(function (x) { return x.params; }));
        params.inventory = 'instock';
        if (CID.bonsaiTrees) { params.categories = String(CID.bonsaiTrees); params.includeProductsFromSubcategories = 'true'; }
        ssSet('mb_finder', { ts: Date.now(), labels: parts.map(function (x) { return x.label; }), note: parts.map(function (x) { return x.note; }).filter(Boolean).join(' ') });
        window.dataLayer = window.dataLayer || []; window.dataLayer.push({ event: 'mb_tree_finder', mb_where: w, mb_time: t, mb_who: who });
        openSearch(params);
      });
      f.addEventListener('change', function () { var err = f.querySelector('.mb-finder__err'); if (err) err.textContent = ''; });
    });
  }
  D.addEventListener('click', function (e) {
    var a = e.target.closest('[data-mb-search]'); if (!a) return;
    try {
      var p = JSON.parse(a.getAttribute('data-mb-search')); e.preventDefault();
      if (p.categories && isNaN(p.categories)) { var cid = CID[p.categories]; if (cid) p.categories = String(cid); else delete p.categories; }
      openSearch(p);
    } catch (x) {}
  });
  /* Care guides hub filters */
  D.addEventListener('click', function (e) {
    var b = e.target.closest('.mb-hubfilters [data-filter]'); if (!b) return;
    var f = b.getAttribute('data-filter'), root = b.closest('.mb') || D;
    $$('.mb-hubfilters [data-filter]', root).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    $$('.mb-hub [data-group]', root).forEach(function (c) { c.hidden = f !== 'all' && c.getAttribute('data-group') !== f; });
  });

  /* ================= 12. Category page ================= */
  function categoryPage(page) {
    var cid = Number(page.categoryId), CC = C.category || {};
    var desc = first(C.selectors.categoryDescription);
    var seo = desc && desc.querySelector('.mb-seo');
    var grid = first(C.selectors.productsGrid);
    if (seo && grid) { var wrap = el('<div class="mb mb-dyn mb-catdesc"></div>'); wrap.appendChild(seo); grid.parentNode.insertBefore(wrap, grid.nextSibling); }
    if (cid && cid === Number(CID.bonsaiTrees) && CC.speciesPills) {
      H.classList.add('mb-cat-trees'); if (CC.hideSubcategoryTiles) H.classList.add('mb-hide-subcats');
      var pills = el('<nav class="mb mb-dyn mb-catpills" aria-label="Bonsai by species"><span class="mb-catpills__label">By species</span>' + (C.species || []).filter(spLive).map(function (s) { return '<a class="mb-pill" href="' + esc(s.url) + '">' + esc(s.name) + '</a>'; }).join('') + '</nav>');
      var dsc = first(C.selectors.categoryDescription), anchor = first(C.selectors.subcategories) || grid;
      if (dsc && dsc.parentNode) dsc.parentNode.insertBefore(pills, dsc.nextSibling); else if (anchor) anchor.parentNode.insertBefore(pills, anchor);
    }
    var sp = speciesBy('categoryId', cid);
    var treeCat = [CID.bonsaiTrees, CID.indoor, CID.outdoor, CID.beginners, CID.specimen].map(Number).indexOf(cid) > -1 || !!sp;
    if (treeCat && grid && M.finder !== false && CC.finderBanner !== false) {
      var fb = el('<div class="mb mb-dyn mb-findband"><div><strong>Still not sure which one?</strong><span>Three quick questions and we will narrow it down for you.</span></div><a class="mb-btn mb-btn--gold" href="' + esc(C.urls.finder) + '">Find my tree</a></div>');
      grid.parentNode.insertBefore(fb, grid.nextSibling);
      var cd = $('.mb-catdesc'); if (cd && cd.previousSibling !== fb) fb.parentNode.insertBefore(fb, cd);
    }
    if (sp && CC.followOnSpecies && M.follow && grid) {
      var box = el('<div class="mb-dyn"></div>'); box.appendChild(followCta(sp, 'mb-follow--band'));
      var ref = $('.mb-catdesc') || grid; ref.parentNode.insertBefore(box, ref.nextSibling);
    }
  }

  /* ================= 12b. Product cards in category and search grids (canvas: badge, meta line, button) ================= */
  var Grid = {
    obs: null, busy: false,
    watch: function () {
      Grid.run();
      if (Grid.obs) return;
      var root = $('.ec-store') || D.body;
      Grid.obs = new MutationObserver(debounce(function () { if (/mb-p-(category|search|product)/.test(H.className)) Grid.run(); }, 200));
      Grid.obs.observe(root, { childList: true, subtree: true });
    },
    run: function () {
      if (H.classList.contains('mb-artcat')) return;
      var cards = $$('.grid-product').filter(function (c) { return !c.getAttribute('data-mb') && !c.classList.contains('mb-artcard'); });
      if (!cards.length) return;
      var ids = [];
      cards.forEach(function (c) { c.setAttribute('data-mb', '1'); var w = $('[data-product-id]', c); var id = w && Number(w.getAttribute('data-product-id')); if (id) ids.push(id); });
      if (!ids.length) return;
      api('products', { productId: ids.join(','), limit: 100, responseFields: LFIELDS }).then(function (d) {
        var by = {}; ((d && d.items) || []).forEach(function (p) { by[p.id] = p; });
        cards.forEach(function (c) { var w = $('[data-product-id]', c); var p = w && by[Number(w.getAttribute('data-product-id'))]; if (p) Grid.card(c, p); });
      }).catch(function (e) { cards.forEach(function (c) { c.removeAttribute('data-mb'); }); log('grid', e); });
    },
    card: function (c, p) {
      if (hasCat(p, CID.careGuides)) return;
      var type = attr(p, C.attributes.treeType).toLowerCase(), one = type === String(C.attributes.oneOfAKind || 'One of a kind').toLowerCase();
      var sold = !inStock(p), simple = !(p.options && p.options.length) && !one;
      c.classList.add('mb-card');
      var img = $('.grid-product__image', c);
      if (img && type && !$('.mb-gbadge', img)) img.appendChild(el('<span class="mb-gbadge' + (one ? ' is-one' : '') + '">' + (one ? 'ONE OF A KIND' : 'SMALL BATCH') + '</span>'));
      if (img && sold && one && !$('.mb-gsold', img)) img.appendChild(el('<span class="mb-gsold">SOLD · FOUND ITS HOME</span>'));
      var where = attr(p, C.attributes.where), age = attr(p, C.attributes.age), h = attr(p, C.attributes.height).replace(/\s*incl\.?\s*pot/i, '');
      var meta = [where, age ? 'approx. ' + age.replace(/years?/i, 'yrs') : '', h].filter(Boolean).join(' · ');
      var title = $('.grid-product__title', c);
      if (meta && title && !$('.mb-gmeta', c)) title.parentNode.insertBefore(el('<div class="mb-gmeta">' + esc(meta) + '</div>'), title.nextSibling);
      if (meta) c.classList.add('mb-card--meta');
      var price = $('.grid-product__price', c) || title;
      if (price && !$('.mb-gcta', c)) {
        var cta = sold ? '<a class="mb-gcta is-sold" href="' + esc(p.url) + '">' + (one ? 'Found its home' : 'Out of stock') + '</a>' :
          simple ? '<button type="button" class="mb-gcta" data-mb-add="' + p.id + '">Add to basket</button>' :
          '<a class="mb-gcta" href="' + esc(p.url) + '">' + (one ? 'View this tree' : 'Choose options') + '</a>';
        var node = el(cta); price.parentNode.insertBefore(node, price.nextSibling);
        if (node.hasAttribute('data-mb-add')) node.addEventListener('click', function (e) {
          e.preventDefault(); e.stopPropagation();
          if (!(window.Ecwid && Ecwid.Cart && Ecwid.Cart.addProduct)) { go(p.url); return; }
          node.disabled = true; node.textContent = 'Adding…';
          Ecwid.Cart.addProduct({ id: p.id, quantity: 1, callback: function (ok) {
            if (!ok) { go(p.url); return; }
            var a = el('<a class="mb-gcta is-added" href="' + esc((C.storeBase || '/products') + '/cart') + '">Added ✓ View basket</a>'); node.replaceWith(a);
          } });
        });
      }
    }
  };

  /* ================= 13. Account pages ================= */
  function accountPage() {
    insertTop(el('<p class="mb mb-dyn mb-small" style="margin:0 0 16px">Something wrong with an order? <a href="' + esc(C.urls.reportProblem) + '"><b>Report a problem</b></a></p>'));
  }


  /* ================= 14. Ecommerce dataLayer (GA4 schema: view_item, add_to_cart, remove_from_cart, view_cart, begin_checkout, purchase) ================= */
  var Track = {
    cart: null,
    cfg: function () { return C.tracking || {}; },
    cur: function () { return Track.cfg().currency || 'GBP'; },
    push: function (event, ecommerce, extra) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ ecommerce: null });
      var o = { event: event, event_id: event + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), ecommerce: ecommerce };
      if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
      window.dataLayer.push(o);
      log('dataLayer', event, o);
    },
    item: function (prod, qty, cartLine) {
      var T = Track.cfg();
      var it = {
        item_id: String(T.itemId === 'sku' && prod.sku ? prod.sku : prod.id),
        item_name: prod.name || '',
        item_brand: T.brand || 'MyBonsai',
        price: Math.round((Number(prod.price) || 0) * 100) / 100,
        quantity: qty || 1
      };
      (prod.categoryIds || []).map(function (i) { return CATNAME[i]; }).filter(Boolean).slice(0, 5).forEach(function (n, i) { it[i ? 'item_category' + (i + 1) : 'item_category'] = n; });
      var opts = cartLine && cartLine.options ? Object.keys(cartLine.options).map(function (k) { return cartLine.options[k]; }).join(' / ') : '';
      if (opts) it.item_variant = opts;
      if (T.googleVertical !== false) it.google_business_vertical = 'retail';
      return it;
    },
    total: function (items) { return Math.round(items.reduce(function (s, i) { return s + i.price * i.quantity; }, 0) * 100) / 100; },
    /* cart lines → GA4 items, enriched with REST data (categories) */
    lines: function (list) {
      var ids = list.map(function (x) { return x.line.product && x.line.product.id; }).filter(Boolean);
      var rest = ids.length ? products({ productId: ids.join(',') }).catch(function () { return { items: [] }; }) : Promise.resolve({ items: [] });
      return rest.then(function (d) {
        var map = {}; (d.items || []).forEach(function (p) { map[p.id] = p; });
        return list.map(function (x) {
          var cp = x.line.product || {}, rp = map[cp.id] || {};
          return Track.item({ id: cp.id, sku: cp.sku || rp.sku, name: cp.name || rp.name, price: cp.price != null ? cp.price : rp.price, categoryIds: rp.categoryIds }, x.qty, x.line);
        });
      });
    },
    key: function (l) { return (l.product && l.product.id) + ':' + ((l.product && l.product.variation) || '') + ':' + JSON.stringify(l.options || {}); },
    snap: function (cart) { var m = {}; ((cart && cart.items) || []).forEach(function (l) { var k = Track.key(l); m[k] = { line: l, q: (m[k] ? m[k].q : 0) + (l.quantity || 0) }; }); return m; },
    onCart: function (cart) {
      var now = Track.snap(cart), prev = Track.cart;
      Track.cart = now;
      if (!prev) return; // first snapshot after page load – not an add
      var added = [], removed = [];
      Object.keys(now).forEach(function (k) { var d = now[k].q - (prev[k] ? prev[k].q : 0); if (d > 0) added.push({ line: now[k].line, qty: d }); });
      Object.keys(prev).forEach(function (k) { var d = prev[k].q - (now[k] ? now[k].q : 0); if (d > 0) removed.push({ line: prev[k].line, qty: d }); });
      [['add_to_cart', added], ['remove_from_cart', removed]].forEach(function (pair) {
        if (!pair[1].length) return;
        Track.lines(pair[1]).then(function (items) { Track.push(pair[0], { currency: Track.cur(), value: Track.total(items), items: items }); });
      });
    },
    cartEvent: function (event, once) {
      if (!(window.Ecwid && Ecwid.Cart && Ecwid.Cart.get)) return;
      Ecwid.Cart.get(function (cart) {
        var lines = ((cart && cart.items) || []).map(function (l) { return { line: l, qty: l.quantity || 1 }; });
        if (!lines.length) return;
        if (once) {
          var key = 'mb_bc_' + (cart.cartId || cart.id || 'x');
          if (ssGet(key, false)) return;
          ssSet(key, true);
        }
        Track.lines(lines).then(function (items) { Track.push(event, { currency: Track.cur(), value: Track.total(items), items: items }); });
      });
    },
    viewItem: function (page) {
      if (H.classList.contains('mb-article')) return;
      products({ productId: page.productId }).then(function (d) {
        var p = (d.items || [])[0]; if (!p) return;
        var it = Track.item(p, 1);
        Track.push('view_item', { currency: Track.cur(), value: it.price, items: [it] });
      }).catch(function (e) { log('view_item', e); });
    },
    onOrder: function (order) {
      if (!order) return;
      var tx = String(order.vendorNumber || order.orderNumber || order.id || '');
      var done = lsGet('mb_tx_v1', []);
      if (tx && done.indexOf(tx) > -1) return;
      if (tx) { done.push(tx); lsSet('mb_tx_v1', done.slice(-30)); }
      var lines = (order.items || []).map(function (l) { return { line: l, qty: l.quantity || 1 }; });
      Track.lines(lines).then(function (items) {
        var ec = { transaction_id: tx, currency: Track.cur(), value: Number(order.total) || Track.total(items), tax: Number(order.tax) || 0, shipping: Number(order.shipping) || 0, items: items };
        if (order.couponName) ec.coupon = order.couponName;
        var extra = {};
        if (Track.cfg().userData) {
          var bp = order.billingPerson || order.shippingPerson || {}, nm = String(bp.name || '').trim().split(/\s+/);
          extra.user_data = {
            email: String((order.customer && order.customer.email) || order.email || '').trim().toLowerCase(),
            phone_number: String(bp.phone || '').replace(/[^\d+]/g, ''),
            address: { first_name: nm[0] || '', last_name: nm.slice(1).join(' '), street: bp.street || '', city: bp.city || '', postal_code: bp.postalCode || '', country: bp.countryCode || '' }
          };
        }
        Track.push('purchase', ec, extra);
      });
    },
    page: function (page) {
      var t = page && page.type;
      if (t === 'PRODUCT') Track.viewItem(page);
      else if (t === 'CART') Track.cartEvent('view_cart', false);
      else if (/^CHECKOUT_(ADDRESS|ADDRESS_BOOK|DELIVERY|PAYMENT_DETAILS)$/.test(t || '')) Track.cartEvent('begin_checkout', true);
    },
    init: function () {
      onEcwid(function () {
        try { Ecwid.Cart.get(function (cart) { if (!Track.cart) Track.cart = Track.snap(cart); }); } catch (e) {}
        if (Ecwid.OnCartChanged) Ecwid.OnCartChanged.add(safe('cart', Track.onCart));
        if (Ecwid.OnOrderPlaced) Ecwid.OnOrderPlaced.add(safe('order', Track.onOrder));
      });
    }
  };

  /* ================= router ================= */
  var ecwidQueue = [];
  function onEcwid(fn) { if (window.Ecwid && Ecwid.OnAPILoaded) Ecwid.OnAPILoaded.add(fn); else ecwidQueue.push(fn); }
  function route(page) {
    log('page', page);
    clearDyn(); Sticky.destroy(); closeSheet(); window.__mbProduct = null;
    var type = page && page.type;
    H.className = H.className.replace(/\bmb-p-[a-z_]+\b|\bmb-pd(-[a-z]+)?\b|\bmb-gift\b/g, '').replace(/\s+/g, ' ').trim(); if (type) H.classList.add('mb-p-' + String(type).toLowerCase());
    if (M.gridCards !== false && (type === 'CATEGORY' || type === 'SEARCH' || type === 'PRODUCT')) catsReady.then(function () { safe('grid', Grid.watch)(); });
    catsReady.then(function () {
      var a = M.articles ? safe('articles', articlesOnPage)(page) : null;
      return (a && a.then) ? a : [];
    }).then(function () {
      if (M.tracking) safe('tracking', Track.page)(page);
      if (type === 'PRODUCT' && M.product) safe('product', productPage)(page);
      if (type === 'SEARCH' && M.searchPage) safe('searchPage', searchPage)(page);
      if (type === 'CATEGORY' && M.category) safe('category', categoryPage)(page);
      if (type === 'CART' && M.cartCheck) safe('cartCheck', cartCheck)();
      if (type === 'CART' && M.recent) safe('recent', function () { var t = first(C.selectors.cartTop); if (t) Recent.render(0, t.parentNode); })();
      if (/^(ACCOUNT_ROOT|ACCOUNT_SUBSCRIPTION|FAVORITES)$/.test(type || '') && M.account) safe('account', accountPage)();
    });
  }

  function start() {
    if (M.consent) safe('consent', function () { Consent.init(); })();
    if (M.footer) safe('footer', buildFooter)();
    if (M.megaMenu) catsReady.then(function () { safe('megaMenu', buildMega)(); setTimeout(safe('megaMenu', buildMega), 1500); });
    if (M.search) safe('search', function () { Search.init(); })();
    if (M.headerSearch !== false) { safe('headerSearch', headerSearch)(); setTimeout(safe('headerSearch', headerSearch), 1500); }
    if (M.latest !== false) catsReady.then(function () { safe('latest', latestTrees)(); setTimeout(safe('latest', latestTrees), 1500); });
    if (M.tracking) safe('tracking', function () { Track.init(); })();
    if (M.finder) { safe('finder', finderInit)(); setTimeout(safe('finder', finderInit), 1500); }
    if (M.follow) { safe('followPage', followPage)(); }
    var tries = 0;
    (function hook() {
      if (window.Ecwid && Ecwid.OnAPILoaded && Ecwid.OnPageLoaded) {
        Ecwid.OnAPILoaded.add(function () {
          ecwidQueue.splice(0).forEach(function (fn) { safe('queue', fn)(); });
          Ecwid.OnPageLoaded.add(safe('route', route));
        });
      } else if (tries++ < 100) setTimeout(hook, 100);
      else log('Ecwid API not found on this page');
    })();
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
  window.MyBonsai = { consentSettings: function () { Consent.settings(); }, ask: function () { askSheet(window.__mbProduct); }, categories: function () { return catsReady; }, version: '1.0.6' };
})();
