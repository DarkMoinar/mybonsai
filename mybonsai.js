/*
 * MyBonsai (www.mybonsai.co.uk) – storefront modules
 */
(function () {
  'use strict';
  var C = window.MB_CONFIG;
  if (!C || window.__MB_LOADED__) return;
  window.__MB_LOADED__ = true;

  /* ================= helpers ================= */
  var D = document, H = D.documentElement;
  var M = C.modules || {};
  /* Prekių nuotraukų fonas: 'b' (numatytas), 'a' (atsarginis) arba 'off' */
  if (C.productBackground === 'a') H.classList.add('mb-pbg-a'); else if (C.productBackground === 'off') H.classList.add('mb-pbg-off');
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
  function setHTML(n, h) { if (n && n._mbh !== h) { n.innerHTML = h; n._mbh = h; } }
  function attr(p, name) { var a = (p && p.attributes) || []; for (var i = 0; i < a.length; i++) if ((a[i].name || '').toLowerCase() === String(name).toLowerCase()) return a[i].value || ''; return ''; }
  function tlabel(one) { var L = C.labels || {}; return one ? (L.oneOfAKind || 'ONE OF A KIND') : (L.pickedForYou || 'PICKED FOR YOU'); }
  function inStock(p) { return p && p.inStock !== false && (p.unlimited || p.quantity == null || p.quantity > 0); }
  /* Kaina rodoma tokia, kokia įrašyta prie prekės (visiems lankytojams, nepriklausomai nuo šalies) */
  function fmtPrice(n) { n = Number(n) || 0; return (C.currency || '£') + (Math.round(n * 100) % 100 ? n.toFixed(2) : String(Math.round(n))); }
  function priceText(p) { return p.price != null ? fmtPrice(p.price) : (p.defaultDisplayedPriceFormatted || ''); }
  function spLive(s) { return !!(s && s.categoryId); } /* rūšis su įjungta kategorija */
  function speciesBy(key, val) { val = String(val || '').toLowerCase(); if (!val || val === '0') return null; /* 1.0.27: tuščia/0 reikšmė (pvz. katalogo šaknis, categoryId 0) neturi atitikti rūšies su išjungta kategorija */ return (C.species || []).filter(function (s) { return String(s[key] || '').toLowerCase() === val; })[0] || null; }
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
  var FIELDS = 'total,items(id,sku,name,url,price,defaultDisplayedPriceFormatted,inStock,quantity,unlimited,categoryIds,thumbnailUrl,imageUrl,subtitle,attributes(name,value),createTimestamp,isGiftCard)';
  function products(params) { return api('products', Object.assign({ enabled: 'true', responseFields: FIELDS }, params)).then(function (d) { return d || { total: 0, items: [] }; }); }
  /* 1.0.13: the whole catalogue is fetched as soon as our script loads, so a product page can be laid out the moment Ecwid draws it */
  var Catalog = {
    p: null,
    all: function () {
      if (!Catalog.p) Catalog.p = products({ limit: 100 }).then(function (d) { Catalog.items = d.items || []; return Catalog.items; }).catch(function (e) { Catalog.p = null; throw e; });
      return Catalog.p;
    },
    byId: function (id) {
      return Catalog.all().then(function (items) { var p = items.filter(function (x) { return Number(x.id) === Number(id); })[0]; return p ? { items: [p] } : products({ productId: id }); })
        .catch(function () { return products({ productId: id }); });
    }
  };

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
    /* 1.0.32: pasirinkimas laikomas slapuke „mb_consent“ (12 mėn.), kad slapukų išvalymas vėl parodytų banerį.
       Senas localStorage įrašas vieną kartą perkeliamas į slapuką ir ištrinamas. */
    ck: 'mb_consent',
    read: function () {
      var m = D.cookie.match(/(?:^|;\s*)mb_consent=([^;]*)/); if (!m) return null;
      try { var v = JSON.parse(decodeURIComponent(m[1])); return v && typeof v === 'object' ? v : null; } catch (e) { return null; }
    },
    write: function (s) {
      var dom = /(^|\.)mybonsai\.co\.uk$/.test(location.hostname) ? '; domain=.mybonsai.co.uk' : '';
      D.cookie = this.ck + '=' + encodeURIComponent(JSON.stringify(s)) + '; path=/; max-age=31536000; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '') + dom;
    },
    get: function () {
      var s = this.read();
      try {
        var old = localStorage.getItem(C.consent.storageKey);
        if (old) { if (!s) { s = JSON.parse(old); if (s) this.write(s); } localStorage.removeItem(C.consent.storageKey); }
      } catch (e) {}
      return s || null;
    },
    apply: function (s) {
      var g = { analytics_storage: s.analytics ? 'granted' : 'denied', ad_storage: s.marketing ? 'granted' : 'denied', ad_user_data: s.marketing ? 'granted' : 'denied', ad_personalization: s.marketing ? 'granted' : 'denied' };
      window.dataLayer = window.dataLayer || [];
      if (typeof window.gtag === 'function') window.gtag('consent', 'update', g);
      window.dataLayer.push({ event: 'mb_consent_update', mb_analytics: !!s.analytics, mb_marketing: !!s.marketing });
      var e = Consent.ecwidValue(s);
      var setE = function () { try { if (window.Ecwid && Ecwid.setTrackingConsent) Ecwid.setTrackingConsent(e); } catch (x) {} };
      setE(); onEcwid(setE);
      Consent.omnisend(s);
      return e;
    },
    /* Omnisend: perduodame lankytojo pasirinkimą (Omnisend jį laiko tik atmintyje, todėl siunčiame kiekviename puslapyje) */
    omnisend: function (s) {
      var sig = { necessary: true, analytics: !!s.analytics, marketing: !!s.marketing, preferences: false };
      var send = function () {
        try {
          var O = window.__omnisendCookieConsent, api = O && O.getConsentAPI && O.getConsentAPI();
          if (api && api.consentManager) { api.consentManager.setConsent(sig); return true; }
        } catch (x) {}
        return false;
      };
      clearInterval(Consent.oT); if (send()) return;
      var n = 0; Consent.oT = setInterval(function () { if (send() || ++n > 120) clearInterval(Consent.oT); }, 250);
    },
    ecwidValue: function (s) { return s.analytics && s.marketing ? 'ACCEPTED' : s.analytics ? 'ANALYTICS_ONLY' : s.marketing ? 'PERSONALIZATION_ONLY' : 'DECLINED'; },
    save: function (a, m) {
      var s = { v: 1, analytics: !!a, marketing: !!m, ts: new Date().toISOString() };
      this.write(s); try { localStorage.removeItem(C.consent.storageKey); } catch (x) {} var e = this.apply(s); this.close();
      // Ecwid gives the head config priority over setTrackingConsent; if it did not take the new value, reload once.
      setTimeout(function () { try { var g = window.Ecwid && Ecwid.getTrackingConsent && Ecwid.getTrackingConsent(); if (g && g.userResponse && g.userResponse !== e) location.reload(); } catch (x) {} }, 400);
    },
    close: function () { var b = $('#mb-consent'); if (b) b.hidden = true; var g = $('#mb-consent-bg'); if (g) g.hidden = true; H.classList.remove('mb-consent-open'); closeSheet(); },
    /* 1.0.33: teisiniuose puslapiuose baneris neuzdengia teksto (galima perskaityti politika) */
    soft: function () { var p = location.pathname.replace(/\/+$/, ''); return p === C.consent.policyUrl || /\/pages\/(privacy-policy|terms)$/.test(p); },
    mode: function () {
      var b = $('#mb-consent'); if (!b || b.hidden) return;
      var soft = this.soft(), g = $('#mb-consent-bg');
      b.classList.toggle('mb-consent--soft', soft); b.setAttribute('aria-modal', soft ? 'false' : 'true');
      if (g) g.hidden = soft; H.classList.toggle('mb-consent-open', !soft);
    },
    banner: function () {
      if ($('#mb-consent')) { $('#mb-consent').hidden = false; this.mode(); return; }
      var bg = el('<div class="mb-consent-bg" id="mb-consent-bg" aria-hidden="true"></div>');
      var b = el('<div class="mb-consent" id="mb-consent" role="dialog" aria-modal="true" aria-labelledby="mb-consent-t" aria-describedby="mb-consent-d" tabindex="-1">' +
        '<div class="mb-consent__head"><span class="mb-consent__ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-8-8 3 3 0 0 0 3 3 3 3 0 0 0 3 3 2 2 0 0 0 2 2z"/><circle cx="9" cy="10" r="1"/><circle cx="14" cy="15" r="1"/><circle cx="9" cy="15" r="1"/></svg></span><strong id="mb-consent-t">A quick word about cookies</strong></div>' +
        '<p class="mb-consent__p" id="mb-consent-d">We use essential cookies to run our shop. With your OK, we would also like to use analytics and marketing cookies. They show us which pages help you find the right tree and keep our adverts relevant. You can change your mind any time. <a href="' + esc(C.consent.policyUrl) + '">Cookie policy</a></p>' +
        '<div class="mb-consent__btns"><button type="button" class="mb-btn mb-consent__yes" data-c="accept">Accept all</button><button type="button" class="mb-btn mb-consent__no" data-c="reject">Reject all</button></div>' +
        '<button type="button" class="mb-consent__link" data-c="settings">Manage settings</button></div>');
      b.addEventListener('click', function (e) {
        var t = e.target.closest('[data-c]'); if (!t) return;
        var c = t.getAttribute('data-c');
        if (c === 'accept') Consent.save(true, true); else if (c === 'reject') Consent.save(false, false); else Consent.settings();
      });
      /* fokusas lieka lange, kol lankytojas pasirenka */
      b.addEventListener('keydown', function (e) {
        if (e.key !== 'Tab' || b.classList.contains('mb-consent--soft')) return;
        var f = b.querySelectorAll('a[href], button'), a = f[0], z = f[f.length - 1];
        if (e.shiftKey && (D.activeElement === a || D.activeElement === b)) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && D.activeElement === z) { e.preventDefault(); a.focus(); }
      });
      D.body.appendChild(bg); D.body.appendChild(b);
      this.mode();
      if (!this.soft()) { try { b.focus({ preventScroll: true }); } catch (x) {} }
    },
    settings: function () {
      var s = this.get() || { analytics: false, marketing: false };
      var row = function (id, title, text, on, dis) { return '<div class="mb-consent-row"><div><strong>' + title + '</strong><span>' + text + '</span></div><label class="mb-switch"><span class="mb-sr">' + title + '</span><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + (dis ? ' disabled' : '') + '><i></i></label></div>'; };
      openSheet('<h2 class="mb-h3" id="mb-sheet-title">Cookie settings</h2>' +
        '<p class="mb-small" style="margin-top:8px">Choose which cookies we may use. You can change this any time from the link in the footer.</p>' +
        row('mb-c-ess', 'Essential', 'Basket, checkout, security and your cookie choice. Always on.', true, true) +
        row('mb-c-an', 'Analytics', 'Anonymous statistics, such as Google Analytics, that show us which pages help.', s.analytics) +
        row('mb-c-mk', 'Marketing', 'Ads on Google, Meta and similar, measuring whether they work, and emails that follow what you browse (Omnisend).', s.marketing) +
        '<div class="mb-consent__btns" style="margin-top:20px"><button type="button" class="mb-btn mb-btn--line" data-cs="reject">Reject all</button><button type="button" class="mb-btn" data-cs="save">Save my choice</button></div>', 'mb-consent-modal');
      var sh = $('.mb-sheet');
      sh.addEventListener('click', function (e) {
        var t = e.target.closest('[data-cs]'); if (!t) return;
        if (t.getAttribute('data-cs') === 'reject') Consent.save(false, false); else Consent.save($('#mb-c-an').checked, $('#mb-c-mk').checked);
      });
    },
    init: function () {
      var s = this.get();
      /* slapuką atnaujinam kiekviename apsilankyme (Safari skriptų slapukus laiko tik 7 d. nuo paskutinio įrašymo) */
      if (s) { this.write(s); this.apply(s); } else this.banner();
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
      /* telefone (drobė HomeMobile) – sutraukiami skyriai „Shop +“, „Help and delivery +“, „About MyBonsai +“ */
      var mt = c.mobileTitle || ({ SHOP: 'Shop', HELP: 'Help and delivery', ABOUT: 'About MyBonsai' })[String(c.title).toUpperCase()] || c.title;
      return '<nav class="mb-footer__col" aria-label="' + esc(c.title) + '"><b>' + esc(c.title) + '</b><button type="button" class="mb-footer__acc" aria-expanded="false">' + esc(mt) + '<span aria-hidden="true">+</span></button><div class="mb-footer__links">' + c.links.map(function (l) {
        return l[1] === '#cookie-settings' ? '<button type="button" data-mb-cookie-settings>' + esc(l[0]) + '</button>' : '<a href="' + esc(l[1]) + '">' + esc(l[0]) + '</a>';
      }).join('') + '</div></nav>';
    }).join('');
    var mail = '<a href="mailto:' + esc(C.contact.email) + '">' + esc(C.contact.email) + '</a>';
    var f = el('<footer class="mb-footer" id="mb-footer"><div class="mb-footer__inner"><div class="mb-footer__top">' +
      '<div class="mb-footer__brand"><img src="' + esc(F.logo) + '" alt="MyBonsai" width="150" height="36" loading="lazy"><em>' + esc(F.tagline) + '</em><p>' + esc(F.text || '').replace('{email}', mail) + '</p>' + (F.social || []).map(function (l) { return '<a href="' + esc(l[1]) + '" rel="noopener" target="_blank">' + esc(l[0]) + '</a>'; }).join(' · ') + '</div>' + cols + '</div>' +
      ((F.payments || []).length ? '<div class="mb-footer__pay">' + F.payments.map(function (p) { return '<span>' + esc(p) + '</span>'; }).join('') + '</div>' : '') +
      '<div class="mb-footer__mlinks"><a href="' + esc(C.urls.terms || '/products/pages/terms') + '">Terms</a><a href="' + esc(C.urls.privacy || '/products/pages/privacy-policy') + '">Privacy</a><button type="button" data-mb-cookie-settings>Cookie settings</button></div>' +
      '<p class="mb-footer__legal">' + esc(F.legal) + '</p></div></footer>');
    f.addEventListener('click', function (e) {
      var b = e.target.closest('.mb-footer__acc'); if (!b) return;
      var col = b.closest('.mb-footer__col'), on = !col.classList.contains('is-open'), box = $('.mb-footer__links', col);
      if (!on && box) { Fold.slide(box, false, function () { col.classList.remove('is-open'); }); } else col.classList.toggle('is-open', on);
      if (on && box) Fold.slide(box, true);
      b.setAttribute('aria-expanded', on ? 'true' : 'false'); $('span', b).textContent = on ? '−' : '+';
    });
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
        var items = c.species ? c.species.map(function (slug) { var s = speciesBy('slug', slug); return spLive(s) ? '<li><a class="mb-mega__sp" href="' + esc(s.url) + '"><span>' + esc(s.menuName || s.name) + (s.where === 'both' ? '<i>indoor or outdoor</i>' : '') + '</span><small>' + esc(s.latin) + '</small></a></li>' : ''; }).join('') :
          (c.links || []).map(function (l) { return '<li><a href="' + esc(l[1]) + '">' + esc(l[0]) + '</a></li>'; }).join('');
        return '<div class="mb-mega__col"><h4>' + esc(c.title) + '</h4><ul>' + items + '</ul></div>';
      }).join('');
      for (var pad = m.columns.length; m.cta && pad < 3; pad++) cols += '<div class="mb-mega__col"></div>';
      var cta = m.cta ? '<div class="mb-mega__cta"><span class="mb-eyebrow">' + esc(m.cta.eyebrow) + '</span><strong>' + esc(m.cta.title) + '</strong><p>' + esc(m.cta.text) + '</p><a class="mb-btn mb-btn--gold mb-btn--small" href="' + esc(m.cta.url) + '">' + esc(m.cta.button) + ico(I.arrow, 17) + '</a></div>' : '';
      var all = m.columns.some(function (c) { return c.species; }) && C.allSpeciesLink ? '<a class="mb-mega__all" href="' + esc(C.allSpeciesLink[1]) + '">' + esc(C.allSpeciesLink[0]) + ico(I.arrow, 16) + '</a>' : '';
      var panel = el('<div class="mb mb-mega" id="mb-mega-' + idx + '" role="region" aria-label="' + esc(m.label) + '"><div class="mb-mega__inner" style="' + (m.cta ? '' : 'grid-template-columns: repeat(4, 1fr)') + '">' + cols + (cta ? '<div class="mb-mega__aside">' + cta + all + '</div>' : all) + '</div></div>');
      if (getComputedStyle(header).position === 'static') header.style.position = 'relative';
      header.appendChild(panel);
      var li = a.closest('li') || a.parentNode;
      $$('ul, [class*="submenu"], [class*="dropdown"]', li).forEach(function (n) { if (!n.contains(a)) n.classList.add('mb-native-sub'); });
      a.setAttribute('aria-expanded', 'false'); a.setAttribute('aria-controls', panel.id);
      var t;
      function open() { clearTimeout(t); $$('.mb-mega.is-open').forEach(function (p) { if (p !== panel) p.classList.remove('is-open'); }); panel.classList.add('is-open'); a.setAttribute('aria-expanded', 'true'); $$('.mb-mega-on').forEach(function (x) { if (x !== a) x.classList.remove('mb-mega-on'); }); a.classList.add('mb-mega-on'); }
      function close() { t = setTimeout(function () { panel.classList.remove('is-open'); a.setAttribute('aria-expanded', 'false'); a.classList.remove('mb-mega-on'); }, 160); }
      [li, panel].forEach(function (n) { n.addEventListener('mouseenter', open); n.addEventListener('mouseleave', close); });
      a.addEventListener('focus', open);
      panel.addEventListener('focusout', function (e) { if (!panel.contains(e.relatedTarget) && e.relatedTarget !== a) close(); });
      D.addEventListener('keydown', function (e) { if (e.key === 'Escape' && panel.classList.contains('is-open')) { panel.classList.remove('is-open'); a.focus(); } });
    });
  }

  /* FAQ page: highlight the topic in view (canvas: green pill) */
  function faqNav() {
    var nav = $('.mb-faqnav'); if (!nav || nav.__mb) return; nav.__mb = 1;
    var links = $$('a[href^="#"]', nav);
    function on(id) { links.forEach(function (a) { a.classList.toggle('is-on', a.getAttribute('href') === '#' + id); }); }
    nav.addEventListener('click', function (e) { var a = e.target.closest('a[href^="#"]'); if (a) on(a.getAttribute('href').slice(1)); });
    var groups = links.map(function (a) { return D.getElementById(a.getAttribute('href').slice(1)); }).filter(Boolean); if (!groups.length) return;
    var raf = 0;
    function pick() { raf = 0; var lim = innerHeight * 0.35, cur = groups[0];
      groups.forEach(function (g) { if (g.getBoundingClientRect().top <= lim) cur = g; });
      if (innerHeight + scrollY >= D.documentElement.scrollHeight - 4 && groups[groups.length - 1].getBoundingClientRect().top < innerHeight) cur = groups[groups.length - 1];
      on(cur.id); }
    addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(pick); }, { passive: true }); pick();
  }

  /* ================= 3b. Mobile menu (as in the canvas) ================= */
  var MM = {
    el: null, last: null,
    init: function () {
      if (MM.ready) return; MM.ready = true;
      ['click', 'touchend'].forEach(function (ev) {
        D.addEventListener(ev, function (e) {
          var b = e.target && e.target.closest && e.target.closest('.ins-header__icon--burger');
          if (!b || isDesktop()) return;
          e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
          if (ev === 'touchend') { MM.t = Date.now(); MM.open(b); } else if (!MM.t || Date.now() - MM.t > 700) MM.open(b);
        }, true);
      });
      D.addEventListener('keydown', function (e) { if (e.key === 'Escape' && MM.el && !MM.el.hidden) MM.close(); });
      window.addEventListener('resize', debounce(function () { if (isDesktop() && MM.el && !MM.el.hidden) MM.close(); }, 150));
    },
    html: function () {
      var logo = $('.ins-header__logo img, .ins-header img'), nav = '', first = true;
      var heads = $$('.ins-header__menu-link-title').map(function (t) { var a = t.closest('a'); return { label: t.textContent.trim(), href: a ? a.getAttribute('href') : '#' }; }).filter(function (x) { return x.label; });
      if (!heads.length) heads = (C.menu || []).map(function (m) { return { label: m.label, href: m.url }; });
      heads.forEach(function (h, i) {
        var m = (C.menu || []).filter(function (x) { return x.label.toLowerCase() === h.label.toLowerCase(); })[0];
        if (!m || !m.columns) { nav += '<a class="mb-mm__item" href="' + esc(h.href) + '">' + esc(h.label) + '<span>' + ico(I.arrow, 18) + '</span></a>'; return; }
        var body = '', spCol = m.columns.filter(function (c) { return c.species; })[0];
        if (spCol) {
          var cards = spCol.species.map(function (slug) { var s = speciesBy('slug', slug); return spLive(s) ? '<a href="' + esc(s.url) + '"><b>' + esc(s.name) + '</b><i>' + esc(s.latin) + '</i></a>' : ''; }).join('');
          if (cards) body += '<span class="mb-mm__eb">SPECIES</span><div class="mb-mm__sp">' + cards + '</div>';
          m.columns.filter(function (c) { return !c.species && /shop by/i.test(c.title); }).forEach(function (c) {
            body += '<span class="mb-mm__eb">' + esc(c.title.toUpperCase()) + '</span><div class="mb-mm__links">' + c.links.map(function (l) { return '<a href="' + esc(l[1]) + '">' + esc(l[0]) + '</a>'; }).join('') + '</div>';
          });
          body += '<a class="mb-mm__all" href="' + esc(m.url || h.href) + '">All ' + esc(m.label.toLowerCase()) + ico(I.arrow, 17) + '</a>';
        } else {
          body += '<div class="mb-mm__links">' + m.columns.map(function (c) { return c.links.map(function (l) { return '<a href="' + esc(l[1]) + '">' + esc(l[0]) + '</a>'; }).join(''); }).join('') + '</div>';
        }
        var open = first; first = false;
        nav += '<button type="button" class="mb-mm__item' + (open ? ' is-open' : '') + '" aria-expanded="' + open + '" aria-controls="mb-mm-' + i + '">' + esc(h.label) + '<span aria-hidden="true">' + (open ? '−' : '+') + '</span></button><div class="mb-mm__panel" id="mb-mm-' + i + '"' + (open ? '' : ' hidden') + '>' + body + '</div>';
      });
      var more = (C.mobileMore || [['Tree finder', C.urls.finder], ['Our story', '/our-story'], ['Delivery & returns', C.urls.delivery], ['FAQs', '/faq'], ['Contact us', C.urls.contact], ['E-gift cards', C.urls.giftCards], ['My account', '/products/account'], ['Favourites', '/products/account/favorites']]);
      return '<div class="mb mb-mm" role="dialog" aria-modal="true" aria-label="Menu" hidden>' +
        '<div class="mb-mm__top">' + (logo ? '<img src="' + esc(logo.currentSrc || logo.src) + '" alt="MyBonsai">' : '<b>MyBonsai</b>') + '<button type="button" class="mb-mm__x" aria-label="Close menu">' + ico('<path d="M6 6l12 12M18 6L6 18"/>', 24) + '</button></div>' +
        '<form class="mb-mm__search" role="search"><label class="mb-sr" for="mb-mmq">Search</label><input id="mb-mmq" class="mb-search-input" type="search" name="keyword" placeholder="Search trees, species, pots" autocomplete="off"><button type="submit" aria-label="Search">' + ico('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', 20) + '</button></form>' +
        '<nav class="mb-mm__nav" aria-label="Shop">' + nav + '</nav>' +
        '<nav class="mb-mm__more" aria-label="More">' + more.map(function (l) { return '<a href="' + esc(l[1]) + '">' + esc(l[0]) + '</a>'; }).join('') + '</nav></div>';
    },
    build: function () {
      if (MM.el && D.body.contains(MM.el)) return MM.el;
      MM.el = el(MM.html()); D.body.appendChild(MM.el);
      MM.el.addEventListener('click', function (e) {
        var t = e.target.closest('button, a'); if (!t) return;
        if (t.classList.contains('mb-mm__x')) { MM.close(); return; }
        if (t.matches('button.mb-mm__item')) {
          var p = D.getElementById(t.getAttribute('aria-controls')), op = t.getAttribute('aria-expanded') !== 'true';
          t.setAttribute('aria-expanded', String(op)); t.classList.toggle('is-open', op); $('span', t).textContent = op ? '−' : '+'; if (p) p.hidden = !op; return;
        }
        if (t.tagName === 'A') { var h = t.getAttribute('href') || ''; if (/#cookie-settings$/.test(h)) return; MM.close(true); }
      });
      $('form', MM.el).addEventListener('submit', function (e) { e.preventDefault(); var v = $('input', MM.el).value.trim(); if (!v) return; Search.input = $('input', MM.el); Search.submit(); MM.close(true); });
      return MM.el;
    },
    open: function (b) {
      var m = MM.build(); MM.last = b || D.activeElement; m.hidden = false; H.classList.add('mb-mm-open');
      m.setAttribute('tabindex', '-1'); m.scrollTop = 0; try { m.focus({ preventScroll: true }); } catch (e) { m.focus(); }
    },
    close: function (keep) {
      if (!MM.el) return; MM.el.hidden = true; H.classList.remove('mb-mm-open'); Search.hide && Search.hide();
      if (!keep && MM.last && MM.last.focus) { try { MM.last.focus(); } catch (e) {} }
    }
  };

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
      D.addEventListener('click', function (e) { if (Date.now() - (self.shownAt || 0) < 450) return; if (self.box && !self.box.contains(e.target) && e.target !== self.input && !(e.target.closest && e.target.closest('.mb-hsearch'))) self.hide(); });
      window.addEventListener('resize', debounce(function () { self.place(); }, 100));
    },
    ensure: function () {
      if (!this.box) { this.box = el('<div class="mb-suggest" id="mb-suggest" role="listbox" hidden></div>'); D.body.appendChild(this.box); }
      if (this.input) { this.input.setAttribute('aria-controls', 'mb-suggest'); this.input.setAttribute('aria-autocomplete', 'list'); this.input.setAttribute('autocomplete', 'off'); }
      return this.box;
    },
    place: function () {
      if (!this.box || this.box.hidden || !this.input) return;
      var r = this.input.getBoundingClientRect(), w = Math.min(780, window.innerWidth - 24);
      var left = Math.max(12, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 12));
      this.box.style.top = (r.bottom + window.scrollY + 8) + 'px';
      this.box.style.left = (left + window.scrollX) + 'px';
    },
    show: function (html) { var b = this.ensure(); if (b.hidden) this.shownAt = Date.now(); b.innerHTML = html; b.hidden = false; this.active = -1; this.place(); if (this.input && this.input.closest('.mb-hsearch') && !isDesktop()) H.classList.add('mb-sm-open'); },
    hide: function () { if (this.box) this.box.hidden = true; H.classList.remove('mb-sm-open'); },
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
          var words = [q].concat(x.mapped ? [x.mapped] : []).concat(x.species.map(function (s) { return s.value; })).map(function (w) { return String(w).toLowerCase(); });
          var rel = function (p) { var hay = (p.name + ' ' + (p.attributes || []).map(function (a) { return a.value; }).join(' ')).toLowerCase(); return words.some(function (w) { return hay.indexOf(w) > -1 || w.split(' ').every(function (k) { return hay.indexOf(k) > -1; }); }); };
          var prodAll = all.filter(function (p) { return arts.indexOf(p) < 0; });
          var strict = prodAll.filter(rel); if (strict.length) prodAll = strict;
          var prods = prodAll.slice().sort(function (a, b) { return (inStock(b) ? 1 : 0) - (inStock(a) ? 1 : 0); }).slice(0, 5);
          var liveSp = x.species.filter(spLive), ql = q.toLowerCase();
          /* Suggestions: query completions from species, synonyms and popular searches */
          var sugg = [];
          function addS(t) { t = String(t || '').trim(); if (t && t.toLowerCase().indexOf(ql) > -1 && t.toLowerCase() !== ql && sugg.indexOf(t.toLowerCase()) < 0 && sugg.length < 3) sugg.push(t.toLowerCase()); }
          liveSp.forEach(function (s) { addS(s.name + ' bonsai'); (s.synonyms || []).forEach(function (w) { if (w.indexOf(' ') > -1) addS(w); }); addS(s.name + ' care'); });
          (C.search.popular || []).forEach(addS);
          (C.species || []).filter(spLive).forEach(function (s) { addS(s.name + ' bonsai'); });
          var side = '';
          if (sugg.length) side += '<div class="mb-suggest__grp"><p class="mb-suggest__title">Suggestions</p>' + sugg.map(function (t) { return '<a class="mb-suggest__q" href="#" data-q="' + esc(t) + '">' + ico(I.search || '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', 16) + '<span>' + mark(t, q) + '</span></a>'; }).join('') + '</div>';
          if (liveSp.length) side += '<div class="mb-suggest__grp"><p class="mb-suggest__title">Species</p>' + liveSp.slice(0, 2).map(function (s) {
            var w = s.where === 'both' ? 'indoor or outdoor' : (s.where || '');
            return '<a class="mb-suggest__sp" href="' + esc(s.url) + '" data-sp="' + esc(s.slug) + '"><span><b>' + mark(s.name + ' bonsai', q) + '</b><small data-spcount>' + esc(s.latin) + (w ? ' · ' + esc(w) : '') + '</small></span>' + ico(I.arrow, 16) + '</a>';
          }).join('') + '</div>';
          if (arts.length) side += '<div class="mb-suggest__grp"><p class="mb-suggest__title">Care guides</p>' + arts.slice(0, 3).map(function (p) {
            return '<a class="mb-suggest__guide" href="' + esc(p.url) + '">' + (p.thumbnailUrl ? '<img src="' + esc(p.thumbnailUrl) + '" alt="" loading="lazy">' : '') + '<span>' + esc(p.name) + '</span></a>';
          }).join('') + '</div>';
          var nTrees = prods.filter(function (p) { return attr(p, C.attributes.treeType); }).length, nAll = strict.length ? prodAll.length : Math.max(total - arts.length, prods.length);
          var main = '';
          if (prods.length) main += '<div class="mb-suggest__head"><p class="mb-suggest__title">' + (nTrees >= prods.length / 2 ? 'Trees' : 'Products') + '</p><span>' + prods.length + ' of ' + nAll + '</span></div>' + prods.map(function (p) {
            var t = attr(p, C.attributes.treeType).toLowerCase(), one = t === String(C.attributes.oneOfAKind || 'One of a kind').toLowerCase(), sold = !inStock(p);
            var badge = sold && one ? '<em class="is-sold">FOUND ITS HOME</em>' : t ? '<em' + (one ? ' class="is-one"' : '') + '>' + tlabel(one) + '</em>' : '';
            var age = attr(p, C.attributes.age); if (age && !/^approx/i.test(age)) age = 'approx. ' + age.replace(/years?/i, 'yrs');
            var meta = [attr(p, C.attributes.latin) || p.subtitle, age || attr(p, C.attributes.where)].filter(Boolean).join(' · ');
            return '<a class="mb-suggest__row' + (sold ? ' is-sold' : '') + '" role="option" href="' + esc(p.url) + '" data-id="' + p.id + '"><img src="' + esc(p.thumbnailUrl || p.imageUrl || '') + '" alt="" loading="lazy"><span class="mb-suggest__name"><span class="mb-suggest__nm"><strong>' + mark(shortName(p.name), q) + '</strong>' + badge + '</span>' + (meta ? '<span class="mb-suggest__meta">' + esc(meta) + '</span>' : '') + '</span>' +
              (sold ? '<span class="mb-suggest__sold">Sold</span>' : '<span class="mb-suggest__price">' + esc(priceText(p)) + '</span>') + '</a>';
          }).join('') + '<div class="mb-suggest__foot"><a href="#" data-all>' + (nAll === 1 ? 'See 1 result' : 'See all ' + (nAll ? nAll + ' ' : '') + 'results') + '<i class="mb-suggest__q"> for “' + esc(x.mapped || q) + '”</i>' + ico(I.arrow, 16) + '</a><span>Press <kbd>Enter</kbd></span></div>';
          var note = '';
          var lat = (x.species || []).filter(function (sp) { return String(sp.latin || '').toLowerCase().indexOf(q.toLowerCase()) === 0; })[0];
          if (lat) note = '<p class="mb-suggest__note">Showing <b>' + esc(lat.name) + '</b>. <i>' + esc(q.charAt(0).toUpperCase() + q.slice(1)) + '</i> is its Latin name.</p>';
          else if (x.mapped && x.mapped.toLowerCase() !== q.toLowerCase() && x.mapped.toLowerCase().indexOf(q.toLowerCase()) < 0) note = '<p class="mb-suggest__note">Showing results for <b>' + esc(x.mapped) + '</b>.</p>';
          var html = note;
          if (main || side) html += '<div class="mb-suggest__grid' + (side ? '' : ' is-single') + (main ? '' : ' is-sideonly') + '">' + (side ? '<div class="mb-suggest__side">' + side + '</div>' : '') + '<div class="mb-suggest__main">' + (main || '<div class="mb-suggest__empty">No trees match “' + esc(q) + '” yet. <a href="#" data-all>Search everything</a></div>') + '</div></div>';
          else html += '<div class="mb-suggest__empty">No matches for “' + esc(q) + '” yet. Press Enter to search everything, or <a href="' + esc(C.urls.finder) + '">try the tree finder</a>.</div>';
          self.show(html);
          self.bindChips();
          $$('[data-sp]', self.box).forEach(function (a) {
            var s = speciesBy('slug', a.getAttribute('data-sp')); if (!s || !s.categoryId) return;
            api('products', { enabled: 'true', category: s.categoryId, limit: 1, responseFields: 'total' }).then(function (d) {
              var n = d && d.total, sm = $('[data-spcount]', a); if (n && sm) sm.textContent = n + (n === 1 ? ' tree' : ' trees') + ' · ' + (s.where === 'both' ? 'indoor or outdoor' : s.where);
            }).catch(function () {});
          });
          $$('[data-all]', self.box).forEach(function (all2) { all2.addEventListener('click', function (e) { e.preventDefault(); self.submit(); }); });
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
      var lat = (x.species || []).filter(function (sp) { return String(sp.latin || '').toLowerCase().indexOf(v.toLowerCase()) === 0; })[0];
      var kw = x.mapped || (lat ? lat.name : v);
      try { if (lat) sessionStorage.setItem('mb_latin', JSON.stringify({ kw: kw, q: v, name: lat.name })); else sessionStorage.removeItem('mb_latin'); } catch (e) {}
      openSearch({ keyword: kw });
    }
  };

  /* paieška lotyniškai: rezultatų puslapyje ta pati eilutė kaip pasiūlymuose (drobė „SearchMobile“) */
  function latinNote() {
    var t = $('.ec-page-title'); if (!t || $('.mb-latin-note')) return;
    var s = null; try { s = JSON.parse(sessionStorage.getItem('mb_latin')); } catch (e) {}
    var kw = (location.search.match(/[?&]keyword=([^&]*)/) || [])[1]; kw = kw ? decodeURIComponent(kw.replace(/\+/g, ' ')) : '';
    if (!s || !kw || String(s.kw).toLowerCase() !== kw.toLowerCase()) return;
    var n = el('<p class="mb mb-dyn mb-latin-note">Showing <b>' + esc(s.name) + '</b>. <i>' + esc(s.q.charAt(0).toUpperCase() + s.q.slice(1)) + '</i> is its Latin name.</p>');
    t.parentNode.insertBefore(n, t.nextSibling);
  }

  /* ================= 4b. Header search bar (canvas: logo · search · icons, menu below) ================= */
  function headerSearch() {
    if ($('.mb-hsearch')) return;
    var row = $('.ins-header__row'); if (!row) return;
    var ph = isDesktop() ? 'Search trees, species, pots, tools' : 'Search trees, pots, tools';
    var f = el('<form class="mb-hsearch" role="search" action="' + esc((C.storeBase || '/products') + '/search') + '"><label class="mb-sr" for="mb-hq">Search the shop</label>' +
      '<input id="mb-hq" class="mb-hsearch__input" type="search" name="keyword" placeholder="' + esc(ph) + '" autocomplete="off">' +
      '<button type="button" class="mb-hsearch__clear" aria-label="Clear search">' + ico('<path d="M6 6l12 12M18 6L6 18"/>', 18) + '</button>' +
      '<button type="submit" aria-label="Search">' + ico('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', 19) + '</button></form>');
    f.insertBefore(el('<button type="button" class="mb-hsearch__back" aria-label="Close search">' + ico('<path d="M15 5l-7 7 7 7"/>', 22) + '</button>'), f.firstChild);
    var input = $('input', f);
    $('.mb-hsearch__back', f).addEventListener('click', function () { input.blur(); Search.hide(); });
    $('.mb-hsearch__clear', f).addEventListener('click', function () { input.value = ''; input.focus(); Search.input = input; Search.empty(); });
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
      '<span class="mb-latest__badge' + (one ? ' is-one' : '') + '">' + tlabel(one) + '</span></a>' +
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
  /* drobė: „Indoor trees that forgive a missed watering … All of them are in stock today.“ */
  function finLead(fr) {
    var a = fr.ans || {}, w = { window: 'Indoor trees for a bright windowsill', desk: 'Trees that cope with a shelf or desk', garden: 'Outdoor trees for a garden or patio' }[a.where] || 'Trees',
      t = { few: ' that forgive a missed watering', learn: ' that are easy to learn on' }[a.time] || '';
    return w + t + '. All of them are in stock today.' + (fr.note ? ' ' + fr.note : '');
  }
  /* drobė: „Before your tree arrives“ – 3 gidai po rezultatais */
  function finGuides(ans) {
    if ($('.mb-finguides')) return;
    var want = ['first-bonsai-first-four-weeks', ans && ans.where === 'garden' ? 'outdoor-bonsai-winter-uk' : 'indoor-bonsai-light', 'how-to-water-a-bonsai'];
    guideList().then(function (list) {
      var slug = function (u) { return String(u || '').split('?')[0].replace(/\/$/, '').split('/').pop(); };
      var picked = want.map(function (w) { return list.filter(function (x) { return slug(x.url) === w; })[0]; }).filter(Boolean);
      if (!picked.length || $('.mb-finguides') || !H.classList.contains('mb-finder-res')) return;
      var sec = el('<section class="mb mb-dyn mb-srchguides mb-finguides" aria-labelledby="mb-fg-h"><h2 id="mb-fg-h" class="mb-srchguides__h">BEFORE YOUR TREE ARRIVES</h2><div class="mb-srchguides__row">' + picked.map(function (g) {
        return '<a class="mb-srchguide" href="' + esc(g.url) + '"><span class="mb-srchguide__img">' + ((g.hdThumbnailUrl || g.thumbnailUrl || g.imageUrl) ? '<img src="' + esc(g.hdThumbnailUrl || g.thumbnailUrl || g.imageUrl) + '" alt="" loading="lazy">' : '') + '</span><span class="mb-srchguide__t"><small>CARE GUIDE</small><strong>' + esc(g.name) + '</strong><em>Read the guide' + ico(I.arrow, 15) + '</em></span></a>';
      }).join('') + '</div></section>');
      var after = $('.mb-finmore') || $('.grid__wrap') || $('.grid__products');
      if (after && after.parentNode) after.parentNode.insertBefore(sec, after.nextSibling);
    }).catch(function (e) { log('finGuides', e); });
  }
  /* drobė Search: „Applied: Indoor × In stock × Clear all“ (pagal Ecwid filtrus adrese) */
  function applied(head, kw) {
    var q = new URLSearchParams(location.search), chips = [];
    q.forEach(function (v, k) {
      if (k === 'keyword' || !v) return;
      if (/^attribute_/.test(k)) v.split(',').forEach(function (x) { if (x) chips.push({ k: k, v: x, l: x }); });
      else if (k === 'inventory') chips.push({ k: k, v: v, l: v === 'instock' ? 'In stock' : 'Out of stock' });
      else if (k === 'onsale') chips.push({ k: k, v: v, l: 'On sale' });
      else if (k === 'categories') v.split(',').forEach(function (x) { chips.push({ k: k, v: x, l: CATNAME[x] || 'Category' }); });
      else if (/^price/.test(k)) chips.push({ k: k, v: v, l: (k === 'priceFrom' ? 'From £' : k === 'priceTo' ? 'Up to £' : '£') + v.replace('-', '–£') });
    });
    if (!chips.length) return;
    var row = el('<div class="mb-srchhead__applied"><span>Applied:</span>' + chips.map(function (c, i) { return '<button type="button" class="mb-pill" data-ap="' + i + '">' + esc(c.l) + ' <span aria-hidden="true">×</span><span class="mb-sr">Remove this filter</span></button>'; }).join('') + '<a href="#" class="mb-srchhead__clear" data-ap-clear>Clear all</a></div>');
    head.appendChild(row);
    row.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ap]'), c = e.target.closest('[data-ap-clear]'); if (!b && !c) return; e.preventDefault();
      var p = {}; if (kw) p.keyword = kw;
      if (b) { var drop = chips[+b.getAttribute('data-ap')];
        q.forEach(function (v, k) { if (k === 'keyword') return; var vals = v.split(','); if (k === drop.k) vals = vals.filter(function (x) { return x !== drop.v; }); vals = vals.filter(Boolean); if (vals.length && !(k === drop.k && !/^(attribute_|categories)/.test(k))) p[k] = vals.join(','); }); }
      openSearch(p);
    });
  }
  function searchPage(page) {
    var kw = (page.keywords || '').trim();
    var fr = ssGet('mb_finder', null);
    if (fr && Date.now() - fr.ts < 120000 && M.finder) {
      ssSet('mb_finder', null);
      var place = String(fr.labels[0] || '').toLowerCase(), forWhat = place ? (/^(bright|shelf|garden)/.test(place) ? 'a ' + place : place) : 'you';
      H.classList.add('mb-finder-res');
      var fh = el('<div class="mb mb-dyn mb-finderhead"><nav class="mb-crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><span aria-current="page">Tree finder</span></nav><span class="mb-finderhead__eyebrow">Tree finder · your results</span><h1 class="mb-finderhead__h">Trees for ' + esc(forWhat) + '</h1><p class="mb-finderhead__lead">' + esc(finLead(fr)) + '</p>' +
        '<div class="mb-finderhead__ans"><span>Your answers:</span>' + (fr.ans ? ['where', 'time', 'who'].filter(function (k) { return fr.ans[k] && C.finder[k][fr.ans[k]] && !(k === 'who' && fr.ans[k] === 'me'); }).map(function (k) { return '<button type="button" class="mb-pill" data-fin-drop="' + k + '">' + esc(C.finder[k][fr.ans[k]].label) + ' <span aria-hidden="true">×</span><span class="mb-sr">Remove this answer</span></button>'; }).join('') : fr.labels.map(function (l) { return '<a class="mb-pill" href="' + esc(C.urls.finder) + '">' + esc(l) + ' <span aria-hidden="true">×</span></a>'; }).join('')) + '<a class="mb-finderhead__change" href="' + esc(C.urls.finder) + '">Change my answers</a></div></div>');
      insertTop(fh);
      if (fr.ans) {
        var relax = function (k) { var a = Object.assign({}, fr.ans); if (k === 'where') a.where = a.where === 'desk' ? 'window' : null; else if (k === 'time') a.time = a.time === 'few' ? 'learn' : 'project'; else a.who = 'me'; return a; };
        fh.addEventListener('click', function (e) { var b = e.target.closest('[data-fin-drop]'); if (!b) return; var k = b.getAttribute('data-fin-drop'), a = Object.assign({}, fr.ans); a[k] = k === 'time' ? 'project' : k === 'who' ? 'me' : null; runFinder(a); });
        var opts = [];
        if (fr.ans.time === 'few') opts.push(['time', 'Include “some experience” trees']);
        else if (fr.ans.time === 'learn') opts.push(['time', 'Include trees for keen keepers']);
        if (fr.ans.where === 'desk') opts.push(['where', 'Include every bright-windowsill tree']);
        else if (fr.ans.where) opts.push(['where', 'Include ' + (fr.ans.where === 'garden' ? 'indoor' : 'outdoor') + ' trees too']);
        var count = function (a) { return api('products', Object.assign({}, finderParams(a).params, { limit: 1, responseFields: 'total' })).then(function (d) { return (d && d.total) || 0; }); };
        if (opts.length) Promise.all([count(fr.ans)].concat(opts.map(function (o) { return count(relax(o[0])); }))).then(function (n) {
          var chips = opts.map(function (o, i) { var plus = n[i + 1] - n[0]; return plus > 0 ? '<button type="button" class="mb-finmore__opt" data-fin-relax="' + o[0] + '">' + esc(o[1]) + ' (+' + plus + ')</button>' : ''; }).join('');
          if (!chips || $('.mb-finmore')) return;
          var box = el('<div class="mb mb-dyn mb-finmore"><h2>Want more choice?</h2><p>Each option widens one answer and shows how many more trees you would see.</p><div class="mb-finmore__opts">' + chips + '</div></div>');
          box.addEventListener('click', function (e) { var b = e.target.closest('[data-fin-relax]'); if (b) runFinder(relax(b.getAttribute('data-fin-relax'))); });
          waitFor(['.grid-product'], 8000).then(function () { var g = $('.grid__wrap') || $('.grid__products'); if (g && !$('.mb-finmore')) g.parentNode.insertBefore(box, g.nextSibling); var fg = $('.mb-finguides'); if (fg) box.parentNode.insertBefore(fg, box.nextSibling); });
        }).catch(function (e) { log('finder more', e); });
      }
      waitFor(['.grid-product'], 8000).then(function () { var n = $$('.grid-product').length, h = $('.mb-finderhead__h'); if (h && n) h.textContent = n + (n === 1 ? ' tree for ' : ' trees for ') + forWhat; setTimeout(function () { finGuides(fr.ans); }, 900); });
    }
    if (!kw) return;
    var x = expandQuery(kw);
    H.classList.add('mb-srch');
    var pills = function (list, cls) { return list.map(function (p) { return '<a class="mb-pill' + (cls || '') + '" href="#" data-mb-kw="' + esc(p) + '">' + esc(p) + '</a>'; }).join(''); };
    var head = el('<div class="mb mb-dyn mb-srchhead"><nav class="mb-crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><span aria-current="page">Search</span></nav><h1 class="mb-srchhead__h">Search results for “' + esc(kw) + '”</h1><p class="mb-srchhead__n" aria-live="polite"></p></div>');
    head.addEventListener('click', function (e) { var a = e.target.closest('[data-mb-kw]'); if (!a) return; e.preventDefault(); openSearch({ keyword: a.getAttribute('data-mb-kw') }); });
    insertTop(head);
    safe('applied', applied)(head, kw);
    var hq = D.getElementById('mb-hq'); if (hq && D.activeElement !== hq && !hq.value) hq.value = kw;
    articleIds().then(function (arts) {
      var tasks = [products({ keyword: kw, searchMethod: 'STOREFRONT', limit: 100, responseFields: 'total,items(id,categoryIds,attributes(name,value))' })];
      if (CID.careGuides) tasks.push(products({ keyword: kw, searchMethod: 'STOREFRONT', category: CID.careGuides, limit: 4 }));
      return Promise.all(tasks).then(function (r) {
        var items = (r[0].items || []).filter(function (p) { return arts.indexOf(p.id) < 0 && !hasCat(p, CID.careGuides); });
        var trees = items.filter(function (p) { return attr(p, C.attributes.treeType); }).length, other = items.length - trees;
        var guides = r[1] ? r[1].items || [] : [], gTotal = r[1] ? (r[1].total || guides.length) : 0;
        var parts = []; if (trees) parts.push(trees + (trees === 1 ? ' tree' : ' trees')); if (other) parts.push(other + (other === 1 ? ' product' : ' products')); if (gTotal) parts.push(gTotal + (gTotal === 1 ? ' care guide' : ' care guides'));
        var n = $('.mb-srchhead__n', head);
        var guideHtml = guides.length ? '<section class="mb mb-dyn mb-srchguides" aria-labelledby="mb-sg-h"><h2 id="mb-sg-h" class="mb-srchguides__h">CARE GUIDES FOR “' + esc(kw.toUpperCase()) + '”</h2><div class="mb-srchguides__row">' + guides.map(function (g) {
          return '<a class="mb-srchguide" href="' + esc(g.url) + '"><span class="mb-srchguide__img">' + (g.thumbnailUrl ? '<img src="' + esc(g.thumbnailUrl) + '" alt="" loading="lazy">' : '') + '</span><span class="mb-srchguide__t"><small>CARE GUIDE</small><strong>' + esc(g.name) + '</strong><em>Read the guide' + ico(I.arrow, 15) + '</em></span></a>';
        }).join('') + '</div></section>' : '';
        if (items.length) {
          if (n) n.textContent = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] + ' match' : parts[0] + ' match' + (parts[0] && /^1 /.test(parts[0]) ? 'es' : '');
          var host = $('.ec-store__search-page') || storeRoot();
          var tail = el('<div class="mb mb-dyn mb-srchtail">' + guideHtml + '<div class="mb-notquite"><div><h2>Not quite it?</h2><p>Try a popular search, let the tree finder narrow it down, or ask a bonsai keeper.</p><div class="mb-pills">' + pills(C.search.popular || []) + '</div></div><div class="mb-notquite__btns"><a class="mb-btn" href="' + esc(C.urls.finder) + '">Open the tree finder</a><a class="mb-btn mb-btn--line" href="' + esc(C.urls.contact) + '">Ask a bonsai keeper</a></div></div></div>');
          tail.addEventListener('click', function (e) { var a = e.target.closest('[data-mb-kw]'); if (!a) return; e.preventDefault(); openSearch({ keyword: a.getAttribute('data-mb-kw') }); });
          if (host && host.parentNode && host !== storeRoot()) host.parentNode.insertBefore(tail, host.nextSibling); else if (host) host.appendChild(tail);
          return;
        }
        /* Nothing (or only care guides) found: the canvas "No results" page */
        H.classList.add('mb-srch-empty');
        $('.mb-srchhead__h', head).textContent = (guides.length ? 'No trees match “' : 'No results for “') + kw + '”';
        if (n) n.remove();
        var did = x.mapped && x.mapped.toLowerCase() !== kw.toLowerCase() ? '<p class="mb-lead">Did you mean <a href="#" data-mb-kw="' + esc(x.mapped) + '"><b>' + esc(x.mapped) + '</b></a>?</p>' : '';
        var sp = (C.species || []).filter(spLive).map(function (s) { return '<a class="mb-pill" href="' + esc(s.url) + '">' + esc(s.name) + '</a>'; }).join('');
        var mail = 'mailto:' + C.contact.email + '?subject=' + encodeURIComponent('Looking for: ' + kw);
        var nr = el('<div class="mb mb-dyn mb-nores">' + did +
          '<p class="mb-nores__lead">We sell bonsai trees, pots and care supplies, and nothing called “' + esc(kw) + '” yet. Check the spelling, or try one of these.</p>' +
          '<div class="mb-nores__pop"><span>Popular searches:</span>' + pills(C.search.popular || []) + '</div>' +
          '<div class="mb-nores__grid"><div class="mb-nores__card"><h2>Browse by species</h2><div class="mb-pills">' + sp + '</div></div>' +
          '<div class="mb-nores__card is-dark"><span class="mb-eyebrow">TREE FINDER</span><h2>Not sure what to search for?</h2><p>Three questions about your home and your time. We show only trees that will thrive.</p><a class="mb-btn mb-btn--gold" href="' + esc(C.urls.finder) + '">Find my tree</a></div>' +
          '<div class="mb-nores__card"><h2>Looking for something special?</h2><p>Tell a bonsai keeper what you have in mind. If we can source it, we will let you know.</p><div class="mb-nores__btns"><a class="mb-btn mb-btn--line" href="' + esc(mail) + '">' + ico(I.mail, 18) + 'Email us</a></div></div></div>' +
          guideHtml.replace('mb mb-dyn mb-srchguides', 'mb-srchguides') +
          '<section class="mb-nores__new" aria-labelledby="mb-nn-h"><div class="mb-head"><h2 class="mb-h2" id="mb-nn-h">Just arrived</h2><a class="mb-head__link" href="' + esc(C.urls.bonsaiTrees) + '">See all new trees →</a></div><div class="mb-latest" data-mb-latest="4"><div class="mb-latest__ph" aria-hidden="true"></div><div class="mb-latest__ph" aria-hidden="true"></div><div class="mb-latest__ph" aria-hidden="true"></div><div class="mb-latest__ph" aria-hidden="true"></div></div></section></div>');
        nr.addEventListener('click', function (e) { var a = e.target.closest('[data-mb-kw]'); if (!a) return; e.preventDefault(); openSearch({ keyword: a.getAttribute('data-mb-kw') }); });
        head.parentNode.insertBefore(nr, head.nextSibling);
        catsReady.then(function () { safe('latest', latestTrees)(); });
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
      H.classList.toggle('mb-article', page.type === 'PRODUCT' && arts.indexOf(Number(page.productId)) > -1);
      H.classList.toggle('mb-artcat', page.type === 'CATEGORY' && !!CID.careGuides && Number(page.categoryId) === Number(CID.careGuides));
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
    var fmtS = function (dt) { return dt.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); };
    return { sameDay: sameDay, left: (h ? h + ' h ' : '') + mi + ' min', dispatch: fmt(disp), arrive: fmt(arr), dispatchShort: fmtS(disp), arriveShort: fmtS(arr), tomorrow: iso(disp) === iso(addDays(today, 1)) };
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
    openSheet('<h2 class="mb-h3" id="mb-sheet-title">Ask about this ' + (p && !attr(p, C.attributes.treeType) ? 'product' : 'tree') + '</h2>' +
      (p ? '<div class="mb-sheet__tree"><img src="' + esc(p.thumbnailUrl || '') + '" alt=""><div><strong>' + esc(name) + '</strong><br><span>' + esc(sub) + '</span></div></div>' : '') +
      '<div class="mb-sheet__opts">' + (wa ? '<a class="mb-btn" href="' + esc(wa) + '" target="_blank" rel="noopener">' + ico(I.chat, 20) + ' WhatsApp a bonsai keeper</a>' : '') +
      '<a class="mb-askcard" href="' + esc(mail) + '"><span class="mb-askcard__i"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg></span><span class="mb-askcard__t"><b>Email us</b><small>Ask anything. The tree’s name and link are added for you.</small></span></a>' +
      '<a class="mb-askcard" href="' + esc('mailto:' + C.contact.email + '?subject=' + encodeURIComponent('More photos of ' + name) + '&body=' + encodeURIComponent('Hi, could you send me more photos of ' + name + '? I would like to see: \n\n' + url + '\n')) + '"><span class="mb-askcard__i"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></span><span class="mb-askcard__t"><b>Ask for more photos</b><small>Roots, trunk base, the back of the tree. Tell us what you want to see.</small></span></a></div>' +
      '<p class="mb-sheet__note">' + esc(C.contact.replyNote || '') + ' The link to this tree is added to your message.</p>');
  }
  D.addEventListener('click', function (e) {
    var a = e.target.closest('[data-mb-ask]'); if (!a) return; e.preventDefault(); askSheet(window.__mbProduct || null);
  });

  /* Species follow: the Omnisend forms live on the Instant Site page C.follow.pageUrl (one form per species) */
  function followUrl(sp) { return C.follow.pageUrl + (sp ? '?species=' + encodeURIComponent(sp.slug) + '#follow-' + sp.slug : ''); }
  /* išsiuntimo dienos tekstu iš C.delivery.dispatchDays, pvz. „Monday to Thursday“ */
  function dispatchDaysText() {
    var dn = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], dd = ((C.delivery || {}).dispatchDays || [1, 2, 3, 4]).slice().sort();
    var run = dd.every(function (d, i) { return !i || d === dd[i - 1] + 1; });
    return dd.length > 2 && run ? dn[dd[0]] + ' to ' + dn[dd[dd.length - 1]] : dd.map(function (d) { return dn[d]; }).join(', ');
  }
  function followFormId(sp) { var f = (C.follow && C.follow.forms) || {}; return sp ? f[sp.slug] || '' : ''; }
  function followCta(sp, variant) {
    var name = sp ? (sp.inText || sp.name.toLowerCase()) : 'new', fid = followFormId(sp);
    var body = fid ? '<div class="mb-osform" id="omnisend-embedded-v2-' + esc(fid) + '"></div>' :
      '<a class="mb-btn mb-btn--small" href="' + esc(followUrl(sp)) + '" data-mb-follow="' + esc(sp ? sp.slug : '') + '">' + (sp ? 'Follow ' + esc(name) : 'Choose species to follow') + '</a>';
    var card = el('<div class="mb mb-follow ' + (variant || '') + '">' + (sp ? '<span class="mb-follow__eyebrow">FOLLOW ' + esc(sp.name.toUpperCase()) + '</span>' : '') +
      '<h3 class="mb-follow__h">' + (sp ? 'New ' + esc(name) + ' trees, straight to your inbox' : 'New trees, straight to your inbox') + '</h3>' +
      '<p class="mb-follow__p">We collect new arrivals in the species you follow and send one email once there are at least three, with up to five trees. Never more than one email every two months.</p>' + body + '</div>');
    if (fid) {
      /* head kodas paruošia formos vietą dar prieš Omnisend (#mb-ospool) – ją ir naudojame, kad forma visada įsikeltų */
      var pooled = D.getElementById('omnisend-embedded-v2-' + fid), slot = $('.mb-osform', card);
      if (pooled && slot && pooled.closest && pooled.closest('#mb-ospool')) slot.parentNode.replaceChild(pooled, slot);
      osFallback(card, sp, name);
    }
    return card;
  }
  /* jei Omnisend forma neįsikėlė per 10 s – vietoj tuščio ploto mygtukas į /follow */
  function osFallback(card, sp, name) {
    var t0 = Date.now();
    (function chk() {
      var f = $('.mb-osform', card); if (!f) return;
      if (f.querySelector('input, form, iframe')) { card.classList.add('mb-follow--ready'); return; }
      if (Date.now() - t0 > (C.follow && C.follow.waitMs || 10000)) {
        if (!card.isConnected) return;
        var a = el('<a class="mb-btn mb-btn--small mb-follow__btn" href="' + esc(followUrl(sp)) + '" data-mb-follow="' + esc(sp ? sp.slug : '') + '">' + (sp ? 'Follow ' + esc(name) : 'Choose species to follow') + '</a>');
        f.parentNode.replaceChild(a, f); card.classList.add('mb-follow--fallback'); return;
      }
      setTimeout(chk, 400);
    })();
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
    leaf: I.leaf, box: '<path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7"/>',
    feed: '<path d="M9 3h6v4l2 3v10a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V10l2-3z"/><path d="M7 13h10"/>', scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.1 8.1L20 20M8.1 15.9L20 4"/>',
    pot: '<path d="M4 9h16l-2 10H6z"/><path d="M3 9h18"/>', ruler: '<path d="M4 20L20 4"/><path d="M7 17l-2-2M10 14l-1.5-1.5M13 11l-2-2M16 8l-1.5-1.5"/>', home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
    check: '<path d="M20 6L9 17l-5-5"/>', tree: '<path d="M12 21v-6"/><path d="M7 15h10l-5-11z"/>', camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'
  };
  function productPlus(p, sp, one) {
    if (attr(p, C.attributes.treeType) && M.passport !== false) return treePage(p, sp, one);
    var G = (C.goods || {})[p.id]; if (G && M.passport !== false) return goodsPage(p, G);
    return productPlusSimple(p, sp, one);
  }
  function productPlusSimple(p, sp, one) {
    var side = $('.product-details__sidebar'), titleW = $('.product-details__product-title-wrapper') || first(C.selectors.productTitle);
    if (!side || !titleW || $('.mb-pbadge')) return;
    H.classList.add('mb-pd'); if (one) H.classList.add('mb-pd-one');
    var type = attr(p, C.attributes.treeType), sold = !inStock(p);
    if (type) titleW.parentNode.insertBefore(el('<span class="mb mb-dyn mb-pbadge' + (one ? ' is-one' : '') + '">' + (one ? (sold ? 'ONE OF A KIND · SOLD' : 'ONE OF A KIND · ONLY 1') : tlabel(false)) + '</span>'), titleW);
    var latin = attr(p, C.attributes.latin) || p.subtitle || '', age = attr(p, C.attributes.age), where = attr(p, C.attributes.where);
    var meta = [age ? 'approx. ' + age.replace(/^approx\.?\s*/i, '') + ' old' : '', where ? where.toLowerCase() + ' tree' : ''].filter(Boolean);
    if (latin || meta.length) titleW.parentNode.insertBefore(el('<p class="mb mb-dyn mb-pmeta">' + (latin ? '<i>' + esc(latin) + '</i>' : '') + (latin && meta.length ? ' · ' : '') + esc(meta.join(' · ')) + '</p>'), titleW.nextSibling);
    var priceRow = $('.product-details__product-price-row');
    if (type && priceRow) priceRow.parentNode.insertBefore(el('<div class="mb mb-dyn mb-ppromise"><img src="' + esc((C.footer.logo || '').replace(/[^/]+$/, 'seal-red.png')) + '" alt="" width="46" height="46">' +
      (one ? '<span><b>The tree you see is the tree you get.</b> A bonsai keeper checks it and packs it by hand before it leaves us.</span>' : '<span><b>Picked for you.</b> We have several trees like this one, and a bonsai keeper picks yours by hand. It will look very like the photos, but never identical.</span>') + '</div>'), priceRow.nextSibling);
    var gal = $('.details-gallery__wrap-inner') || $('.product-details__gallery');
    if (type && gal) gal.appendChild(el('<div class="mb mb-dyn mb-pgnote">' + ico(PI.camera, 22) + (one ? '<span>These are photos of <b>this exact tree</b>. Want another angle? <a href="#" data-mb-ask>Ask us</a> and we will photograph it for you.</span>' :
      '<span><b>Typical tree shown.</b> A bonsai keeper picks yours by hand, and it will look very like these photos.</span>') + '</div>'));
    var panel = $('.product-details__action-panel') || $('.details-product-purchase');
    var key = sp && sp.slug, care = key && CARE[key];
    var html = '';
    if (care) {
      var lvl = attr(p, C.attributes.care) || attr(p, 'Care level');
      html += '<div class="mb-glance" aria-label="Care at a glance">' + [[PI.sun, 'LIGHT', care[0]], [PI.drop, 'WATER', care[1]], [PI.snow, 'WINTER', care[2]], [PI.leaf, 'LEVEL', lvl ? (/beginner/i.test(lvl) ? 'Beginner friendly' : lvl) : '']].filter(function (x) { return x[2]; }).map(function (x) {
        return '<div>' + ico(x[0], 22) + '<small>' + x[1] + '</small><span>' + esc(x[2]) + '</span></div>'; }).join('') + '</div>';
    }
    /* Description: keep only the intro under "About this tree"; size table → spec cards; other parts → short accordions */
    var descSec = $('.product-details__sidebar .collapsible-section');
    var dbody = descSec && ($('.product-details__product-description', descSec) || $('.collapsible-section__body-inner', descSec));
    var D2 = splitDesc(dbody);
    var rows = {};
    (D2.size || []).forEach(function (n) { $$('tr', n).forEach(function (tr) { var c = $$('td', tr); if (c.length === 2) rows[c[0].textContent.trim().toLowerCase()] = c[1].textContent.replace(/\s+/g, ' ').trim(); }); });
    var hgt = rows['total height'] || rows['height'] || attr(p, C.attributes.height);
    hgt = (hgt || '').replace(/^approx(imately|\.)?\s*/i, '').replace(/,?\s*including the pot/i, ' incl. pot');
    var potSize = rows['pot length'] || rows['pot diameter'] || rows['pot size'] || '', pot = rows['pot'] || '';
    var specs = [['HEIGHT', hgt], age ? ['AGE', 'Approx. ' + age.replace(/^approx\.?\s*/i, '')] : ['WHERE IT LIVES', where]];
    if (pot || potSize) specs.push(['POT', [pot, potSize].filter(Boolean).join(' · '), 1]);
    specs = specs.filter(function (x) { return x[1]; });
    var narrow = specs.filter(function (x) { return !x[2]; });
    if (narrow.length % 2) narrow[narrow.length - 1][2] = 1;
    if (specs.length > 1) html += '<dl class="mb-specs">' + specs.map(function (x) { return '<div' + (x[2] ? ' class="is-wide"' : '') + '><dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl>';
    if (html && panel) panel.parentNode.insertBefore(el('<div class="mb mb-dyn mb-pcare">' + html + '</div>'), panel.nextSibling);
    if (descSec) {
      H.classList.add('mb-pd-open');
      var t = $('.collapsible-section__title', descSec); if (t) t.textContent = type ? 'About this tree' : 'About this product';
      var host = descSec.parentNode, base = C.storeBase || '/products';
      var guide = D2.guide ? D2.guide.getAttribute('href') : (care && care[3] ? base + '/' + care[3] : (where && /out/i.test(where) && !/in/i.test(where) ? base + '/outdoor-bonsai-winter-uk' : base + '/indoor-bonsai-light'));
      var guideText = D2.guide ? D2.guide.textContent.trim() : 'Read the full ' + (sp ? (sp.inText || sp.name.toLowerCase()) : 'bonsai') + ' care guide';
      function inner(nodes) { return nodes.map(function (n) { var c = n.cloneNode(true); c.classList.remove('mb-hid'); return c.outerHTML; }).join(''); }
      var more = '';
      if (D2.care && D2.care.length) more += '<details class="mb-pdet"><summary>Care</summary>' + inner(D2.care) + (type ? '<p><a href="' + esc(guide) + '">' + esc(guideText) + '</a></p>' : '') + '</details>';
      else if (type) more += '<details class="mb-pdet"><summary>Care</summary><p>' + (care ? esc(care[0]) + '. Water ' + esc(care[1].charAt(0).toLowerCase() + care[1].slice(1)) + '. ' : '') + '<a href="' + esc(guide) + '">' + esc(guideText) + '</a></p></details>';
      D2.other.forEach(function (o) { more += '<details class="mb-pdet"><summary>' + esc(o.title) + '</summary>' + inner(o.nodes) + '</details>'; });
      more += '<details class="mb-pdet"><summary>What is in the box</summary>' + (D2.box && D2.box.length ? inner(D2.box) : '<p>' + (type ? 'Your tree in its pot, packed upright in a sturdy box marked as a live plant, so it arrives settled.' : 'Your order, carefully packed in a sturdy box.') + '</p>') + '</details>';
      more += '<details class="mb-pdet"><summary>Delivery and returns</summary><p>Tracked UK delivery. We dispatch ' + dispatchDaysText() + ', so trees never wait in a depot over the weekend. <a href="' + esc(C.urls.delivery) + '">Delivery</a> · <a href="' + esc(C.urls.returns) + '">Returns</a></p></details>';
      host.parentNode.insertBefore(el('<div class="mb mb-dyn mb-pdets">' + more + '</div>'), host.nextSibling);
    }
  }
  /* Tree product page, canvas variant 1 ("Tree passport"): buy box chips + full-width passport, care, delivery, sizes, guides.
     Everything is filled in from the product's attributes and its description template, so it works for every tree. */
  function treePage(p, sp, one) {
    var side = $('.product-details__sidebar'), titleW = $('.product-details__product-title-wrapper') || first(C.selectors.productTitle), pd = $('.product-details');
    if (!side || !titleW || !pd || $('.mb-pbadge')) return;
    H.classList.add('mb-pd', 'mb-pd-v1'); if (one) H.classList.add('mb-pd-one');
    var sold = !inStock(p), base = C.storeBase || '/products';
    var latin = attr(p, C.attributes.latin) || p.subtitle || '', age = attr(p, C.attributes.age), where = attr(p, C.attributes.where);
    var lvl = attr(p, C.attributes.care) || attr(p, 'Care level'), key = sp && sp.slug, care = key && CARE[key];
    titleW.parentNode.insertBefore(el('<span class="mb mb-dyn mb-pbadge' + (one ? ' is-one' : '') + '">' + (one ? (sold ? 'ONE OF A KIND · SOLD' : 'ONE OF A KIND · ONLY 1') : tlabel(false)) + '</span>'), titleW);
    var meta = [age ? 'approx. ' + age.replace(/^approx\.?\s*/i, '') + ' old' : '', where ? where.toLowerCase() + ' tree' : ''].filter(Boolean);
    if (latin || meta.length) titleW.parentNode.insertBefore(el('<p class="mb mb-dyn mb-pmeta">' + (latin ? '<i>' + esc(latin) + '</i>' : '') + (latin && meta.length ? ' · ' : '') + esc(meta.join(' · ')) + '</p>'), titleW.nextSibling);

    /* Description → data (the description itself is hidden; its text reappears below, arranged) */
    var descSec = $('.product-details__sidebar .collapsible-section');
    var dbody = descSec && ($('.product-details__product-description', descSec) || $('.collapsible-section__body-inner', descSec));
    var D2 = splitDesc(dbody), rows = {};
    (D2.size || []).forEach(function (n) { $$('tr', n).forEach(function (tr) { var c = $$('td', tr); if (c.length === 2) rows[c[0].textContent.trim().toLowerCase()] = c[1].textContent.replace(/\s+/g, ' ').trim(); }); });
    if (descSec) H.classList.add('mb-pd-nodesc');
    var hgt = rows['total height'] || rows['height'] || attr(p, C.attributes.height) || '';
    var hShort = hgt.replace(/^approx(imately|\.)?\s*/i, '').replace(/,?\s*(including|incl\.?)\s*(the\s*)?pot\.?/i, '').trim();
    var pot = rows['pot'] || '', potLen = rows['pot length'] || '', potDia = rows['pot diameter'] || '';
    var potTxt = pot + (potLen ? (pot ? ', ' : '') + potLen + ' long' : potDia ? (pot ? ', ' : '') + potDia + ' across' : '');
    var w = (where || '').toLowerCase(), wIn = /indoor/.test(w), wOut = /outdoor/.test(w);
    var items = [];
    (D2.care || []).forEach(function (n) {
      $$('li', n).forEach(function (li) {
        var st = $('strong, b', li), t = li.textContent.replace(/\s+/g, ' ').trim(), lab = '', txt = t;
        if (st && t.indexOf(st.textContent.trim()) === 0) { lab = st.textContent.trim(); txt = t.slice(lab.length); }
        else { var m = t.match(/^([^–:\-]{2,32})\s*[–:\-]\s*(.+)$/); if (m) { lab = m[1]; txt = m[2]; } }
        lab = lab.replace(/[–:\-]\s*$/, '').trim(); txt = txt.replace(/^\s*[–:\-]\s*/, '').trim();
        if (lab && txt) items.push([lab, txt]);
      });
    });
    var after = items.filter(function (x) { return /deliver|arriv/i.test(x[0]); })[0];
    var winter = items.filter(function (x) { return /winter/i.test(x[0]); })[0];
    var cards = items.filter(function (x) { return x !== after; });
    if (cards.length > 4) cards = cards.filter(function (x) { return x !== winter; });
    cards = cards.slice(0, 4);
    if (!cards.length && care) cards = [['Light', care[0]], ['Watering', care[1]], ['Winter', care[2]]];
    function careIco(l) { l = l.toLowerCase(); return /light|location|position|placement|sun/.test(l) ? PI.sun : /water/.test(l) ? PI.drop : /feed|fertil/.test(l) ? PI.feed : /prun|trim|shap/.test(l) ? PI.scissors : /winter|temperat|frost/.test(l) ? PI.snow : /repot|soil/.test(l) ? PI.pot : I.leaf; }

    /* Buy box: chips under the price, promise, photo note */
    var priceRow = $('.product-details__product-price-row'), at = priceRow;
    var chips = [[I.leaf, lvl], [PI.ruler, hShort ? hShort + ' with pot' : ''], [PI.home, where]].filter(function (x) { return x[1]; });
    if (priceRow && chips.length) { at = el('<div class="mb mb-dyn mb-pchips">' + chips.map(function (c) { return '<span>' + ico(c[0], 16) + esc(c[1]) + '</span>'; }).join('') + '</div>'); priceRow.parentNode.insertBefore(at, priceRow.nextSibling); }
    if (at) at.parentNode.insertBefore(el('<div class="mb mb-dyn mb-ppromise"><img src="' + esc((C.footer.logo || '').replace(/[^/]+$/, 'seal-red.png')) + '" alt="" width="46" height="46">' +
      (one ? '<span><b>The tree you see is the tree you get.</b> A bonsai keeper checks it and packs it by hand before it leaves us.</span>' : '<span><b>Picked for you.</b> We have several trees like this one, and a bonsai keeper picks yours by hand. It will look very like the photos, but never identical.</span>') + '</div>'), at.nextSibling);

    if (priceRow && !$('.mb-pvat', priceRow)) { var pr = $('.details-product-price__value, .product-details__product-price .details-product-price', priceRow) || $('.product-details__product-price', priceRow); (pr || priceRow).appendChild(el('<span class="mb mb-dyn mb-pvat">incl. VAT</span>')); }
    var place = $('.details-product-purchase__place');
    if (place && !sold) { H.classList.add('mb-pd-instock'); place.parentNode.insertBefore(el('<p class="mb mb-dyn mb-pstock">In stock</p>'), place); }
    var bc = $('.ec-breadcrumbs');
    if (bc && !$('.mb-bcname', bc)) bc.appendChild(el('<span class="mb mb-dyn mb-bcname"><span aria-hidden="true">/</span><span aria-current="page">' + esc(p.name) + '</span></span>'));
    /* 1. Passport + "for you if" */
    var common = rows['common name'] || attr(p, C.attributes.species) || (sp && sp.name) || '', bot = rows['botanical name'] || latin;
    var prow = [['COMMON NAME', esc(common)], ['BOTANICAL NAME', bot ? '<i>' + esc(bot) + '</i>' : ''],
      ['WHICH TREE YOU GET', one ? 'This exact tree, the one in the photos' : 'Picked for you by hand, from several like the one in the photos'],
      ['AGE', age ? esc('Approx. ' + age.replace(/^approx\.?\s*/i, '')) : ''], ['TOTAL HEIGHT', esc(hgt)], ['POT', esc(potTxt)],
      ['FOLIAGE', esc(rows.foliage || '')], ['PLACEMENT', esc(rows.placement || '')], ['CARE LEVEL', esc(lvl)]].filter(function (r) { return r[1]; });
    var intro = (D2.intro || []).map(function (n) { return n.textContent.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    var fit = [];
    if (/beginner/i.test(lvl)) fit.push(['It is your first bonsai', 'Care level: beginner']);
    else if (/some/i.test(lvl)) fit.push(['You have kept a bonsai before', 'Care level: some experience']);
    else if (/experi|advanc/i.test(lvl)) fit.push(['You have kept bonsai for a while', 'Care level: experienced']);
    if (wIn) fit.push(['You have a bright windowsill', rows.placement || 'It lives indoors in good light']);
    if (wOut && !wIn) fit.push(['You have a sunny outdoor spot', rows.placement || 'It lives outdoors all year']);
    if (wIn && wOut) fit.push(['You would like it outside too', 'Indoor or outdoor' + (care && care[2] ? ': ' + care[2].charAt(0).toLowerCase() + care[2].slice(1) : '')]);
    if (one && !sold) fit.push(['You want a tree no one else has', 'One of a kind: you get this exact tree']);
    else if (Number(p.price) > 0 && Number(p.price) < 50) fit.push(['You are looking for a gift under £50', 'It costs ' + priceText(p)]);
    fit = fit.slice(0, 4);
    var html = '<section class="mb-pp" aria-labelledby="mb-pp-h"><div class="mb-pp__card"><div class="mb-pp__head"><div><span class="mb-eyebrow">TREE PASSPORT</span><h2 class="mb-pp__h" id="mb-pp-h">' + esc(common) + (bot ? ' · <i>' + esc(bot) + '</i>' : '') + '</h2></div>' +
      '<img src="' + esc((C.footer.logo || '').replace(/[^/]+$/, 'seal-red.png')) + '" alt="" width="64" height="64"></div>' +
      '<dl class="mb-pp__rows">' + prow.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join('') + '</dl></div>' +
      (fit.length ? '<div class="mb-pp__fit"><span class="mb-eyebrow">A GOOD MATCH IF</span><h3>This tree is for you if…</h3><ul>' + fit.map(function (f) { return '<li><span class="mb-pp__ok">' + ico(PI.check, 15) + '</span><span><strong>' + esc(f[0]) + '</strong><small>' + esc(f[1]) + '</small></span></li>'; }).join('') + '</ul>' +
        '<button type="button" class="mb-pp__ask" data-mb-ask>' + ico(I.chat, 17) + 'Not sure? Ask a bonsai keeper</button></div>' : '') + '</section>';

    /* 2. Living with it + this month */
    var guide = D2.guide ? D2.guide.getAttribute('href') : (care && care[3] ? base + '/' + care[3] : '');
    var spName = (sp && sp.name) || common;
    var guideText = spName ? 'Read the full ' + spName + ' care guide' : (D2.guide ? D2.guide.textContent.trim() : '');
    var lp = londonParts(), mo = lp.m, season = (mo === 12 || mo <= 2) ? 'winter' : mo <= 5 ? 'spring' : mo <= 8 ? 'summer' : 'autumn';
    var kind = wIn && wOut ? 'both' : wOut ? 'outdoor' : 'indoor', SN = (C.seasonNotes || {})[season] || {};
    var note = (season === 'winter' && winter && kind === 'outdoor') ? winter[1] : (SN[kind] || '');
    if (note && spName) note = note.replace(/^It /, spName + ' ');
    var MON = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'][mo - 1];
    if (cards.length) html += '<section class="mb-pl" aria-labelledby="mb-pl-h"><div class="mb-pl__top"><div><span class="mb-eyebrow">LIVING WITH IT</span><h2 class="mb-h2" id="mb-pl-h">What this tree asks of you</h2></div>' +
      (guide && guideText ? '<a href="' + esc(guide) + '">' + esc(guideText) + ' →</a>' : '') + '</div>' +
      '<div class="mb-pl__cards">' + cards.map(function (c) { return '<div class="mb-pl__card"><span class="mb-pl__ico">' + ico(careIco(c[0]), 22) + '</span><h3>' + esc(c[0]) + '</h3><p>' + esc(c[1]) + '</p></div>'; }).join('') + '</div>' +
      (note ? '<div class="mb-pl__month"><span class="mb-pl__mico">' + ico(PI[season === 'winter' ? 'snow' : season === 'summer' ? 'sun' : 'leaf'] || I.leaf, 24) + '</span><div><span class="mb-eyebrow">THIS MONTH · ' + MON + '</span><p>' + esc(note) + '</p></div><small>Changes by itself each month</small></div>' : '') + '</section>';

    /* 3. What arrives + when */
    var boxLi = [], boxNotes = [];
    (D2.box || []).forEach(function (n) { if (/^(UL|OL)$/.test(n.tagName)) $$('li', n).forEach(function (li) { boxLi.push(li.textContent.replace(/\s+/g, ' ').trim()); }); else { var t = n.textContent.replace(/\s+/g, ' ').trim(); if (t) boxNotes.push(t); } });
    if (!boxLi.length) boxLi = ['Your tree, planted in its pot'];
    function boxIco(t) { return /pot\b|pot,/i.test(t) && !/live/i.test(t) ? PI.pot : /live|bonsai|tree/i.test(t) ? PI.tree : PI.check; }
    var R = C.delivery || {}, dn = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], dd = (R.dispatchDays || []).slice().sort();
    var days = dd.length ? (dd.length > 2 ? dn[dd[0]] + ' to ' + dn[dd[dd.length - 1]] : dd.map(function (x) { return dn[x]; }).join(' and ')) : '';
    var when = '';
    if (!sold) {
      var e = deliveryEstimate();
      when = '<div class="mb-pa__col"><span class="mb-eyebrow">FROM OUR HANDS TO YOURS</span><h2 class="mb-h3">When it reaches you</h2><ol class="mb-pa__steps">' +
        '<li><b>Today</b><span>You order.' + (days ? ' Live trees leave us ' + esc(days) + ' only.' : '') + '</span></li>' +
        '<li><b>' + (e.sameDay ? 'Today' : esc(e.dispatchShort)) + '</b><span>A bonsai keeper checks the tree and packs it upright in a box marked as a live plant.</span></li>' +
        '<li class="is-end"><b>' + esc(e.arriveShort) + '</b><span>It arrives with tracked UK delivery.</span></li></ol>' +
        '<a class="mb-pa__link" href="' + esc(C.urls.delivery) + '">Delivery and returns →</a></div>';
    }
    html += '<section class="mb-pa"><div class="mb-pa__col"><span class="mb-eyebrow">WHAT ARRIVES</span><h2 class="mb-h3">In the box</h2><ul class="mb-pa__box">' +
      boxLi.map(function (t) { return '<li><span>' + ico(boxIco(t), 18) + '</span>' + esc(t) + '</li>'; }).join('') + '</ul>' +
      boxNotes.map(function (t) { return '<p class="mb-pa__note">' + esc(t) + '</p>'; }).join('') + '</div>' + when + '</section>';
    html += '<section class="mb-po" hidden></section>';
    var full = el('<div class="mb mb-dyn mb-pfull">' + html + '</div>');
    pd.parentNode.insertBefore(full, pd.nextSibling);

    /* 4. Same species: other sizes (or more trees of the species) */
    if (spLive(sp)) api('products', { enabled: 'true', category: sp.categoryId, limit: 40, responseFields: LFIELDS }).then(function (d) {
      var others = ((d && d.items) || []).filter(function (x) { return x.id !== p.id && inStock(x) && attr(x, C.attributes.treeType); })
        .sort(function (a, b) { return (a.price || 0) - (b.price || 0); }).slice(0, 3);
      var box = $('.mb-po', full); if (!others.length || !box) return;
      var card = function (x, me) {
        var o = attr(x, C.attributes.treeType).toLowerCase() === String(C.attributes.oneOfAKind || 'One of a kind').toLowerCase(), img = x.hdThumbnailUrl || x.imageUrl || x.thumbnailUrl || '';
        return '<' + (me ? 'div' : 'a href="' + esc(x.url) + '"') + ' class="mb-po__card' + (me ? ' is-me' : '') + '"><span class="mb-po__img"><img src="' + esc(img) + '" alt="' + esc(x.name) + '" loading="lazy"><em' + (o ? ' class="is-one"' : '') + '>' + tlabel(o) + '</em></span>' +
          '<span class="mb-po__body"><strong>' + esc(shortName(x.name)) + '</strong><small>' + esc(me ? 'You are looking at this one' : treeMeta(x)) + '</small><b>' + esc(priceText(x)) + '</b><span class="mb-po__btn">' + (me ? 'Selected' : 'View this tree') + '</span></span></' + (me ? 'div' : 'a') + '>';
      };
      var nm = sp.name;
      box.innerHTML = '<span class="mb-eyebrow">' + (one ? 'MORE OF THIS SPECIES' : 'THE SAME TREE, OTHER SIZES') + '</span><h2 class="mb-h3">' + esc(one ? 'More ' + nm.toLowerCase() + ' trees' : nm + ' in other sizes') + '</h2>' +
        '<div class="mb-po__row">' + (one ? '' : card(p, true)) + others.slice(0, one ? 3 : 2).map(function (x) { return card(x, false); }).join('') + '</div>';
      box.hidden = false;
    }).catch(function (e) { log('sizes', e); });

    /* 5. Care guides under "Everything it needs" */
    if (CID.careGuides) api('products', { enabled: 'true', category: CID.careGuides, limit: 100, responseFields: 'items(id,name,url,thumbnailUrl,hdThumbnailUrl)' }).then(function (d) {
      var list = (d && d.items) || [], slugOf2 = function (u) { return String(u || '').split('?')[0].replace(/\/$/, '').split('/').pop(); };
      var want = [guide ? slugOf2(guide) : '', one ? 'what-makes-a-specimen-bonsai' : (wOut && !wIn ? 'outdoor-bonsai-winter-uk' : /beginner/i.test(lvl) ? 'first-bonsai-first-four-weeks' : 'indoor-bonsai-light'), 'bonsai-delivery-day-one'];
      var picked = []; want.forEach(function (sl) { var g = list.filter(function (x) { return sl && slugOf2(x.url) === sl; })[0]; if (g && picked.indexOf(g) < 0 && picked.length < 2) picked.push(g); });
      if (!picked.length || $('.mb-pguides')) return;
      var sec = el('<section class="mb mb-dyn mb-pguides" aria-label="Care guides">' + picked.map(function (g) {
        return '<a class="mb-pguide" href="' + esc(g.url) + '"><span class="mb-pguide__img"><img src="' + esc(g.hdThumbnailUrl || g.thumbnailUrl || '') + '" alt="" loading="lazy"></span><span class="mb-pguide__t"><small>CARE GUIDE</small><strong>' + esc(g.name) + '</strong><em>Read the guide ' + ico(I.arrow, 15) + '</em></span></a>';
      }).join('') + '</section>');
      var rel = $('.ec-related-products');
      if (rel && rel.parentNode) rel.parentNode.insertBefore(sec, rel.nextSibling); else full.appendChild(sec);
    }).catch(function (e) { log('guides', e); });
  }
  /* 1.0.13: non-tree products (soil, feed, care kits) – the same page design as trees, filled in from C.goods */
  function goodsPage(p, G) {
    var side = $('.product-details__sidebar'), titleW = $('.product-details__product-title-wrapper') || first(C.selectors.productTitle), pd = $('.product-details');
    if (!side || !titleW || !pd || $('.mb-pbadge')) return;
    H.classList.add('mb-pd', 'mb-pd-v1', 'mb-pd-goods');
    var sold = !inStock(p), base = C.storeBase || '/products', seal = (C.footer.logo || '').replace(/[^/]+$/, 'seal-red.png');
    titleW.parentNode.insertBefore(el('<span class="mb mb-dyn mb-pbadge">' + esc(G.badge || 'BONSAI CARE') + '</span>'), titleW);
    if (G.meta) titleW.parentNode.insertBefore(el('<p class="mb mb-dyn mb-pmeta">' + esc(G.meta) + '</p>'), titleW.nextSibling);
    var descSec = $('.product-details__sidebar .collapsible-section');
    var dbody = descSec && ($('.product-details__product-description', descSec) || $('.collapsible-section__body-inner', descSec));
    var D2 = splitDesc(dbody);
    if (descSec) H.classList.add('mb-pd-nodesc');
    var priceRow = $('.product-details__product-price-row');
    var chips = (G.chips || []).filter(function (x) { return x[1]; });
    if (priceRow && chips.length) priceRow.parentNode.insertBefore(el('<div class="mb mb-dyn mb-pchips">' + chips.map(function (c) { return '<span>' + ico(PI[c[0]] || I.leaf, 16) + esc(c[1]) + '</span>'; }).join('') + '</div>'), priceRow.nextSibling);
    if (priceRow && !$('.mb-pvat', priceRow)) { var pr = $('.details-product-price__value, .product-details__product-price .details-product-price', priceRow) || $('.product-details__product-price', priceRow); (pr || priceRow).appendChild(el('<span class="mb mb-dyn mb-pvat">incl. VAT</span>')); }
    var place = $('.details-product-purchase__place');
    if (place && !sold) { H.classList.add('mb-pd-instock'); place.parentNode.insertBefore(el('<p class="mb mb-dyn mb-pstock">In stock</p>'), place); }
    var bc = $('.ec-breadcrumbs');
    if (bc && !$('.mb-bcname', bc)) bc.appendChild(el('<span class="mb mb-dyn mb-bcname"><span aria-hidden="true">/</span><span aria-current="page">' + esc(p.name) + '</span></span>'));
    /* 1. Passport + "for you if" */
    var rows = (G.rows || []).filter(function (r) { return r[1]; }), fit = (G.fit || []).slice(0, 4);
    var html = '<section class="mb-pp" aria-labelledby="mb-pp-h"><div class="mb-pp__card"><div class="mb-pp__head"><div><span class="mb-eyebrow">PRODUCT PASSPORT</span><h2 class="mb-pp__h" id="mb-pp-h">' + esc(shortName(p.name)) + '</h2></div>' +
      '<img src="' + esc(seal) + '" alt="" width="64" height="64"></div>' +
      '<dl class="mb-pp__rows">' + rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl></div>' +
      (fit.length ? '<div class="mb-pp__fit"><span class="mb-eyebrow">A GOOD MATCH IF</span><h3>This is for you if…</h3><ul>' + fit.map(function (f) { return '<li><span class="mb-pp__ok">' + ico(PI.check, 15) + '</span><span><strong>' + esc(f[0]) + '</strong><small>' + esc(f[1]) + '</small></span></li>'; }).join('') + '</ul>' +
        '<button type="button" class="mb-pp__ask" data-mb-ask>' + ico(I.chat, 17) + 'Not sure? Ask a bonsai keeper</button></div>' : '') + '</section>';
    /* 2. How to use */
    var guide = D2.guide ? D2.guide.getAttribute('href') : '', guideText = D2.guide ? 'Read: ' + D2.guide.textContent.trim() : '';
    var useIco = function (t, i) { t = t.toLowerCase(); return /scissor|prun|trim/.test(t) ? PI.scissors : /snip/.test(t) ? PI.scissors : /fertil|feed|mix|dilut/.test(t) ? PI.feed : /water|rinse|drain/.test(t) ? PI.drop : /shake|before/.test(t) ? PI.check : /pot|repot|shallow|azalea|acid/.test(t) ? PI.pot : PI.leaf; };
    if (G.use && G.use.length) html += '<section class="mb-pl' + (G.steps ? ' mb-pl--steps' : '') + '" aria-labelledby="mb-pl-h"><div class="mb-pl__top"><div><span class="mb-eyebrow">' + (G.kind === 'kit' ? 'IN USE' : 'HOW TO USE') + '</span><h2 class="mb-h2" id="mb-pl-h">' + esc(G.useTitle || 'How to use it') + '</h2></div>' +
      (guide && guideText ? '<a href="' + esc(guide) + '">' + esc(guideText) + ' →</a>' : '') + '</div>' +
      '<div class="mb-pl__cards">' + G.use.map(function (c, i) { return '<div class="mb-pl__card"><span class="mb-pl__ico">' + (G.steps ? '<b>' + (i + 1) + '</b>' : ico(useIco(c[0] + ' ' + c[1], i), 22)) + '</span><h3>' + esc(c[0]) + '</h3><p>' + esc(c[1]) + '</p></div>'; }).join('') + '</div></section>';
    /* 3. In the box + when */
    var when = '';
    if (!sold) {
      var e = deliveryEstimate();
      when = '<div class="mb-pa__col"><span class="mb-eyebrow">FROM OUR HANDS TO YOURS</span><h2 class="mb-h3">When it reaches you</h2><ol class="mb-pa__steps">' +
        '<li><b>Today</b><span>You order.</span></li>' +
        '<li><b>' + (e.sameDay ? 'Today' : esc(e.dispatchShort)) + '</b><span>We pack your order.</span></li>' +
        '<li class="is-end"><b>' + esc(e.arriveShort) + '</b><span>It arrives with tracked UK delivery.</span></li></ol>' +
        '<a class="mb-pa__link" href="' + esc(C.urls.delivery) + '">Delivery and returns →</a></div>';
    }
    html += '<section class="mb-pa"><div class="mb-pa__col"><span class="mb-eyebrow">WHAT ARRIVES</span><h2 class="mb-h3">In the box</h2><ul class="mb-pa__box">' +
      (G.box || [p.name]).map(function (t) { return '<li><span>' + ico(/scissor|snip/i.test(t) ? PI.scissors : /fertil|feed|ml/i.test(t) ? PI.feed : PI.box, 18) + '</span>' + esc(t) + '</li>'; }).join('') + '</ul>' +
      (G.note ? '<p class="mb-pa__note">' + esc(G.note) + '</p>' : '') + '</div>' + when + '</section>';
    var full = el('<div class="mb mb-dyn mb-pfull">' + html + '</div>');
    pd.parentNode.insertBefore(full, pd.nextSibling);
    /* 4. Care guides under "Everything it needs" */
    guideList().then(function (list) {
      var slugOf2 = function (u) { return String(u || '').split('?')[0].replace(/\/$/, '').split('/').pop(); };
      var want = [guide ? slugOf2(guide) : ''].concat(G.guides || []), picked = [];
      want.forEach(function (sl) { var g = list.filter(function (x) { return sl && slugOf2(x.url) === sl; })[0]; if (g && picked.indexOf(g) < 0 && picked.length < 2) picked.push(g); });
      if (!picked.length || $('.mb-pguides')) return;
      var sec = el('<section class="mb mb-dyn mb-pguides" aria-label="Care guides">' + picked.map(function (g) {
        return '<a class="mb-pguide" href="' + esc(g.url) + '"><span class="mb-pguide__img"><img src="' + esc(g.hdThumbnailUrl || g.thumbnailUrl || '') + '" alt="" loading="lazy"></span><span class="mb-pguide__t"><small>CARE GUIDE</small><strong>' + esc(g.name) + '</strong><em>Read the guide ' + ico(I.arrow, 15) + '</em></span></a>';
      }).join('') + '</section>');
      var rel = $('.ec-related-products');
      if (rel && rel.parentNode) rel.parentNode.insertBefore(sec, rel.nextSibling); else full.appendChild(sec);
    });
  }
  function splitDesc(root) {
    var out = { size: null, care: null, box: null, guide: null, other: [], intro: [] }, cur = 'intro', curOther = null, introN = 0;
    if (!root) return out;
    var nodes = [];
    [].slice.call(root.children).forEach(function (n) {
      /* Some descriptions wrap paragraphs and lists inside <h2>: treat such an <h2> as a plain box */
      if ((n.tagName === 'H1' || n.tagName === 'H2') && $('p, ol, ul, table, div', n)) { n.classList.add('mb-h2wrap'); [].slice.call(n.children).forEach(function (c) { nodes.push(c); }); }
      else nodes.push(n);
    });
    nodes.forEach(function (n) {
      var tag = n.tagName, txt = (n.textContent || '').trim();
      if (tag === 'H1' || tag === 'H2') { n.classList.add('mb-hid'); return; }
      if (/^H[3-6]$/.test(tag) && cur === 'intro' && !introN) { n.classList.add('mb-hid'); return; } /* first heading is only the product title */
      if (/^H[3-6]$/.test(tag)) {
        var l = txt.toLowerCase(); n.classList.add('mb-hid');
        cur = /size|detail|spec/.test(l) ? 'size' : /care|where to place|look after/.test(l) ? 'care' : /include|in the box/.test(l) ? 'box' : 'other';
        if (cur === 'other') { curOther = { title: txt, nodes: [] }; out.other.push(curOther); } else out[cur] = out[cur] || [];
        return;
      }
      var st = tag === 'P' && n.querySelector('strong');
      if (st && st.textContent.trim() === txt && /included|pack contents|in the box/i.test(txt)) { n.classList.add('mb-hid'); cur = 'box'; out.box = out.box || []; return; }
      if (tag === 'P' && /^care guide:/i.test(txt)) { out.guide = n.querySelector('a'); n.classList.add('mb-hid'); return; }
      if (cur === 'intro') { if (txt) { introN++; out.intro.push(n); } return; }
      n.classList.add('mb-hid');
      if (cur === 'other') curOther.nodes.push(n); else out[cur].push(n);
    });
    return out;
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
      var c = $('.details-product-options input[type="radio"]:checked'), a = $('.mb-gcard__amt'), v = c ? String(c.value).replace(/\.00$/, '') : '£25';
      if (a) a.textContent = v;
      $$('.details-product-option .form-control__inline-label label').forEach(function (l) { if (/\.00\s*$/.test(l.textContent)) l.textContent = l.textContent.replace(/\.00\s*$/, ''); });
      var ot = $('.details-product-option__title'); if (ot && /select amount/i.test(ot.textContent)) ot.textContent = 'Choose an amount';
      $$('.details-product-purchase .form-control__button-text').forEach(function (bt) { if (/^add to basket/i.test(bt.textContent.trim())) bt.textContent = 'Add to basket · ' + v; });
      var dp = $('.product-details__sidebar .product-details__product-description p'), tw = $('.product-details__product-title-wrapper');
      if (dp && tw && !$('.mb-gdesc')) { var g = el('<p class="mb mb-dyn mb-gdesc"></p>'); g.textContent = dp.textContent; tw.parentNode.insertBefore(g, tw.nextSibling); dp.classList.add('mb-gdesc-src'); }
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
    Catalog.byId(id).then(function (d) {
      var p = (d.items || [])[0]; if (!p) return;
      window.__mbProduct = p;
      waitFor(C.selectors.purchase, 20000).then(function (purchase) {
        var anchor = purchase || first(C.selectors.productTitle);
        if (!anchor) { log('product: no anchor'); return; }
        var spv = attr(p, C.attributes.species), sp = speciesBy('value', spv);
        var one = attr(p, C.attributes.treeType).toLowerCase() === String(C.attributes.oneOfAKind).toLowerCase();
        var after = anchor;
        function put(node) { after.parentNode.insertBefore(node, after.nextSibling); after = node; }
        if (p.isGiftCard) { safe('giftPage', giftPage)(p); return; }
        if (M.productPlus !== false) safe('productPlus', productPlus)(p, sp, one);
        if (inStock(p)) { put(el('<button type="button" class="mb-dyn mb-askbtn mb-askbtn--big" data-mb-ask>' + ico(I.chat, 18) + ' Ask about this ' + (attr(p, C.attributes.treeType) ? 'tree' : 'product') + '</button>')); put(el('<p class="mb-dyn mb-asknote">Email a bonsai keeper · ' + esc((C.contact.replyNote || '').replace(/^A bonsai keeper replies /i, 'replies ')) + '</p>')); }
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
        if (!inStock(p)) { var ask = el('<button type="button" class="mb-dyn mb-askbtn" data-mb-ask>' + ico(I.chat, 18) + ' Ask about this ' + (attr(p, C.attributes.treeType) ? 'tree' : 'product') + '</button>'); put(ask); }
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
      var bar = el('<div class="mb mb-dyn mb-sticky" id="mb-sticky" aria-hidden="true"><img src="' + esc(p.thumbnailUrl || '') + '" alt=""><div class="mb-sticky__txt"><span class="mb-sticky__name">' + esc(p.name) + '</span><span class="mb-sticky__price">' + esc(priceText(p)) + '</span></div><button type="button" class="mb-btn" tabindex="-1"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1.5 12h-11z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>Add to basket</button></div>');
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

  /* ================= 10b. Basket page (canvas: delivery bar, badges, trust list) ================= */
  var CartPlus = {
    obs: null, data: {}, total: null,
    start: function () {
      CartPlus.stop();
      var root = $('.ec-cart') || $('.ecwid-productBrowser'); if (!root) return;
      CartPlus.load();
      CartPlus.obs = new MutationObserver(debounce(function () { if (H.classList.contains('mb-p-cart')) CartPlus.paint(); else CartPlus.stop(); }, 120));
      CartPlus.obs.observe(root, { childList: true, subtree: true });
    },
    stop: function () { if (CartPlus.obs) { CartPlus.obs.disconnect(); CartPlus.obs = null; } },
    load: function () {
      if (!(window.Ecwid && Ecwid.Cart)) return;
      var done = function (order) {
        var items = (order && (order.items || (order.cart && order.cart.items))) || [];
        CartPlus.total = order && order.subtotal != null ? Number(order.subtotal) : items.reduce(function (a, i) { return a + (Number(i.price || (i.product && i.product.price)) || 0) * (i.quantity || 1); }, 0);
        var ids = items.map(function (i) { return (i.product && i.product.id) || i.productId; }).filter(Boolean);
        CartPlus.paint();
        if (ids.length) Catalog.all().then(function (all) { all.forEach(function (x) { CartPlus.data[x.id] = x; }); CartPlus.paint(); }).catch(function () {
          products({ productId: ids.join(','), limit: 100 }).then(function (d) { (d.items || []).forEach(function (x) { CartPlus.data[x.id] = x; }); CartPlus.paint(); }).catch(function () {});
        });
      };
      if (Ecwid.Cart.calculateTotal) Ecwid.Cart.calculateTotal(done); else Ecwid.Cart.get(done);
    },
    paint: function () {
      var top = $('.ec-cart__products'), side = $('.ec-cart__sidebar-inner') || (top && top.parentNode);
      if (CartPlus.obs) CartPlus.obs.disconnect();
      try {
        if (Catalog.items && !Object.keys(CartPlus.data).length) Catalog.items.forEach(function (x) { CartPlus.data[x.id] = x; });
        var dsub = Co.dom($('.ec-cart__sidebar')).rows.filter(function (r) { return r.kind === 'sub'; })[0];
        if (dsub && dsub.value != null) CartPlus.total = dsub.value;
        var over = Number(C.freeDeliveryOver || 0);
        if (top && over && CartPlus.total != null) {
          var bar = $('.mb-cartship'), left = Math.max(0, over - CartPlus.total), pct = Math.min(100, Math.round(CartPlus.total / over * 100));
          var html = '<span class="mb-cartship__t">' + ico(I.van, 18) + (left > 0 ? 'You are ' + esc(C.currency) + left.toFixed(2) + ' away from free UK delivery.' : 'You have unlocked free UK delivery.') + '</span><span class="mb-cartship__bar"><i style="width:' + pct + '%"></i></span>';
          if (!bar) { bar = el('<div class="mb mb-dyn mb-cartship" role="status"></div>'); top.parentNode.insertBefore(bar, top); }
          setHTML(bar, html);
        }
        $$('.ec-cart-item:not(.ec-cart-item--summary)').forEach(function (row) {
          if ($('.mb-cbadge, .mb-cmeta', row)) return;
          var a = $('.ec-cart-item__title', row); if (!a) return;
          var name = a.textContent.trim(), p = null;
          Object.keys(CartPlus.data).forEach(function (k) { if (CartPlus.data[k].name === name) p = CartPlus.data[k]; });
          if (!p) return;
          var t = attr(p, C.attributes.treeType).toLowerCase(), one = t === String(C.attributes.oneOfAKind || 'One of a kind').toLowerCase();
          if (!t) return;
          var age = attr(p, C.attributes.age); if (age && !/^approx/i.test(age)) age = 'approx. ' + age.replace(/years?/i, 'yrs');
          var meta = [attr(p, C.attributes.where), age, attr(p, C.attributes.height).replace(/\s*incl\.?\s*pot/i, '')].filter(Boolean).join(' · ') + (one ? ' · this exact tree' : ' · picked for you by hand');
          a.insertAdjacentElement('afterend', el('<span class="mb mb-dyn mb-cmeta">' + esc(meta.replace(/^ · /, '')) + '</span>'));
          a.insertAdjacentElement('afterend', el('<span class="mb mb-dyn mb-cbadge' + (one ? ' is-one' : '') + '">' + tlabel(one) + '</span>'));
        });
        var tHost = $('.ec-cart__body-inner') || side;
        if (tHost && !$('.mb-carttrust', tHost)) {
          var seal = C.footer && C.footer.logo ? C.footer.logo.replace(/[^/]+$/, 'seal-red.png') : '';
          var ck = '<path d="M20 6L9 17l-5-5"/>';
          tHost.appendChild(el('<div class="mb mb-dyn mb-carttrust"><ul>' +
            '<li>' + (seal ? '<img src="' + esc(seal) + '" alt="" width="24" height="24">' : ico(ck, 18)) + 'Inspected and packed by hand before dispatch</li>' +
            '<li>' + ico(I.leaf, 18) + 'Care for life from our bonsai keepers</li>' +
            '<li>' + ico('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', 18) + 'Secure checkout</li></ul></div>'));
        }
        /* „Live trees leave us…“ – kairėje po prekėmis, kaip drobėje */
        var prods = $('.ec-cart__sidebar .ec-cart__products');
        if (prods && H.classList.contains('mb-p-cart') && !$('.mb-cartnote')) prods.parentNode.insertBefore(el('<p class="mb mb-dyn mb-cartnote">' + ico(I.van, 20) + '<span>Live trees leave us ' + dispatchDaysText() + ', so they never wait in a depot over the weekend.</span></p>'), prods.nextSibling);
      } finally {
        var root = $('.ec-cart') || $('.ecwid-productBrowser');
        if (CartPlus.obs && root) CartPlus.obs.observe(root, { childList: true, subtree: true });
      }
    }
  };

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
  function finderParams(ans) {
    var F = C.finder, parts = [F.where[ans.where], F.time[ans.time], F.who[ans.who || 'me']].filter(Boolean);
    var params = mergeParams(parts.map(function (x) { return x.params; }));
    params.inventory = 'instock';
    if (CID.bonsaiTrees) { params.categories = String(CID.bonsaiTrees); params.includeProductsFromSubcategories = 'true'; }
    return { params: params, parts: parts };
  }
  function runFinder(ans) {
    var r = finderParams(ans);
    ssSet('mb_finder', { ts: Date.now(), ans: ans, labels: r.parts.map(function (x) { return x.label; }), note: r.parts.map(function (x) { return x.note; }).filter(Boolean).join(' ') });
    openSearch(r.params);
  }
  function finderInit() {
    $$('form[data-mb-finder]').forEach(function (f) {
      if (f.__mb) return; f.__mb = 1;
      var box = f.closest('.mb-finder') || f, qs = $$('.mb-finder__q', f), sub = $('button[type=submit]', f);
      if (qs.length > 1 && sub) {
        var cur = 0, next = el('<button type="button" class="mb-btn mb-btn--gold mb-finder__next">Next question</button>');
        f.insertBefore(next, sub); box.classList.add('mb-finder--steps');
        var show = function () { qs.forEach(function (q, i) { q.classList.toggle('is-cur', i === cur); }); box.classList.toggle('is-last', cur === qs.length - 1); };
        next.addEventListener('click', function () {
          var q = qs[cur], err = $('.mb-finder__err', f);
          if ($('input[required]', q) && !$('input:checked', q)) { if (err) err.textContent = cur === 0 ? 'Choose where your tree will live.' : 'Choose how much time you can give it.'; return; }
          if (err) err.textContent = ''; cur = Math.min(cur + 1, qs.length - 1); show();
        });
        show();
      }
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var F = C.finder, w = (f.querySelector('[name=where]:checked') || {}).value, t = (f.querySelector('[name=time]:checked') || {}).value, who = (f.querySelector('[name=who]:checked') || {}).value || 'me';
        var err = f.querySelector('.mb-finder__err');
        if (!w || !t) { if (err) err.textContent = !w ? 'Choose where your tree will live.' : 'Choose how much time you can give it.'; return; }
        window.dataLayer = window.dataLayer || []; window.dataLayer.push({ event: 'mb_tree_finder', mb_where: w, mb_time: t, mb_who: who });
        runFinder({ where: w, time: t, who: who });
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
    $$('.mb-hub [data-group]', root).forEach(function (c) { c.hidden = f !== 'all' && (' ' + c.getAttribute('data-group') + ' ').indexOf(' ' + f + ' ') < 0; });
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
    H.classList.toggle('mb-cat-treecat', treeCat); H.classList.toggle('mb-cat-species', !!sp);
    /* rūšies puslapis (drobė „SpeciesPage“): viršuje lotyniškas pavadinimas, dešinėje – sekimo kortelė su Omnisend forma */
    var ttl = $('.ec-store__category-page .ec-page-title');
    if (ttl) { if (sp) ttl.setAttribute('data-mb-eyebrow', [sp.latin, sp.where === 'both' ? 'indoor or outdoor' : sp.where].filter(Boolean).join(' · ')); else ttl.removeAttribute('data-mb-eyebrow'); }
    if (sp && CC.followOnSpecies && M.follow && grid && !$('.mb-follow--hero')) {
      var card = followCta(sp, 'mb-follow--hero mb-dyn'); var dsc0 = first(C.selectors.categoryDescription);
      if (dsc0 && dsc0.parentNode) dsc0.parentNode.insertBefore(card, dsc0.nextSibling); else grid.parentNode.insertBefore(card, grid);
      FollowHero.place();
    }
    setTimeout(spWaitEnd, sp ? 60 : 0);
    /* drobė: po rūšies aprašu – nuoroda į tos rūšies priežiūros gidą (jei toks gidas yra config.guides) */
    if (sp && sp.category && (C.guides || {})[sp.category + '-care'] && !$('.mb-careln')) {
      var dsc1 = first(C.selectors.categoryDescription);
      var cl = el('<a class="mb mb-dyn mb-careln" href="/products/' + esc(sp.category) + '-care">' + esc(sp.name) + ' care guide</a>');
      if (dsc1 && dsc1.parentNode) dsc1.parentNode.insertBefore(cl, dsc1.nextSibling);
    }
    /* kategorijos su subkategorijomis (dovanos, vazonai ir įrankiai): plytelės → mygtukai po aprašu, kaip „By species“ */
    var subs = first(C.selectors.subcategories);
    if (!(cid === Number(CID.bonsaiTrees)) && subs && !$('.mb-subpills')) {
      var tiles = $$('a', subs).map(function (a) { var t = (a.textContent || '').replace(/\s+/g, ' ').trim(); return t ? [t, a.getAttribute('href')] : null; }).filter(Boolean);
      var seen = {}; tiles = tiles.filter(function (x) { if (seen[x[1]]) return false; seen[x[1]] = 1; return true; });
      if (tiles.length) {
        var sp2 = el('<nav class="mb mb-dyn mb-catpills mb-subpills" aria-label="Browse by type"><span class="mb-catpills__label">Browse</span>' + tiles.map(function (x) { return '<a class="mb-pill" href="' + esc(x[1]) + '">' + esc(x[0]) + '</a>'; }).join('') + '</nav>');
        var dsc2 = first(C.selectors.categoryDescription);
        if (dsc2 && dsc2.parentNode) dsc2.parentNode.insertBefore(sp2, dsc2.nextSibling); else subs.parentNode.insertBefore(sp2, subs);
        H.classList.add('mb-hide-subcats');
      }
    }
    if (treeCat && !sp && grid && M.finder !== false && CC.finderBanner !== false) {
      var fb = el('<div class="mb mb-dyn mb-findband"><div><strong>Still not sure which one?</strong><span>Three quick questions and we will narrow it down for you.</span></div><a class="mb-btn mb-btn--gold" href="' + esc(C.urls.finder) + '">Find my tree</a></div>');
      grid.parentNode.insertBefore(fb, grid.nextSibling);
      var cd = $('.mb-catdesc'); if (cd && cd.previousSibling !== fb) fb.parentNode.insertBefore(fb, cd);
    }
  }

  /* sekimo kortelė rūšies puslapyje: kompiuteryje – dešinėje, šalia pavadinimo (drobė), telefone – po aprašu */
  var FollowHero = {
    place: function () {
      var card = $('.mb-follow--hero'); if (!card) return;
      var ttl = $('.ec-store__category-page .ec-page-title'); if (!ttl || !isDesktop()) { card.style.marginTop = ''; return; }
      var crumbs = $('.ec-breadcrumbs, .breadcrumbs', ttl), top = (crumbs ? crumbs.getBoundingClientRect().bottom + 16 : ttl.getBoundingClientRect().top);
      card.style.marginTop = '0px';
      var mt = Math.round(top - card.getBoundingClientRect().top);
      if (mt < 0) card.style.marginTop = mt + 'px';
    }
  };
  addEventListener('resize', debounce(function () { safe('followHero', FollowHero.place)(); }, 150));

  /* ================= 12b. Product cards in category and search grids (canvas: badge, meta line, button) ================= */
  var Grid = {
    obs: null, busy: false,
    watch: function () {
      Grid.run();
      if (Grid.obs) return;
      var root = $('.ec-store') || D.body;
      Grid.obs = new MutationObserver(debounce(function () { if (/mb-p-(category|search|product|cart)/.test(H.className)) Grid.run(); }, 200));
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
        H.classList.add('mb-gready');
      }).catch(function (e) { H.classList.add('mb-gready'); cards.forEach(function (c) { c.removeAttribute('data-mb'); }); log('grid', e); });
    },
    card: function (c, p) {
      if (hasCat(p, CID.careGuides)) return;
      var type = attr(p, C.attributes.treeType).toLowerCase(), one = type === String(C.attributes.oneOfAKind || 'One of a kind').toLowerCase();
      var sold = !inStock(p), simple = !(p.options && p.options.length) && !one;
      c.classList.add('mb-card');
      var img = $('.grid-product__image', c);
      if (img && type && !$('.mb-gbadge', img)) img.appendChild(el('<span class="mb-gbadge' + (one ? ' is-one' : '') + '">' + tlabel(one) + '</span>'));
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
  /* ================= 13b. Paskyra: mėgstami ir prisijungusio pirkėjo puslapiai (1.0.15) ================= */
  var Acc = {
    txt: function (root, map) {
      if (!root) return;
      var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
      while ((n = w.nextNode())) { var t = n.nodeValue.trim(), to = map[t]; if (to && t !== to) n.nodeValue = n.nodeValue.replace(t, to); }
    },
    ensure: function () {
      var st = $('.ec-store'); if (!st) return;
      if (st.classList.contains('ec-store__favorites-page')) Acc.fav(st);
      var acc = st.classList.contains('ec-store__account-page'), anon = acc && !!$('.ec-cart--anonymous', st);
      var signedIn = acc && !anon && !!$('.ec-cart', st);
      var si = acc && anon && !!$('.ec-signin-form', st) && !H.classList.contains('mb-signin-on');
      if (H.classList.contains('mb-acc-in') !== signedIn) H.classList.toggle('mb-acc-in', signedIn);
      if (H.classList.contains('mb-acc-si') !== si) H.classList.toggle('mb-acc-si', si);
      if (signedIn) Acc.orders(st);
      if (signedIn) Acc.txt(st, { 'Account': 'My account', 'Sign Out': 'Sign out', 'Favorites': 'Favourites', 'Have questions? Contact us': 'Questions about an order?', 'You haven\u2019t favorited anything yet': 'No favourites yet.' });
      if (si) Acc.txt($('.ec-signin-form', st), { 'Join us or sign in': 'Sign in to your account', 'Enter code from email': 'Check your email', 'Submit Code': 'Sign in', 'Continue': 'Send me a code' });
    },
    /* Užsakymų kortelės kaip drobėje: nuotraukos | Order #, būsena, data · suma, prekės | Buy again, Order details */
    FUL: /awaiting-processing|processing|shipped|delivered|will-not-deliver|returned|ready-for-pickup|out-for-delivery/,
    orders: function (st) {
      $$('.ec-cart-order', st).forEach(function (o) {
        var num = (($('.ec-confirmation__number', o) || {}).textContent || '').trim(), date = (($('.ec-confirmation__date', o) || {}).textContent || '').trim().replace(/\s+\d{1,2}:\d{2}.*$/, '');
        var tot = (($('.ec-confirmation__title > .ec-confirmation__float', o) || {}).textContent || '').trim();
        var sts = $$('.ec-confirmation__status', o), st1 = sts.filter(function (e) { return Acc.FUL.test(e.className); })[0] || sts[0];
        var stTxt = st1 ? st1.textContent.trim() : '', stCls = st1 && /shipped|delivered|out-for-delivery|ready-for-pickup/.test(st1.className) ? ' is-ok' : '';
        var items = $$('.ec-cart-item:not(.ec-cart-item--summary)', o).map(function (it) {
          var pi = $('.ec-cart-item__picture-inner', it), bg = pi ? getComputedStyle(pi).backgroundImage : '';
          return { img: (bg.match(/url\("?([^")]+)"?\)/) || [])[1] || '', name: (($('.ec-cart-item__title', it) || {}).textContent || '').trim() };
        });
        var names = items.map(function (i) { return shortName(i.name); }).filter(Boolean).join(', ');
        var open = o.classList.contains('mb-ord-open');
        var html = '<div class="mb-ord__thumbs">' + items.slice(0, 3).map(function (i) { return '<span>' + (i.img ? '<img src="' + esc(i.img) + '" alt="" width="60" height="60">' : '') + '</span>'; }).join('') + '</div>' +
          '<div class="mb-ord__info"><div class="mb-ord__top"><span class="mb-ord__no">' + esc(num) + '</span>' + (stTxt ? '<span class="mb-ord__st' + stCls + '">' + esc(stTxt) + '</span>' : '') + '</div>' +
          '<span class="mb-ord__meta">' + esc([date, tot].filter(Boolean).join(' · ')) + '</span>' + (names ? '<span class="mb-ord__names">' + esc(names) + '</span>' : '') + '</div>' +
          '<div class="mb-ord__btns"><button type="button" class="mb-btn" data-mb-ord="again">Buy again</button><button type="button" class="mb-btn mb-btn--line" data-mb-ord="details" aria-expanded="' + open + '">' + (open ? 'Hide details' : 'Order details') + '</button></div>';
        var card = $('.mb-ord', o);
        if (!card) {
          card = el('<div class="mb mb-ord"></div>'); o.insertBefore(card, o.firstChild);
          card.addEventListener('click', function (e) {
            var b = e.target.closest('[data-mb-ord]'); if (!b) return;
            if (b.getAttribute('data-mb-ord') === 'again') { var a = $('.ec-confirmation__actions .form-control--button button', o) || $('.ec-confirmation__footer .form-control--button button', o); if (a) a.click(); return; }
            var willOpen = !o.classList.contains('mb-ord-open'); o.classList.toggle('mb-ord-open', willOpen);
            if (willOpen && !$('.ec-cart-summary', o)) { var v = $('.ec-cart-item-sum--cta a, .ec-cart-item-sum--cta .form-control__select-text', o); if (v) v.click(); }
            Acc.orders(st);
          });
        }
        setHTML(card, html);
      });
    },
    fav: function (st) {
      Acc.txt($('.ec-page-title', st), { 'My Favorites': 'Favourites', 'Favorites': 'Favourites', 'Store': 'My account' });
      var crumbs = $$('.ec-breadcrumbs a', st); if (crumbs[1] && crumbs[1].getAttribute('href') !== '/products/account') crumbs[1].setAttribute('href', '/products/account');
      var h1 = $('.ec-page-title .page-title__name', st);
      if (h1 && !$('.mb-favico', h1)) h1.insertBefore(el('<span class="mb mb-favico" aria-hidden="true">' + ico('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>', 26) + '</span>'), h1.firstChild);
      var empty = st.classList.contains('ec-store__favorites-page--empty'), box = $('.mb-favempty', st);
      if (empty && !box) { var body = $('.ec-page-body', st); if (body) body.parentNode.insertBefore(el('<div class="mb mb-favempty"><p class="mb-favempty__t">No favourites yet.</p><p>Trees you save will wait for you here, so you can come back to them any time.</p><a class="mb-btn" href="' + esc(C.urls.bonsaiTrees || '/products/bonsai-trees') + '">Browse bonsai trees</a></div>'), body.nextSibling); }
      else if (!empty && box) box.remove();
    }
  };
  function accountPage() { Acc.ensure(); }


  /* ================= 14. Ecommerce dataLayer (GA4 schema: view_item, add_to_cart, remove_from_cart, view_cart, begin_checkout, purchase) ================= */
  var Track = {
    cart: null,
    cfg: function () { return C.tracking || {}; },
    cur: function () { return Track.cfg().currency || 'GBP'; },
    push: function (event, ecommerce, extra) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ ecommerce: null });
      var o = { event: event, ecommerce: ecommerce };
      if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
      window.dataLayer.push(o);
      log('dataLayer', event, o);
    },
    /* Prekė pagal patvirtintą struktūrą: item_name, item_id, price, currency, item_category, quantity */
    item: function (prod, qty) {
      var cat = (prod.categoryIds || []).map(function (i) { return CATNAME[i]; }).filter(Boolean)[0];
      var it = {
        item_name: prod.name || '',
        item_id: String(Track.cfg().itemId === 'sku' && prod.sku ? prod.sku : prod.id),
        price: Math.round((Number(prod.price) || 0) * 100) / 100,
        currency: Track.cur()
      };
      if (cat) it.item_category = cat;
      /* 1.0.29: SKU = Merchant Center prekės ID (Google Ads krepšelio duomenims ir dinaminiam remarketingui per GTM) */
      if (prod.sku) it.item_sku = String(prod.sku);
      it.quantity = qty || 1;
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
      if (/\/checkout\//.test(location.pathname)) return; // checkout: Ecwid empties the cart after the order – not a removal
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
          var sig = lines.map(function (x) { return Track.key(x.line) + 'x' + x.qty; }).sort().join('|');
          var key = 'mb_bc_' + (cart.cartId || cart.id || 'x') + '_' + sig.length + '_' + sig.replace(/[^a-z0-9]/gi, '').slice(-40);
          if (ssGet(key, false)) return;
          ssSet(key, true);
        }
        Track.lines(lines).then(function (items) {
          var ec = { currency: Track.cur(), value: Track.total(items) };
          if (event === 'begin_checkout' && cart.couponName) ec.coupon = cart.couponName;
          ec.items = items;
          Track.push(event, ec);
        });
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
      try {
        var keep = { orderNumber: order.orderNumber || order.vendorNumber, vendorNumber: order.vendorNumber, total: order.total, subtotal: order.subtotal, tax: order.tax, shipping: order.shipping, shippingMethod: order.shippingMethod, couponName: order.couponName, couponDiscount: order.couponDiscount, discount: order.discount, paymentMethod: order.paymentMethod, customer: order.customer, email: order.email, billingPerson: order.billingPerson, shippingPerson: order.shippingPerson,
          items: (order.items || []).map(function (l) { var p = l.product || {}; return { quantity: l.quantity, options: l.options, product: { id: p.id, name: p.name, price: p.price, sku: p.sku, mediaItem: p.mediaItem ? { image160pxUrl: p.mediaItem.image160pxUrl, image400pxUrl: p.mediaItem.image400pxUrl } : null, imageUrl: p.imageUrl } }; }) };
        ssSet('mb_order_last', keep);
        Object.keys(sessionStorage).forEach(function (k) { if (/^mb_bc_/.test(k)) sessionStorage.removeItem(k); });
      } catch (e) {}
      var done = lsGet('mb_tx_v1', []);
      if (tx && done.indexOf(tx) > -1) return;
      if (tx) { done.push(tx); lsSet('mb_tx_v1', done.slice(-30)); }
      var lines = (order.items || []).map(function (l) { return { line: l, qty: l.quantity || 1 }; });
      Track.lines(lines).then(function (items) {
        var r2 = function (n) { return Math.round((Number(n) || 0) * 100) / 100; };
        /* value = visa suma su PVM ir pristatymu, po nuolaidos; coupon – tik jei buvo kodas */
        var ec = { transaction_id: tx, value: r2(order.total != null ? order.total : Track.total(items)), tax: r2(order.tax), shipping: r2(order.shipping), currency: Track.cur() };
        if (order.couponName) ec.coupon = order.couponName;
        ec.items = items;
        var extra = {};
        if (Track.cfg().userData) {
          var bp = order.billingPerson || order.shippingPerson || {}, nm = String(bp.name || '').trim().split(/\s+/);
          var clean = function (o) { Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k] === 'object') { clean(o[k]); if (!Object.keys(o[k]).length) delete o[k]; } else if (!o[k]) delete o[k]; }); return o; };
          var ud = clean({
            email: String((order.customer && order.customer.email) || order.email || '').trim().toLowerCase(),
            phone_number: String(bp.phone || '').replace(/[^\d+]/g, ''),
            address: { first_name: nm[0] || '', last_name: nm.slice(1).join(' '), street: bp.street || '', city: bp.city || '', postal_code: bp.postalCode || '', country: bp.countryCode || '' }
          });
          if (Object.keys(ud).length) extra.user_data = ud;
        }
        Track.push('purchase', ec, extra);
      });
    },
    /* add_shipping_info (kai pasirinktas pristatymas) ir add_payment_info (paspaudus „Place order“) */
    stepEvent: function (event, extraKey, extraVal) {
      if (!(window.Ecwid && Ecwid.Cart && Ecwid.Cart.get)) return;
      Ecwid.Cart.get(function (cart) {
        var lines = ((cart && cart.items) || []).map(function (l) { return { line: l, qty: l.quantity || 1 }; }); if (!lines.length) return;
        var sig = 'mb_' + event + '_' + (cart.cartId || cart.id || 'x') + '_' + (extraVal || '');
        if (ssGet(sig, false)) return; ssSet(sig, true);
        Track.lines(lines).then(function (items) {
          var ec = { currency: Track.cur(), value: Track.total(items) };
          if (extraVal) ec[extraKey] = extraVal;
          ec.items = items;
          Track.push(event, ec);
        });
      });
    },
    shipName: function () { var t = $('.ec-cart-step--delivery.ec-cart-step--done .ec-cart-step__text'); return t ? t.textContent.trim().replace(/,\s*[£$€][\d.,]+$|,\s*Free$/i, '') : ''; },
    payName: function () { var r = $('.ec-cart-step--payment .ec-radiogroup__item--checked .ec-radiogroup__title'); return r ? r.textContent.trim() : ''; },
    page: function (page) {
      var t = page && page.type;
      if (t === 'PRODUCT') Track.viewItem(page);
      else if (t === 'CART') Track.cartEvent('view_cart', false);
      else if (/^CHECKOUT_(ADDRESS|ADDRESS_BOOK|DELIVERY|PAYMENT_DETAILS)$/.test(t || '')) Track.cartEvent('begin_checkout', true);
      if (t === 'CHECKOUT_PAYMENT_DETAILS') setTimeout(function () { var n = Track.shipName(); if (n) Track.stepEvent('add_shipping_info', 'shipping_tier', n); }, 600);
    },
    init: function () {
      onEcwid(function () {
        try { Ecwid.Cart.get(function (cart) { if (!Track.cart) Track.cart = Track.snap(cart); }); } catch (e) {}
        if (Ecwid.OnCartChanged) Ecwid.OnCartChanged.add(safe('cart', Track.onCart));
        if (Ecwid.OnCartChanged) Ecwid.OnCartChanged.add(safe('cartPlus', function () { if (H.classList.contains('mb-p-cart')) CartPlus.load(); if (/\/products\/(cart|checkout)/.test(location.pathname)) Co.calc(function () { Co.ensure(); }); }));
        if (Ecwid.OnOrderPlaced) Ecwid.OnOrderPlaced.add(safe('order', Track.onOrder));
      });
    }
  };

  /* ================= 1.0.30: aiškūs krepšelio / checkout puslapių pavadinimai =================
     Ecwid čia rašo „<pradinio puslapio pavadinimas>: Checkout / Shipping & Delivery / …“, todėl GA4 page_title
     priklausydavo nuo to, kur žmogus įėjo. Pavadinimą pakeičiam tą pačią akimirką, kai jį nustato Ecwid
     (prieš GA4 / Meta page_view). Pirma pagal adresą, jei adresas nežinomas – pagal Ecwid priesagą. */
  var CO_P = { 'cart': 'Your basket', 'checkout/address': 'Checkout – Delivery address', 'checkout/address-book': 'Checkout – Delivery address',
    'checkout/delivery': 'Checkout – Delivery method', 'checkout/payment': 'Checkout – Payment', 'checkout/order-confirmation': 'Order confirmed' };
  var CO_S = [[/:\s*Checkout$/i, 'Your basket'], [/:\s*Shipping (&|and) Delivery$/i, 'Checkout – Delivery address'],
    [/:\s*Shipping method$/i, 'Checkout – Delivery method'], [/:\s*Payment information$/i, 'Checkout – Payment']];
  var Titles = {
    desc: null,
    byPath: function () {
      var m = /^\/products\/(cart|checkout\/[a-z-]+)\/?$/.exec(location.pathname);
      return m && CO_P[m[1]] ? CO_P[m[1]] + ' | MyBonsai' : null;
    },
    fix: function (v) {
      v = String(v == null ? '' : v);
      /* 1.0.31: pirma adresas – patvirtinimo puslapyje Ecwid rašo pavadinimą be priesagos */
      var p = Titles.byPath(); if (p) return p;
      if (/ \| MyBonsai$/.test(v) && !/:\s*[^|:]+$/.test(v)) return v;
      for (var i = 0; i < CO_S.length; i++) if (CO_S[i][0].test(v)) return CO_S[i][1] + ' | MyBonsai';
      return v;
    },
    raw: function () { return Titles.desc.get.call(D); },
    put: function (v) { Titles.desc.set.call(D, v); },
    start: function () {
      var d = Object.getOwnPropertyDescriptor(Document.prototype, 'title');
      if (!d || !d.get || !d.set) return;
      Titles.desc = d;
      try {
        Object.defineProperty(D, 'title', { configurable: true, get: function () { return Titles.raw(); }, set: function (v) { Titles.put(Titles.fix(v)); } });
      } catch (e) { return; }
      var te = D.querySelector('title');
      if (te && window.MutationObserver) new MutationObserver(function () { var c = Titles.raw(), f = Titles.fix(c); if (f !== c) Titles.put(f); }).observe(te, { childList: true, characterData: true, subtree: true });
      Titles.page();
    },
    page: function () { if (!Titles.desc) return; var c = Titles.raw(), f = Titles.fix(c); if (f !== c) Titles.put(f); }
  };

  /* ================= Tally forma (Report a problem) ================= */
  function tallyEmbed() {
    var box = document.querySelector('.mb-tally[data-form]'); if (!box || box.__mb) return;
    var id = C.forms && C.forms[box.getAttribute('data-form')]; if (!id) return; box.__mb = 1;
    box.innerHTML = '<iframe data-tally-src="https://tally.so/embed/' + encodeURIComponent(id) + '?alignLeft=1&hideTitle=1&transparentBackground=1&dynamicHeight=1" loading="lazy" width="100%" height="620" frameborder="0" marginheight="0" marginwidth="0" title="Report a problem with your order" style="display:block;border:0;width:100%"></iframe>';
    var go = function () { if (window.Tally && Tally.loadEmbeds) Tally.loadEmbeds(); else $$('iframe[data-tally-src]', box).forEach(function (f) { f.src = f.getAttribute('data-tally-src'); }); };
    if (window.Tally) go(); else { var sc = D.createElement('script'); sc.src = 'https://tally.so/widgets/embed.js'; sc.async = true; sc.onload = go; sc.onerror = go; D.body.appendChild(sc); }
  }

  /* ================= Contact form (Ecwid sekcija) kaip drobėje ================= */
  function contactForm() {
    var f = document.querySelector('.section__contact-us form'); if (!f) return;
    var set = function (sel, label, ph) {
      var inp = f.querySelector(sel); if (!inp) return; var box = inp.parentNode; var l = box && box.querySelector('label');
      if (l && label && l.textContent !== label) l.textContent = label; if (ph != null && inp.getAttribute('placeholder') !== ph) inp.setAttribute('placeholder', ph);
    };
    set('input[id$="-name"]', 'Name', '');
    set('input[type="email"]', 'Email', 'you@example.co.uk');
    set('textarea', 'Message', 'Tell us about your tree, or add your order number…');
    var b = f.querySelector('.section__button span'); if (b && b.textContent !== 'Send message') b.textContent = 'Send message';
    var last = f.lastElementChild, note = last && last.querySelector('p');
    if (note && !note.querySelector('[data-mb]')) note.innerHTML = '<span data-mb>We use your details only to reply. </span><a href="/products/pages/privacy-policy">Privacy policy</a>';
  }

  /* ================= teisiniai puslapiai: antraštės kaip drobėje ================= */
  var LEGAL_T = { 'terms': 'Terms & conditions', 'returns': 'Returns & refunds', 'privacy-policy': 'Privacy policy', 'privacy': 'Privacy policy',
    'shipping-payment': 'Delivery', 'shipping': 'Delivery', 'about': 'Company information', 'legal-info': 'Company information', 'company-info': 'Company information' };
  function legalTitle(n) {
    var pg = document.querySelector('.ec-store__legal-page'); if (!pg) { if ((n || 0) < 12) setTimeout(function () { legalTitle((n || 0) + 1); }, 250); return; }
    var m = /ec-store__legal-page--([a-z-]+)/.exec(pg.className) || /\/pages\/([a-z-]+)/.exec(location.pathname);
    var t = m && LEGAL_T[m[1]]; if (!t) return;
    var h = pg.querySelector('.page-title__name'); if (h && h.textContent !== t) h.textContent = t;
    var bc = pg.querySelectorAll('.ec-breadcrumbs a, .ec-breadcrumbs span:not([aria-hidden]), .ec-breadcrumbs .breadcrumbs__link'); var last = bc[bc.length - 1];
    if (last && !last.children.length && /terms|privacy|return|shipping|about|policy|condition|legal/i.test(last.textContent) && last.textContent.trim() !== t) last.textContent = t;
    if (document.title.indexOf(t) !== 0) document.title = t + ' | MyBonsai';
    var ds = LEGAL_D[m[1]]; if (ds) {
      var md = D.querySelector('meta[name="description"]'); if (!md) { md = D.createElement('meta'); md.name = 'description'; D.head.appendChild(md); }
      md.setAttribute('content', ds);
      var og = D.querySelector('meta[property="og:description"]'); if (og) og.setAttribute('content', ds);
    }
  }
  /* 1.0.27: Google aprašymai teisiniams puslapiams (Ecwid jiems neturi SEO laukų) */
  var LEGAL_D = {
    'terms': 'The terms of sale for MyBonsai (mybonsai.co.uk): ordering, prices, payment, delivery, cancellations and returns for bonsai trees, pots and tools.',
    'returns': 'Returns and refunds at MyBonsai: return your order within 30 days of delivery and we pay for the return. How to send it back and when you are refunded.',
    'privacy-policy': 'How MyBonsai collects, uses and protects your personal data when you shop, sign up for emails or contact us, and the rights you have under UK GDPR.',
    'shipping-payment': 'MyBonsai delivery and payment: free UK delivery over £50, Royal Mail Tracked 24, dispatch Monday to Thursday, mainland Great Britain only.',
    'about': 'Company information for MyBonsai: mybonsai.co.uk is a trading name of My Bonsai Ltd, registered in England & Wales, with contact details.'
  };
  LEGAL_D.privacy = LEGAL_D['privacy-policy']; LEGAL_D.shipping = LEGAL_D['shipping-payment'];
  LEGAL_D['legal-info'] = LEGAL_D['company-info'] = LEGAL_D.about;

  /* ================= 1.0.11: kreiptis į drobę – straipsniai, teisiniai, prisijungimas, krepšelio langas ================= */
  function pbWrap() { return $('.ins-tile--product-browser .ins-tile__wrap'); }
  function slugNow() { return location.pathname.replace(/\/$/, '').split('/').pop(); }
  var artList = null;
  function guideList() {
    if (artList) return artList;
    artList = catsReady.then(function () {
      if (!CID.careGuides) return [];
      return api('products', { category: CID.careGuides, limit: 100, responseFields: 'items(id,name,url,thumbnailUrl,hdThumbnailUrl,imageUrl)' }).then(function (d) { return (d && d.items) || []; });
    }).catch(function () { artList = null; return []; });
    return artList;
  }
  var Art = {
    ensure: function () {
      if (!H.classList.contains('mb-article') || !M.articleLayout) return;
      var w = pbWrap(); if (!w) return;
      if ($('.mb-gp', w)) { H.classList.add('mb-gp-on'); return; }
      var src = $('.mb-guide'); if (!src) return;
      var G = (C.guides || {})[slugNow()] || ['Care guide', 4, []];
      var q = function (s) { return src.querySelector(s); };
      var title = (first(C.selectors.productTitle) || {}).textContent || D.title.split(' – ')[0];
      var og = $('meta[property="og:image"]'), gimg = $('.details-gallery__picture');
      var img = (gimg && (gimg.currentSrc || gimg.src)) || (og && og.content) || '';
      var meta = q('.mb-guide-meta'), lead = q('.mb-guide-lead'), shortB = q('.mb-guide-short'), toc = q('.mb-guide-toc');
      var shop = q('.mb-guide-shop'), rel = q('.mb-guide-related');
      /* turinys: viskas po TOC, be shop/related; DUK – po h2#common-questions */
      var body = D.createElement('div'); body.className = 'mb-gp__body';
      var faq = null, inFaq = false;
      [].slice.call(src.children).forEach(function (n) {
        if (n === meta || n === lead || n === shortB || n === toc || n === shop || n === rel) return;
        if (n.tagName === 'P' && /^Read more:/.test((n.textContent || '').trim())) n.classList.add('mb-gp__readmore');
        if (n.tagName === 'H2' && /common-questions|^faq/i.test(n.id || '')) { inFaq = true; faq = el('<section class="mb-gp__faq"><h2 id="' + esc(n.id) + '">' + esc(n.textContent) + '</h2></section>'); return; }
        if (inFaq) {
          if (n.tagName === 'H3') { var d = el('<details><summary>' + esc(n.textContent) + '</summary><div class="mb-gp__ans"></div></details>'); faq.appendChild(d); return; }
          var last = faq.lastElementChild; if (last && last.tagName === 'DETAILS') { $('.mb-gp__ans', last).appendChild(n.cloneNode(true)); return; }
        }
        body.appendChild(n.cloneNode(true));
      });
      $$('[style]', body).forEach(function (x) { if (!x.closest('.mb-guide-tip')) x.removeAttribute('style'); });
      $$('.mb-guide-tip, .mb-guide-tip [style]', body).forEach(function (x) { x.removeAttribute('style'); });
      var bullets = shortB ? $$('li', shortB).map(function (li) { return '<li>' + esc(li.textContent) + '</li>'; }).join('') : '';
      var tocLinks = toc ? $$('a', toc).map(function (a) { return '<li><a href="' + esc(a.getAttribute('href')) + '">' + esc(a.textContent) + '</a></li>'; }).join('') : '';
      var seal = (C.assets && C.assets.seal) || '';
      var art = el('<article class="mb mb-gp" aria-labelledby="mb-gp-h">' +
        '<nav class="mb-gp__crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><a href="' + esc(C.urls.careGuides || '/products/care-guides') + '">Care guides</a><span aria-hidden="true">/</span><span aria-current="page">' + esc(G[0]) + '</span></nav>' +
        '<header class="mb-gp__head"><span class="mb-gp__eyebrow">' + esc(G[0]) + '</span><h1 id="mb-gp-h">' + esc(title.trim()) + '</h1>' +
        (lead ? '<p class="mb-gp__lead">' + esc(lead.textContent) + '</p>' : '') +
        '<p class="mb-gp__by"><img src="' + esc(seal) + '" alt="" width="20" height="20">' + esc((meta && meta.textContent) || 'By the MyBonsai bonsai keepers').replace(/ · /g, '<span aria-hidden="true">·</span>') + '</p></header>' +
        (img ? '<figure class="mb-gp__hero"><img src="' + esc(img) + '" alt="' + esc(title.trim()) + '" width="1280" height="557"></figure>' : '') +
        '<div class="mb-gp__grid"><div class="mb-gp__main">' +
        (bullets ? '<div class="mb-gp__short"><p class="mb-gp__label"><img src="' + esc(seal) + '" alt="" width="18" height="18">In short</p><ul>' + bullets + '</ul></div>' : '') +
        '</div><aside class="mb-gp__side">' +
        (tocLinks ? '<nav class="mb-gp__toc" aria-label="In this guide"><p class="mb-gp__label">In this guide</p><ol>' + tocLinks + '</ol></nav>' : '') +
        '<div class="mb-gp__shop" hidden><p class="mb-gp__label mb-gp__label--gold">For this guide</p><div class="mb-gp__prods"></div></div>' +
        '<div class="mb-gp__stuck"><h2>Stuck with your tree?</h2><p>Send a photo to a bonsai keeper. ' + esc(C.contact.replyShort || 'We reply 7 days a week.') + '</p><a href="' + esc(C.urls.contact || '/contact') + '">Ask a bonsai keeper →</a></div>' +
        '</aside></div></article>');
      var main = $('.mb-gp__main', art); main.appendChild(body); if (faq) main.appendChild(faq);
      $$('a', body).forEach(function (a) { var h = a.getAttribute('href') || ''; if (/^https?:\/\/(www\.)?mybonsai\.co\.uk/i.test(h)) a.setAttribute('href', h.replace(/^https?:\/\/(www\.)?mybonsai\.co\.uk/i, '')); });
      w.insertBefore(art, w.firstChild);
      /* Related care guides */
      var relLinks = rel ? $$('a', rel).map(function (a) { return a.getAttribute('href').replace(/^https?:\/\/[^/]+/, '').split('?')[0].replace(/\/$/, '').split('/').pop(); }) : [];
      if (relLinks.length) {
        var more = el('<section class="mb mb-gp__more" aria-labelledby="mb-gp-rel"><div class="mb-gp__morein"><div class="mb-head"><div><span class="mb-gp__label mb-gp__label--gold">Keep reading</span><h2 class="mb-h2" id="mb-gp-rel">Related care guides</h2></div><a class="mb-head__link" href="' + esc(C.urls.careGuides || '/products/care-guides') + '">All care guides →</a></div><div class="mb-gp__cards"></div></div></section>');
        art.parentNode.insertBefore(more, art.nextSibling);
        guideList().then(function (list) {
          var by = {}; list.forEach(function (p) { by[String(p.url || '').split('?')[0].replace(/\/$/, '').split('/').pop()] = p; });
          $('.mb-gp__cards', more).innerHTML = relLinks.map(function (s) {
            var p = by[s]; if (!p) return ''; var g = (C.guides || {})[s] || ['Care guide', 3];
            return '<a class="mb-gp__card" href="/products/' + esc(s) + '"><span class="mb-gp__cimg"><img src="' + esc(p.hdThumbnailUrl || p.imageUrl || p.thumbnailUrl || '') + '" alt="" loading="lazy" width="411" height="283"></span><span class="mb-gp__cmeta">' + esc(g[0]) + ' · ' + esc(g[1]) + ' min read</span><span class="mb-gp__ctitle">' + esc(p.name) + '</span></a>';
          }).join('');
        });
      }
      /* For this guide */
      if (G[2] && G[2].length) products({ productId: G[2].join(','), limit: 10 }).then(function (d) {
        var box = $('.mb-gp__shop', art); if (!box) return;
        var items = (d.items || []).slice(0, 3); if (!items.length) return;
        $('.mb-gp__prods', box).innerHTML = items.map(function (p) {
          var latin = attr(p, C.attributes.latin || 'Botanical name') || p.subtitle || '';
          return '<a class="mb-gp__prod" href="' + esc(p.url) + '"><img src="' + esc(p.thumbnailUrl || p.imageUrl || '') + '" alt="" width="56" height="56" loading="lazy"><span><b>' + esc(shortName(p.name)) + '</b>' + (latin ? '<i>' + esc(latin) + '</i>' : '') + '<em>' + esc(priceText(p)) + '</em></span></a>';
        }).join('');
        box.hidden = false;
      });
      H.classList.add('mb-gp-on');
      /* TOC aktyvus skyrius */
      var heads = $$('.mb-gp__body h2[id]', art);
      if (heads.length && window.IntersectionObserver) {
        var io = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) { $$('.mb-gp__toc a', art).forEach(function (a) { a.classList.toggle('is-on', a.getAttribute('href') === '#' + e.target.id); }); } }); }, { rootMargin: '0px 0px -70% 0px' });
        heads.forEach(function (h) { io.observe(h); });
      }
    }
  };

  var LEGAL = [['Delivery', '/pages/shipping-payment'], ['Returns & refunds', '/pages/returns'], ['Terms & conditions', '/pages/terms'], ['Privacy policy', '/pages/privacy-policy'], ['Cookie policy', '/cookie-policy'], ['Company information', '/pages/about']];
  function legalOther() {
    var page = $('.ec-store__legal-page') || $('.mb-legalpage'); if (!page || $('.mb-legal__other')) return;
    var here = location.pathname.replace(/\/$/, '');
    var nav = el('<div class="mb mb-legal__other"><p>Other policies</p><nav aria-label="Other policies">' + (C.legalPages || LEGAL).filter(function (l) { return here.slice(-l[1].length) !== l[1]; }).map(function (l) {
      var on = false;
      return '<a href="' + esc((/^\/pages\//.test(l[1]) ? (C.storeBase || '/products') : '') + l[1]) + '"' + (on ? ' aria-current="page"' : '') + '>' + esc(l[0]) + '</a>';
    }).join('') + '</nav></div>');
    var host = $('.ec-store__legal-page .ec-store__content-wrapper') || page;
    host.appendChild(nav);
  }

  var SignIn = {
    done: false,
    ensure: function () {
      if (!M.signinPage || SignIn.done || !H.classList.contains('mb-p-account_root')) return;
      if (!$('.ec-cart--anonymous')) { H.classList.remove('mb-signin-on'); return; }
      var w = pbWrap(); if (!w) return;
      if ($('.mb-signin', w)) { H.classList.add('mb-signin-on'); return; }
            var box = el('<section class="mb mb-signin" aria-labelledby="mb-si-h"><div class="mb-signin__form">' +
        '<span class="mb-signin__eyebrow">My account</span><h1 id="mb-si-h">Sign in to your account</h1>' +
        '<p class="mb-signin__lead">No password to remember. Enter your email and we will send you a one-time code and a sign-in link.</p>' +
        '<form novalidate><label for="mb-si-email">Email address</label><input id="mb-si-email" type="email" autocomplete="email" placeholder="you@example.co.uk" required><button type="submit" class="mb-btn">Send me a code</button></form>' +
        '<div class="mb-signin__notes"><p><b>New here?</b> Your account is created automatically with your first order.</p><p><b>Just want to buy?</b> You can check out as a guest.</p></div></div>' +
        '<div class="mb-signin__art"><img src="' + esc((C.assets && C.assets.signin) || '') + '" alt="" width="800" height="1200" loading="lazy"><ul>' +
        ['Track your orders and deliveries', 'Re-order soil, tools and pots in two clicks', 'Keep your favourite trees in one place', 'Save your delivery addresses'].map(function (t) { return '<li>' + ico('<path d="M5 12.5l4.2 4.2L19 7"/>', 18) + esc(t) + '</li>'; }).join('') +
        '</ul></div></section>');
      $('form', box).addEventListener('submit', function (e) {
        e.preventDefault();
        var v = $('#mb-si-email', box).value.trim();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { $('#mb-si-email', box).focus(); $('#mb-si-email', box).setAttribute('aria-invalid', 'true'); return; }
        SignIn.done = true; H.classList.remove('mb-signin-on'); box.remove();
        var link = $('.ec-cart-step--signin .ec-cart-step__change'); if (link) link.click();
        var n = 0; (function fill() {
          var inp = $('.ec-store input[type=email], .ec-store input[name=email], .ec-cart input[type=email]');
          if (inp) { var set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(inp, v); inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); try { inp.focus(); } catch (x) {} return; }
          if (n++ < 30) setTimeout(fill, 150);
        })();
        /* kai Cloudflare patikra praeina savaime – iškart spaudžiame Ecwid „Continue“, kad kodas išeitų be antro paspaudimo */
        var t0 = Date.now(); (function send() {
          var tok = $('.ec-signin-form input[name=cf-turnstile-response]'), btn = $('.ec-signin-form .ec-cart__checkout button'), em = $('.ec-signin-form input[type=email]');
          if (tok && tok.value && btn && em && em.value === v) { btn.click(); return; }
          if (Date.now() - t0 < 20000) setTimeout(send, 400);
        })();
      });
      w.insertBefore(box, w.firstChild);
      H.classList.add('mb-signin-on');
    }
  };

  /* Kategorija/paieška: „Showing N trees“ + „Show more trees“ (po 12) */
  var GridHead = {
    step: 12,
    ensure: function () {
      if (!M.gridHead || !/mb-p-(category|search)/.test(H.className) || H.classList.contains('mb-artcat')) return;
      var grid = $('.grid__products'); if (!grid) return;
      var cards = $$('.grid-product', grid).filter(function (c) { return !c.classList.contains('mb-artcard'); });
      if (!cards.length) return;
      var fin = H.classList.contains('mb-finder-res');
      var many = fin || H.classList.contains('mb-cat-trees') || H.classList.contains('mb-cat-treecat') ? 'trees' : /gift/.test(location.pathname) ? 'gifts' : H.classList.contains('mb-p-search') ? 'results' : 'products';
      var noun = cards.length === 1 ? many.replace(/s$/, '') : many;
      var head = $('.mb-gridhead');
      if (!head) { head = el('<div class="mb mb-gridhead"><span></span></div>'); var g = grid.closest('.grid') || grid; g.parentNode.insertBefore(head, g); }
      var shown = GridHead.shown || (fin ? 4 : GridHead.step); GridHead.shown = shown;
      cards.forEach(function (c, i) { c.classList.toggle('mb-hidden', i >= shown); });
      var vis = Math.min(shown, cards.length);
      var avail = cards.filter(function (c) { return !$('.mb-gsold', c); }).length;
      var txt = H.classList.contains('mb-cat-species') ? '<b>' + cards.length + '</b> ' + noun + ' · <b>' + avail + '</b> available' :
        vis >= cards.length ? (cards.length === 1 ? '<b>1</b> ' + noun : 'Showing all <b>' + cards.length + '</b> ' + noun) : 'Showing <b>' + vis + '</b> of <b>' + cards.length + '</b> ' + noun;
      if ($('span', head).innerHTML !== txt) $('span', head).innerHTML = txt;
      var more = $('.mb-more');
      if (cards.length > shown) {
        if (!more) { more = el('<div class="mb mb-more"><span></span><button type="button"></button></div>'); more.querySelector('button').addEventListener('click', function () { GridHead.shown += H.classList.contains('mb-finder-res') ? 999 : GridHead.step; GridHead.ensure(); }); }
        /* drobė: „Showing … / Show more“ visada iškart po kortelėmis (prieš „Still not sure“ ir SEO tekstą) */
        if (more.previousElementSibling !== grid || more.parentNode !== grid.parentNode) grid.parentNode.insertBefore(more, grid.nextSibling);
        var mt = 'Showing ' + vis + ' of ' + cards.length + ' ' + many; if ($('span', more).textContent !== mt) $('span', more).textContent = mt;
        var left = cards.length - vis, bt = fin ? 'Show ' + left + ' more ' + (left === 1 ? 'tree' : 'trees') : 'Show more ' + many; if ($('button', more).textContent !== bt) $('button', more).textContent = bt;
        more.classList.toggle('mb-more--fin', fin);
      } else if (more) more.remove();
    },
    reset: function () { GridHead.shown = 0; $$('.mb-gridhead, .mb-more').forEach(function (n) { n.remove(); }); }
  };

  /* Krepšelio langas (drobė „CartDrawer“): atsidaro įdėjus prekę */
  var Drawer = {
    last: null, added: null, img: {},
    init: function () {
      if (!M.cartDrawer || !(window.Ecwid && Ecwid.OnCartChanged)) return;
      Ecwid.Cart.get(function (c) { Drawer.last = c ? c.productsQuantity : 0; });
      Ecwid.OnCartChanged.add(function (cart) {
        var q = cart ? cart.productsQuantity : 0, prev = Drawer.last; Drawer.last = q;
        if (prev == null || q <= prev || H.classList.contains('mb-p-cart') || /checkout/i.test(location.pathname)) { if ($('.mb-drawer')) Drawer.paint(cart); return; }
        var items = (cart && cart.items) || []; Drawer.added = items.length ? items[items.length - 1].product : null;
        Drawer.open(cart);
      });
    },
    open: function (cart) {
      Drawer.close(true);
      var d = el('<div class="mb-drawerpart mb-drawer-bg"></div>'), p = el('<aside class="mb mb-drawerpart mb-drawer" role="dialog" aria-modal="true" aria-labelledby="mb-dr-h"><div class="mb-drawer__head"><h2 id="mb-dr-h">Your basket <span></span></h2><button type="button" class="mb-drawer__x" aria-label="Close">×</button></div><div class="mb-drawer__body"></div><div class="mb-drawer__foot"></div></aside>');
      d.addEventListener('click', function () { Drawer.close(); }); $('.mb-drawer__x', p).addEventListener('click', function () { Drawer.close(); });
      D.addEventListener('keydown', Drawer.esc);
      D.body.appendChild(d); D.body.appendChild(p); H.classList.add('mb-drawer-open');
      Drawer.paint(cart); setTimeout(function () { p.classList.add('is-on'); d.classList.add('is-on'); try { $('.mb-drawer__x', p).focus(); } catch (e) {} }, 10);
    },
    esc: function (e) { if (e.key === 'Escape') Drawer.close(); },
    close: function (now) { D.removeEventListener('keydown', Drawer.esc); H.classList.remove('mb-drawer-open'); $$('.mb-drawerpart').forEach(function (n) { if (now) n.remove(); else { n.classList.remove('is-on'); setTimeout(function () { n.remove(); }, 250); } }); },
    /* „Goes well with“ – viena pasiūlyta prekė, kurios dar nėra krepšelyje (kaip drobėje) */
    xsell: function (items) {
      var inCart = items.map(function (i) { return Number(i.product && i.product.id); });
      var order = (C.drawerXsell || [881603948, 881828480, 881855859, 881856762, 881855297]).filter(function (id) { return inCart.indexOf(Number(id)) < 0; });
      var all = Catalog.items || [], p = null;
      for (var k = 0; k < order.length && !p; k++) p = all.filter(function (x) { return Number(x.id) === Number(order[k]) && x.inStock !== false; })[0] || null;
      if (!p) return '';
      return '<div class="mb-drawer__xs"><img src="' + esc(p.thumbnailUrl || p.imageUrl || '') + '" alt="" width="56" height="56"><span><small>GOES WELL WITH</small>' + esc(shortName(p.name)) + ' · ' + esc(priceText(p)) + '</span><button type="button" data-xs="' + esc(p.id) + '">Add</button></div>';
    },
    paint: function (cart) {
      var p = $('.mb-drawer'); if (!p) return;
      var items = (cart && cart.items) || [], cur = C.currency || '£';
      var unit = function (pr) { var c = (Catalog.items || []).filter(function (x) { return Number(x.id) === Number(pr && pr.id); })[0]; return c && c.price != null && !(c.options && c.options.length) ? Number(c.price) : Number(pr && pr.price) || 0; };
      var sub = items.reduce(function (a, i) { return a + unit(i.product) * (i.quantity || 1); }, 0);
      var free = Number(C.freeDeliveryOver || 0), left = free - sub;
      $('h2 span', p).textContent = '(' + ((cart && cart.productsQuantity) || 0) + ')';
      var money = function (n) { return cur + Number(n).toFixed(2); };
      var shipMsg = free ? (left > 0 ? 'Add ' + money(left) + ' more for free UK delivery.' : 'You have unlocked free UK delivery.') : '';
      $('.mb-drawer__body', p).innerHTML = (Drawer.added ? '<p class="mb-drawer__added">' + ico('<path d="M5 12.5l4.2 4.2L19 7"/>', 16) + 'Added: ' + esc(Drawer.added.name) + '</p>' : '') +
        (shipMsg ? '<div class="mb-drawer__ship"><p>' + esc(shipMsg) + '</p><span><i style="width:' + Math.max(4, Math.min(100, free ? sub / free * 100 : 100)) + '%"></i></span></div>' : '') +
        '<ul class="mb-drawer__items">' + items.map(function (i, k) {
          var pr = i.product || {};
          var cp = (Catalog.items || []).filter(function (x) { return Number(x.id) === Number(pr.id); })[0], tt = cp ? attr(cp, C.attributes.treeType) : '', one = tt && tt.toLowerCase() === String(C.attributes.oneOfAKind || 'One of a kind').toLowerCase();
          var ht = cp ? attr(cp, C.attributes.height).replace(/\s*incl\.?\s*pot/i, '') : '', q = i.quantity || 1;
          var step = !one && !(i.options && Object.keys(i.options).length);
          var meta = tt ? (one ? 'Qty ' + q + ' · this exact tree' : [ht, 'picked for you by hand'].concat(step ? [] : ['Qty ' + q]).filter(Boolean).join(' · ')) : (step ? '' : 'Qty ' + q);
          return '<li><img src="' + esc(Drawer.img[pr.id] || pr.smallThumbnailUrl || pr.thumbnailUrl || pr.imageUrl || '') + '" data-pid="' + esc(pr.id) + '" alt="" width="72" height="72"><div><a href="' + esc(pr.url || '#') + '">' + esc(pr.name) + '</a>' + (tt ? '<em class="mb-drawer__badge' + (one ? ' is-one' : '') + '">' + tlabel(one) + '</em>' : '') + (meta ? '<span>' + esc(meta) + '</span>' : '') + (step ? '<span class="mb-qty" role="group" aria-label="Quantity"><button type="button" data-q="-1" data-k="' + k + '" aria-label="One less"' + (q <= 1 ? ' disabled' : '') + '>−</button><output>' + q + '</output><button type="button" data-q="1" data-k="' + k + '" aria-label="One more">+</button></span>' : '') + '</div><b>' + money(unit(pr) * q) + '</b><button type="button" data-k="' + k + '">Remove</button></li>';
        }).join('') + '</ul>' + Drawer.xsell(items);
      var need = items.map(function (i) { return i.product && i.product.id; }).filter(function (id) { return id && !Drawer.img[id]; });
      if (need.length) products({ productId: need.join(','), limit: 20 }).then(function (d) { (d.items || []).forEach(function (x) { Drawer.img[x.id] = x.thumbnailUrl || x.imageUrl || ''; }); $$('.mb-drawer__items img[data-pid]').forEach(function (im) { var u = Drawer.img[im.getAttribute('data-pid')]; if (u && im.getAttribute('src') !== u) im.src = u; }); }).catch(function () {});
      $$('[data-xs]', p).forEach(function (b) { b.addEventListener('click', function () { b.disabled = true; Ecwid.Cart.addProduct({ id: Number(b.getAttribute('data-xs')), quantity: 1 }); }); });
      $$('.mb-drawer__items li > button', p).forEach(function (b) { b.addEventListener('click', function () { b.disabled = true; Ecwid.Cart.removeProduct(Number(b.getAttribute('data-k'))); }); });
      $$('.mb-qty button', p).forEach(function (b) {
        b.addEventListener('click', function () {
          var k = Number(b.getAttribute('data-k')), d = Number(b.getAttribute('data-q')), it = items[k]; if (!it || !it.product) return;
          $$('.mb-qty button', p).forEach(function (x) { x.disabled = true; });
          if (d > 0) { Ecwid.Cart.addProduct({ id: it.product.id, quantity: 1 }); return; }
          var nq = (it.quantity || 1) - 1; if (nq < 1) return;
          Ecwid.Cart.removeProduct(k, function () { Ecwid.Cart.addProduct({ id: it.product.id, quantity: nq }); });
        });
      });
      $('.mb-drawer__foot', p).innerHTML = '<dl><dt>Subtotal</dt><dd>' + money(sub) + '</dd><dt>UK delivery</dt><dd>' + (free && left <= 0 ? '<span class="mb-free">Free</span>' : 'Calculated at checkout') + '</dd><dt class="mb-drawer__tot">Total</dt><dd class="mb-drawer__tot">' + money(sub) + '</dd></dl>' +
        '<p class="mb-drawer__vat">Including VAT. Have a discount code? Add it at checkout.</p>' +
        '<a class="mb-btn mb-drawer__go" href="' + esc((C.storeBase || '/products') + '/cart') + '">' + ico('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>', 17) + 'Checkout securely</a>' +
        '<div class="mb-drawer__links"><a href="' + esc((C.storeBase || '/products') + '/cart') + '">View full basket</a><button type="button" data-close>Continue shopping</button></div>';
      $('[data-close]', p).addEventListener('click', function () { Drawer.close(); });
      if (!items.length) Drawer.close();
    }
  };

  /* Prilipęs mygtukas (telefone): jei prekė jau krepšelyje – „In your basket · View“ */
  function stickyCartState() {
    var bar = $('#mb-sticky'), p = window.__mbProduct; if (!bar || !p || !(window.Ecwid && Ecwid.Cart)) return;
    Ecwid.Cart.get(function (c) {
      var inCart = ((c && c.items) || []).some(function (i) { return i.product && Number(i.product.id) === Number(p.id); });
      var b = $('button', bar), a = $('.mb-sticky__view', bar);
      if (inCart && !a) { a = el('<a class="mb-btn mb-sticky__view" href="' + esc((C.storeBase || '/products') + '/cart') + '">In your basket · View</a>'); b.style.display = 'none'; b.parentNode.insertBefore(a, b); }
      else if (!inCart && a) { a.remove(); b.style.display = ''; }
    });
  }

  /* Visada: jei Ecwid persipiešė ir išmetė mūsų elementus – sudedam atgal */
  /* ================= 1.0.14: krepšelis, checkout ir padėkos puslapis pagal drobę ================= */
  var Co = {
    money: function (n) { return (C.currency || '£') + (Math.round((Number(n) || 0) * 100) / 100).toFixed(2); },
    total: null,
    calc: function (cb) { if (window.Ecwid && Ecwid.Cart && Ecwid.Cart.calculateTotal) Ecwid.Cart.calculateTotal(function (o) { Co.total = o; cb && cb(o); }); },
    ensure: function () {
      var st = $('.ec-store'); if (!st) return;
      if (st.classList.contains('ec-store__cart-page')) Co.cart();
      else if (st.classList.contains('ec-store__checkout-page')) Co.checkout();
      else if (st.classList.contains('ec-store__confirmation-page')) Co.thanks();
    },
    /* Krepšelis/checkout rodomas tik kai mūsų blokai vietoje ir šriftai užsikrovę (CSS slepia iki tol, atsarginis atidengimas po 2,5 s) */
    ready: function () {
      if (H.classList.contains('mb-co-ready')) return;
      var ok = ($('.ec-store__cart-page') && (($('.mb-cosum') && ($('.mb-cartship') || !C.freeDeliveryOver)) || !$('.ec-cart-item'))) || ($('.ec-store__checkout-page') && $('.mb-cosumm'));
      if (!ok) return;
      var go = function () { H.classList.add('mb-co-ready'); };
      if (D.fonts && D.fonts.status !== 'loaded') { D.fonts.ready.then(go); setTimeout(go, 1200); } else go();
    },
    /* Checkout'e puslapio aukštis nemažėja (footeris nešokinėja tarp žingsnių ir po „Place order“) */
    placing: function (on) {
      if (!on) { H.classList.remove('mb-placing'); clearTimeout(Co.plT); return; }
      if (!$('#mb-placing')) D.body.appendChild(el('<div id="mb-placing" class="mb" role="status" aria-live="polite"><span class="mb-placing__dot"></span><p>Placing your order…</p></div>'));
      H.classList.add('mb-placing'); clearTimeout(Co.plT);
      Co.plT = setTimeout(function () { if (!$('.ec-store__confirmation-page')) Co.placing(false); }, 12000);
    },
    lockH: function () {
      var pb = $('.ins-tile--product-browser'); if (!pb) return;
      var h = pb.offsetHeight; if (h > (Co.maxH || 0)) { Co.maxH = h; pb.style.minHeight = h + 'px'; }
    },
    unlockH: function () { var pb = $('.ins-tile--product-browser'); if (pb) pb.style.minHeight = ''; Co.maxH = 0; },
    /* Ecwid'o rodomos sumos iš DOM (sinchroniškai – nėra laukimo, todėl niekas nešokinėja) */
    num: function (t) { var m = String(t || '').replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : null; },
    dom: function (root) {
      var r = { rows: [], total: null, vat: null, items: [] }; if (!root) return r;
      $$('.ec-cart-summary__row', root).forEach(function (tr) {
        var tt = $('.ec-cart-summary__title', tr), pr = $('.ec-cart-summary__price', tr), note = $('.ec-cart-summary__note', tr);
        if (note) { var mv = note.textContent.match(/£\s?[\d.,]+/); if (mv) r.vat = Co.num(mv[0]); return; }
        if (!tt || !pr) return;
        var label = tt.textContent.trim(), val = (pr.firstChild && pr.firstChild.nodeType === 3 ? pr.firstChild.nodeValue : (pr.querySelector('span') || pr).childNodes[0] && (pr.querySelector('span') || pr).childNodes[0].nodeValue) || pr.textContent;
        var cls = tr.className;
        if (/--total/.test(cls)) { r.total = Co.num(val); return; }
        if (/--taxes/.test(cls) || /excl\. tax/i.test(label)) return;
        var kind = /--shipping/.test(cls) ? 'ship' : /--items/.test(cls) ? 'sub' : /discount|coupon/i.test(cls + label) ? 'disc' : 'other';
        r.rows.push({ kind: kind, label: label, value: Co.num(pr.textContent), text: pr.textContent.trim() });
      });
      $$('.ec-cart-item:not(.ec-cart-item--summary)', root).forEach(function (it) {
        var pi = $('.ec-cart-item__picture-inner', it), bg = pi ? getComputedStyle(pi).backgroundImage : '', img = (bg.match(/url\("?([^")]+)"?\)/) || [])[1] || '';
        var a = $('.ec-cart-item__title', it), href = a ? a.getAttribute('href') : '';
        var cnt = $('.ec-cart-item__count-inner', it), sel = $('.ec-cart-item__count select', it);
        var q = sel ? Number(sel.value) : Co.num(cnt ? cnt.textContent : '1') || 1;
        r.items.push({ img: img, name: a ? a.textContent.trim() : '', href: href, qty: q, price: Co.num(($('.ec-cart-item__price-inner', it) || {}).textContent) });
      });
      return r;
    },
    /* Prekės aprašo eilutė (One of a kind / Picked for you / prekės grupė) iš jau užkrauto katalogo */
    sub: function (name, href) {
      var all = Catalog.items || [], slug = String(href || '').split('/').pop(), p = all.filter(function (x) { return x.url && x.url.split('/').pop() === slug; })[0] || all.filter(function (x) { return x.name === name; })[0];
      if (!p) return '';
      var t = attr(p, C.attributes.treeType); if (t) { var one = t.toLowerCase() === String(C.attributes.oneOfAKind || 'One of a kind').toLowerCase(); return one ? 'One of a kind' : 'Picked for you'; }
      var g = (C.goods || {})[p.id]; return g && g.meta ? String(g.meta).split(' · ').slice(-1)[0] : '';
    },
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    /* Krepšelis pagal drobę: kairėje prekės, dešinėje 360 px „Order summary“ (sumos, nuolaidos kodas, el. paštas, „Checkout securely“, patikimumas) */
    cart: function () {
      var body = $('.ec-cart__body-inner'), side = $('.ec-cart__sidebar-inner'); if (!body || !side) return;
      var tbox = $('.ec-page-title', side), h1 = tbox && $('.page-title__name', tbox);
      var items = $$('.ec-cart__sidebar .ec-cart-item:not(.ec-cart-item--summary)'), q = 0;
      items.forEach(function (it) { var s = $('.ec-cart-item__count select', it); q += s ? Number(s.value) || 1 : 1; });
      if (h1) { var cnt = $('.mb-cocount', h1), t = '(' + q + (q === 1 ? ' item)' : ' items)'); if (!cnt) h1.appendChild(el('<span class="mb mb-cocount">' + t + '</span>')); else if (cnt.textContent !== t) cnt.textContent = t; }
      if (tbox && !$('.mb-cocont', tbox)) tbox.appendChild(el('<a class="mb mb-cocont" href="' + esc(C.urls.bonsaiTrees || '/') + '">← Continue shopping</a>'));
      Acc.txt($('.ec-breadcrumbs', side), { 'Your basket': 'Basket' });
      var d = Co.dom($('.ec-cart__sidebar'));
      var sum = $('.mb-cosum', body);
      if (!sum) { sum = el('<div class="mb mb-cosum" aria-live="polite"></div>'); body.insertBefore(sum, body.firstChild); }
      var over = Number(C.freeDeliveryOver || 0), subRow = d.rows.filter(function (r) { return r.kind === 'sub'; })[0], sub = subRow ? subRow.value : null;
      if (sub == null && Co.total) sub = Number(Co.total.subtotal);
      var total = d.total != null ? d.total : Co.total ? Number(Co.total.total) : null;
      var vat = d.vat != null ? d.vat : Co.total && Number(Co.total.tax) ? Number(Co.total.tax) : null;
      if (vat == null && !Co.total && !Co.calcing) { Co.calcing = true; Co.calc(function () { Co.calcing = false; Co.cart(); }); }
      var discs = d.rows.filter(function (r) { return r.kind === 'disc'; });
      var shipR = d.rows.filter(function (r) { return r.kind === 'ship'; })[0];
      var html = '<h2 class="mb-cosum__h">Order summary</h2><div class="mb-cosum__row"><span>Subtotal</span><span>' + (sub != null ? Co.money(sub) : '') + '</span></div>' +
        discs.map(function (r) { return '<div class="mb-cosum__row is-disc"><span>' + esc(r.label) + '</span><span>' + esc(r.text) + '</span></div>'; }).join('') +
        '<div class="mb-cosum__row"><span>UK delivery</span><span>' + ((over && sub != null && sub >= over) || (shipR && shipR.value === 0) ? '<b class="mb-free">Free</b>' : shipR && shipR.value ? Co.money(shipR.value) : 'Calculated at checkout') + '</span></div>' +
        '<div class="mb-cosum__total"><span>Total</span><b>' + (total != null ? Co.money(total) : '') + '</b></div>' +
        '<p class="mb-cosum__vat">' + (vat ? 'Includes VAT of ' + Co.money(vat) : '&nbsp;') + '</p>';
      setHTML(sum, html);
      Acc.txt($('.ec-cart__body .ec-cart__credits-and-coupons--title', body), { 'Apply a promo coupon': 'Discount code' });
      var cin = $('.ec-cart__body .ec-cart-coupon__input input', body); if (cin && cin.getAttribute('placeholder') !== 'Enter code') cin.setAttribute('placeholder', 'Enter code');
      Acc.txt($('.ec-related-products__title'), { 'Everything it needs': 'Goes well with', 'You may also like': 'Goes well with' });
      var cbtn = $('.ec-cart__checkout button', body);
      if (cbtn && !cbtn._mbLock) { cbtn._mbLock = 1; cbtn.addEventListener('click', function () { Co.maxH = 0; Co.lockH(); }); }   /* perėjimas į checkout be footerio šuolio */
      if (!$('.mb-cogift', body)) { var chk = $('.ec-cart__checkout', body); if (chk) chk.parentNode.insertBefore(el('<p class="mb mb-cogift">Have a gift card? Redeem it at checkout.</p>'), chk.nextSibling); }
    },
    /* Checkout: mūsų „Order summary“ (iš Ecwid DOM), telefone – suskleidžiama juosta */
    summ: function (d) {
      var R = d.rows, total = d.total, n = 0; d.items.forEach(function (i) { n += i.qty || 1; });
      var ship = R.filter(function (r) { return r.kind === 'ship'; })[0], sub = R.filter(function (r) { return r.kind === 'sub'; })[0];
      var shipTxt = ship ? (ship.value === 0 ? '<b class="mb-free">Free</b>' : esc(ship.text)) : 'Calculated at next step';
      return { n: n, total: total, html: '<ul class="mb-cosumm__items">' + d.items.map(function (i) {
        var s = Co.sub(i.name, i.href);
        return '<li><span class="mb-cosumm__img">' + (i.img ? '<img src="' + esc(i.img) + '" alt="" width="64" height="64">' : '') + '<b>' + (i.qty || 1) + '</b></span><span class="mb-cosumm__nm"><strong>' + esc(shortName(i.name)) + '</strong>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</span><span class="mb-cosumm__pr">' + (i.price != null ? Co.money(i.price) : '') + '</span></li>';
      }).join('') + '</ul><a class="mb-cosumm__code" href="' + esc((C.storeBase || '/products') + '/cart') + '">Have a discount code?</a>' +
        '<div class="mb-cosum__row"><span>Subtotal</span><span>' + (sub ? Co.money(sub.value) : '') + '</span></div>' +
        R.filter(function (r) { return r.kind === 'disc'; }).map(function (r) { return '<div class="mb-cosum__row is-disc"><span>' + esc(r.label) + '</span><span>' + esc(r.text) + '</span></div>'; }).join('') +
        '<div class="mb-cosum__row"><span>Delivery</span><span>' + shipTxt + '</span></div>' +
        '<div class="mb-cosum__total"><span>Total</span><b>' + (total != null ? Co.money(total) : '') + '</b></div>' +
        '<p class="mb-cosum__vat">' + (d.vat ? 'Includes VAT of ' + Co.money(d.vat) : '&nbsp;') + '</p>' };
    },
    checkout: function () {
      var body = $('.ec-cart__body-inner'), side = $('.ec-cart__sidebar-inner'); if (!body || !side) return;
      Co.relabel(); Co.lockH();
      var bTitle = $('.ec-page-title', body);
      if (bTitle && !$('.mb-cocrumb', body)) bTitle.parentNode.insertBefore(el('<nav class="mb mb-cocrumb" aria-label="Breadcrumb"><a href="' + esc((C.storeBase || '/products') + '/cart') + '">Basket</a><span aria-hidden="true">/</span><span aria-current="page">Checkout</span></nav>'), bTitle);
      if (bTitle && !$('.mb-cosecure', bTitle)) bTitle.appendChild(el('<span class="mb mb-cosecure">' + ico(Co.lock, 15) + 'Secure checkout</span>'));
      var sTitle = $('.ec-page-title', side);
      if (sTitle && !$('.mb-cosecure', sTitle)) sTitle.appendChild(el('<span class="mb mb-cosecure mb-cosecure--m">' + ico(Co.lock, 15) + 'Secure</span>'));
      var d = Co.dom($('.ec-cart__sidebar')), S = Co.summ(d);
      var box = $('.mb-cosumm', side);
      if (!box) {
        box = el('<div class="mb mb-cosumm"><div class="mb-cosumm__head"><h2>Order summary</h2><a href="' + esc((C.storeBase || '/products') + '/cart') + '">Edit basket</a></div>' +
          '<button type="button" class="mb-cobar" aria-expanded="false"><span>Order summary (<b></b>)</span><strong></strong><i aria-hidden="true">' + ico('<path d="M6 9l6 6 6-6"/>', 18) + '</i></button><div class="mb-cosumm__body"></div></div>');
        var bar = $('.mb-cobar', box);
        bar.addEventListener('click', function () { var open = !box.classList.contains('mb-open'); box.classList.toggle('mb-open', open); bar.setAttribute('aria-expanded', open ? 'true' : 'false'); });
        var tt = $('.ec-page-title', side); side.insertBefore(box, tt ? tt.nextSibling : side.firstChild);
      }
      setHTML($('.mb-cosumm__body', box), S.html);
      var b = $('.mb-cobar b', box), st = $('.mb-cobar strong', box), tot = S.total != null ? Co.money(S.total) : '';
      if (b.textContent !== String(S.n)) b.textContent = S.n; if (st.textContent !== tot) st.textContent = tot;
      var place = $$('.ec-cart-step--current .form-control__button-text').filter(function (s) { return /place order/i.test(s.textContent) || s.getAttribute('data-mb') === '1'; })[0];
      if (place && S.total != null) { var lbl = 'Place order · ' + Co.money(S.total); if (place.textContent !== lbl) { place.textContent = lbl; place.setAttribute('data-mb', '1'); } }
      /* „Place order“ → kol Ecwid kuria užsakymą ir krauna padėkos puslapį, rodome ramią „Placing your order…“ būseną vietoj tuščio ekrano */
      var pbtn = place && place.closest('button');
      if (pbtn && !pbtn._mbPlace) { pbtn._mbPlace = 1; pbtn.addEventListener('click', function () {
        Co.placing(true);
        safe('payInfo', function () { Track.stepEvent('add_payment_info', 'payment_type', Track.payName() || 'Card'); })();
        var t0 = Date.now(); (function watch() {
          if ($('.ec-store__confirmation-page') || !H.classList.contains('mb-placing')) return;
          var busy = $('.ec-cart-step--current .form-control--primary.form-control--loading, .ec-cart-step--current .form-control--primary.form-control--disabled');
          if (!busy && Date.now() - t0 > 1500 && $('.ec-store__checkout-page')) { Co.placing(false); return; }   /* pvz. klaida formoje – grąžiname */
          setTimeout(watch, 300);
        })();
      }); }
    },
    /* Ecwid „Shipping“ → mūsų „Delivery“ (keičiamas tik teksto mazgas – Vue nuoroda lieka ta pati) */
    MAP: { 'Shipping & Delivery': 'Delivery address', 'Address': 'Delivery address', 'Shipping method': 'Delivery method', 'Shipping': 'Delivery', 'Estimated shipping': 'Estimated delivery', 'Please choose a shipping method:': 'Choose a delivery method:', 'Payment information': 'Payment' },
    relabel: function () {
      $$('.ec-cart-step__title, .ec-cart-summary__title, .ec-cart-step__section > p').forEach(function (e) {
        var w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), n;
        while ((n = w.nextNode())) { var t = n.nodeValue.trim(), to = Co.MAP[t]; if (to && t !== to) n.nodeValue = n.nodeValue.replace(t, to); }
      });
    },
    /* Padėkos puslapis */
    thanks: function () {
      var w = pbWrap(); if (!w || $('.mb-oc', w)) { if (w && $('.mb-oc', w)) H.classList.add('mb-oc-on'); return; }
      if (Co.ocBusy) return; Co.ocBusy = true;
      var qs = new URLSearchParams(location.search), oid = qs.get('orderId') || '';
      var conf = $('.ec-confirmation');
      var domNum = (($('.ec-confirmation__number') || {}).textContent || '').replace(/^\s*Order\s*#?/i, '').trim();
      var o = ssGet('mb_order_last', null);
      if (o && domNum && String(o.orderNumber || o.vendorNumber) !== domNum) o = null;
      if (!o && !conf) { Co.ocBusy = false; return; }
      /* jei užsakymo duomenų sesijoje nėra (pvz. kitas įrenginys) – imame iš Ecwid puslapio */
      if (!o) {
        var num = (($('.ec-confirmation__number') || {}).textContent || '').replace(/^\s*Order\s*#?/i, '').trim();
        var mail = (($('.ec-confirmation__email') || {}).textContent || '').match(/[^\s@]+@[^\s@]+/);
        o = { orderNumber: num, email: mail ? mail[0] : '', items: $$('.ec-confirmation__step--cartitems .ec-cart-item, .ec-confirmation__step--cartitems [class*=item]').slice(0, 0), total: null, fromDom: true };
      }
      var items = o.items || [], ids = items.map(function (i) { return i.product && i.product.id; }).filter(Boolean);
      var go = function (cat) {
        var by = {}; (cat || []).forEach(function (p) { by[p.id] = p; });
        var trees = items.filter(function (i) { var p = by[i.product && i.product.id]; return p && attr(p, C.attributes.treeType); });
        /* 1.0.28: e-gift cards are emailed automatically, so a gift-card-only order gets no packing or delivery steps */
        var gcs = items.filter(function (i) { var p = by[i.product && i.product.id]; return !!((p && p.isGiftCard) || /gift[\s-]*card/i.test(String((i.product && i.product.name) || ''))); });
        var gcOnly = items.length > 0 && gcs.length === items.length;
        var gcMany = gcs.reduce(function (n, i) { return n + (Number(i.quantity) || 1); }, 0) > 1;
        var gcNoun = gcMany ? 'e-gift cards are' : 'e-gift card is';
        var noun = trees.length > 1 ? 'trees are' : trees.length ? 'tree is' : 'order is';
        var cust = o.billingPerson || o.shippingPerson || {}, first = String(cust.name || (o.customer && o.customer.name) || '').trim().split(/\s+/)[0];
        var email = String((o.customer && o.customer.email) || o.email || '');
        var masked = email ? email.replace(/^(.)[^@]*(@.*)$/, '$1****$2') : '';
        var num = esc(o.orderNumber || o.vendorNumber || '');
        var R = C.delivery || {}, dn = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], dd = (R.dispatchDays || []).slice().sort();
        var days = dd.length ? (dd.length > 2 ? dn[dd[0]] + ' to ' + dn[dd[dd.length - 1]] : dd.map(function (x) { return dn[x]; }).join(' and ')) : '';
        var steps = trees.length ? [['Final check.', 'A bonsai keeper checks your tree and packs it upright in a box marked as a live plant.' + (days ? ' Live trees leave us ' + days + ' only.' : '')], ['On its way.', 'It travels with tracked UK delivery.'], ['Its care guide.', 'The full care guide is ready to read now, so you know what it needs from day one.']]
          : [['Packing.', 'We pack your order by hand.'], ['On its way.', 'It travels with tracked UK delivery.'], ['Questions?', 'A bonsai keeper is happy to help with anything about your order.']];
        if (gcOnly) steps = [['Sent by email.', 'Your ' + gcNoun + ' emailed automatically as soon as your payment is confirmed. There is nothing to pack or post.'], ['Ready to spend.', 'The code can be used at checkout on anything in our shop.'], ['Questions?', 'A bonsai keeper is happy to help with anything about your order.']];
        var sp = trees.length ? speciesBy('value', attr(by[trees[0].product.id], C.attributes.species)) : null;
        var key = sp && sp.slug, care = key && CARE[key], base = C.storeBase || '/products';
        var guideUrl = care && care[3] ? base + '/' + care[3] : (C.urls.careGuides || '/care-guides');
        var guideTxt = trees.length ? (trees.length > 1 ? 'Read your trees’ care guides' : 'Read your tree’s care guide') : 'Browse care guides';
        var acct = base + '/account';
        var lines = items.map(function (i) {
          var p = i.product || {}, cp = by[p.id] || {}, img = (p.mediaItem && (p.mediaItem.image160pxUrl || p.mediaItem.image400pxUrl)) || p.imageUrl || cp.thumbnailUrl || '';
          var tt = attr(cp, C.attributes.treeType), one = tt && tt.toLowerCase() === String(C.attributes.oneOfAKind || 'One of a kind').toLowerCase();
          var sub = tt ? (one ? 'One of a kind' : 'Picked for you') : ((C.goods || {})[p.id] && C.goods[p.id].meta ? String(C.goods[p.id].meta).split(' · ').slice(-1)[0] : '');
          var opts = i.options ? Object.keys(i.options).map(function (k) { return i.options[k]; }).join(' · ') : '';
          return '<li><span class="mb-oc__img"><img src="' + esc(img) + '" alt="" width="64" height="64"><b>' + (i.quantity || 1) + '</b></span><span class="mb-oc__nm"><strong>' + esc(shortName(p.name || '')) + '</strong>' + (sub || opts ? '<small>' + esc([sub, opts].filter(Boolean).join(' · ')) + '</small>' : '') + '</span><span class="mb-oc__pr">' + Co.money((Number(p.price) || 0) * (i.quantity || 1)) + '</span></li>';
        }).join('');
        var ship = o.shippingPerson || null, addr = ship ? [ship.name, ship.street, [ship.city, ship.postalCode].filter(Boolean).join(', ')].filter(Boolean) : [];
        var shipRow = o.shippingMethod || Number(o.shipping) > 0 ? '<div><dt>' + esc(o.shippingMethod || 'Delivery') + '</dt><dd>' + (Number(o.shipping) > 0 ? Co.money(o.shipping) : '<b class="mb-free">Free</b>') + '</dd></div>' : '';
        var disc = Number(o.couponDiscount || o.discount || 0);
        var gcP = gcs.length ? by[gcs[0].product && gcs[0].product.id] : null;
        var img = gcOnly ? ((C.assets && C.assets.giftOrderImage) || (gcP && (gcP.hdThumbnailUrl || gcP.imageUrl)) || '') : ((C.assets && C.assets.orderImage) || '');
        if (gcOnly) addr = [];
        var html = '<div class="mb mb-oc">' +
          '<section class="mb-oc__hero"><div class="mb-oc__in"><div class="mb-oc__txt">' + (C.assets && C.assets.seal ? '<img class="mb-oc__seal" src="' + esc(C.assets.seal) + '" alt="" width="40" height="40">' : '') +
          '<span class="mb-oc__eye">ORDER ' + (num ? '#' + num + ' ' : '') + 'CONFIRMED</span>' +
          '<h1>Thank you' + (first ? ', ' + esc(first) : '') + '. Your ' + (gcOnly ? '<span style="white-space:nowrap">e-gift card' + (gcMany ? 's</span> are on their way.' : '</span> is on its way.') : noun + ' on our bench.') + '</h1>' +
          '<p class="mb-oc__lead">' + (masked ? 'We have sent your confirmation to ' + esc(masked) + '. ' : '') + (gcs.length && !gcOnly ? 'Your ' + gcNoun + ' sent separately by email. ' : '') + 'Here is what happens next.</p>' +
          '<ol class="mb-oc__steps">' + steps.map(function (s, k) { return '<li><b>0' + (k + 1) + '</b><span><strong>' + esc(s[0]) + '</strong> ' + esc(s[1]) + '</span></li>'; }).join('') + '</ol>' +
          '<div class="mb-oc__btns"><a class="mb-btn" href="' + esc(acct) + '">' + (gcOnly ? 'View my order' : 'Track my order') + '</a><a class="mb-btn mb-btn--line" href="' + esc(guideUrl) + '">' + esc(guideTxt) + '</a></div></div>' +
          (img ? '<div class="mb-oc__pic"><img src="' + esc(img) + '" alt="' + (gcOnly ? 'A MyBonsai e-gift card' : 'A bonsai packed in its box') + '" width="960" height="960"></div>' : '') + '</div></section>' +
          '<section class="mb-oc__det"><div class="mb-oc__in"><div class="mb-oc__card"><h2>Order' + (num ? ' #' + num : '') + '</h2>' +
          (lines ? '<ul class="mb-oc__items">' + lines + '</ul>' : '') +
          (o.total != null ? '<dl class="mb-oc__rows"><div><dt>Subtotal</dt><dd>' + Co.money(o.subtotal) + '</dd></div>' + (disc > 0 ? '<div><dt>Discount' + (o.couponName ? ' (' + esc(o.couponName) + ')' : '') + '</dt><dd>−' + Co.money(disc) + '</dd></div>' : '') + shipRow + '</dl>' +
            '<div class="mb-oc__total"><span>Total</span><b>' + Co.money(o.total) + '</b></div>' + (Number(o.tax) ? '<p class="mb-oc__vat">Includes VAT of ' + Co.money(o.tax) + '</p>' : '') : '') +
          '<div class="mb-oc__meta">' + (addr.length ? '<div><h3>Delivering to</h3><p>' + addr.map(esc).join('<br>') + '</p></div>' : '') + (o.paymentMethod ? '<div><h3>Paid with</h3><p>' + esc(o.paymentMethod) + '</p></div>' : '') + (email ? '<div><h3>Confirmation sent to</h3><p>' + esc(email) + '</p></div>' : '') + '</div></div>' +
          '<aside class="mb-oc__side"><div class="mb-oc__acc"><span class="mb-oc__eye">YOUR ACCOUNT IS READY</span><p>Sign in with your email to track this order, see past orders and keep your favourite trees in one place.</p><a class="mb-btn mb-btn--gold" href="' + esc(acct) + '">Sign in</a></div>' +
          '<div class="mb-oc__q"><h2>Questions about your order?</h2><p>Reply to your confirmation email or <a href="' + esc(C.urls.contact || '/contact') + '">contact a bonsai keeper</a>. ' + esc(C.contact.replyShort || 'We reply 7 days a week.') + '</p></div></aside></div></section>' +
          '<section class="mb-oc__wait" hidden><div class="mb-oc__in"><span class="mb-oc__eye">WHILE YOU WAIT</span><div class="mb-oc__guides"></div></div></section></div>';
        var node = el(html); w.insertBefore(node, w.firstChild); H.classList.add('mb-oc-on'); Co.ocBusy = false;
        Co.unlockH(); try { window.scrollTo(0, 0); } catch (e) {}
        Co.placing(false);
        /* „While you wait“: tos rūšies gidas + pirmosios savaitės + laistymas */
        var goods = items.map(function (i) { return (C.goods || {})[i.product && i.product.id]; }).filter(Boolean)[0];
        if (gcOnly) return;
        var want = [care && care[3], 'bonsai-delivery-day-one', 'first-bonsai-first-four-weeks', 'how-to-water-a-bonsai'].concat(goods ? goods.guides : []).filter(Boolean);
        guideList().then(function (list) {
          var slug = function (u) { return String(u || '').split('?')[0].replace(/\/$/, '').split('/').pop(); };
          var picked = []; want.forEach(function (s) { var g = list.filter(function (x) { return slug(x.url) === s; })[0]; if (g && picked.indexOf(g) < 0 && picked.length < 3) picked.push(g); });
          var box = $('.mb-oc__wait', node); if (!picked.length || !box) return;
          $('.mb-oc__guides', box).innerHTML = picked.map(function (g) { var tg = (C.guides || {})[slug(g.url)] || ['Care guide', 3]; return '<a class="mb-oc__g" href="' + esc(g.url) + '"><span class="mb-oc__gimg"><img src="' + esc(g.hdThumbnailUrl || g.imageUrl || g.thumbnailUrl || '') + '" alt="" loading="lazy"></span><small>' + esc(tg[0]) + ' · ' + tg[1] + ' MIN READ</small><strong>' + esc(g.name) + '</strong></a>'; }).join('');
          box.hidden = false;
        });
      };
      if (ids.length) Catalog.all().then(function (all) { go(all.filter(function (p) { return ids.indexOf(p.id) > -1; })); }).catch(function () { go([]); });
      else go([]);
    }
  };

  /* Ecwid kainas parduotuvėje perrašome į įrašytas prie prekės (Ecwid ne UK lankytojams atima PVM) */
  var Prices = {
    t: 0, busy: false,
    set: function (n, txt) {
      if (!n) return;
      var tn = [].slice.call(n.childNodes).filter(function (x) { return x.nodeType === 3 && x.nodeValue.trim(); })[0];
      if (tn) { if (tn.nodeValue.trim() !== txt) tn.nodeValue = txt; }
      else if (!n.children.length && n.textContent.trim() !== txt) n.textContent = txt;
    },
    fix: function () {
      var map = {}; (Catalog.items || []).forEach(function (x) { if (x.price != null) map[x.id] = x.price; });
      var cur = window.__mbProduct; if (cur && cur.price != null) map[cur.id] = cur.price;
      $$('.grid-product').forEach(function (g) {
        var m = String(g.className).match(/grid-product--id-(\d+)/); if (!m || map[m[1]] == null) return;
        Prices.set($('.grid-product__price-value', g), fmtPrice(map[m[1]]));
      });
      if (cur && cur.price != null && !(cur.options && cur.options.length)) $$('.ec-store__product-page .details-product-price__value').forEach(function (n) { Prices.set(n, fmtPrice(cur.price)); });
    },
    run: function () { if (Prices.busy) return; Prices.busy = true; try { Prices.fix(); } catch (e) { log('prices', e); } Prices.busy = false; },
    start: function () {
      Catalog.all().then(Prices.run).catch(function () {});
      new MutationObserver(function () { clearTimeout(Prices.t); Prices.t = setTimeout(Prices.run, 120); }).observe(D.body, { childList: true, subtree: true, characterData: true });
    }
  };

  /* Pirmos prekės nuotraukos: randame, kur nuotraukoje stovi medelis, ir jį sucentruojame / suvienodiname dydį.
     Medelio pikseliai nekeičiami – tik nuotraukos padėtis ir mastelis langelyje. Ne balto fono nuotraukoms fono nededame. */
  var Fit = {
    KEY: 'mb_fit_v2', cache: {}, pend: {}, raf: 0,
    /* iš anksto išmatuotos esamų prekių pirmos nuotraukos (nuotraukos id → [kraštinių santykis, x0, y0, x1, y1, baltas fonas]); naujas matuoja naršyklė */
    DATA: {"6504601531,6504601532,6504601533":[0.75,0.233,0.192,0.822,0.792,1],"6500902905,6500902906,6500902907":[1.225,0.008,0.0,0.958,0.959,1],"6500929728,6500929729,6500929730":[1.113,0.0,0.0,1.0,0.991,1],"6504083346,6504083347,6504083348":[1.0,0.075,0.017,0.958,0.983,1],"6504209310,6504209311,6504209312":[1.0,0.033,0.067,0.975,0.95,1],"6500929373,6500929374,6500929375":[0.665,0.287,0.108,0.713,0.85,1],"6504039078,6504039079,6504039080":[1.0,0.15,0.042,0.858,0.992,1],"6502694517,6502694518,6502694519":[0.706,0.129,0.258,0.847,0.983,1],"6500929558,6500929559,6500929560":[0.801,0.01,0.0,0.99,1.0,1],"6500949351,6500949352,6500949353":[0.666,0.0,0.0,0.988,1.0,1],"6500902874,6500902875,6500902876":[0.684,0.012,0.0,0.988,1.0,1],"6504527137,6504527138,6504527139":[1.0,0.175,0.058,0.742,0.975,1],"6500965262,6500965263,6500965264":[0.92,0.0,0.0,0.836,0.983,1],"6500877747,6500877748,6500877749":[1.0,0.208,0.092,0.85,0.933,1],"6500886691,6500886692,6500886693":[0.665,0.013,0.008,1.0,0.992,1],"6504456344,6504456345,6504456346":[1.0,0.092,0.058,0.875,0.975,1],"6504293316,6504293317,6504293318":[1.0,0.017,0.067,0.867,0.9,1],"6503903144,6503903145,6503903146":[0.5,0.0,0.0,1.0,1.0,1],"6504596436,6504596437,6504596438":[0.626,0.013,0.042,0.987,1.0,1],"6500927797,6500927798,6500927799":[0.757,0.022,0.0,1.0,1.0,1],"6504590689,6504590690,6504590691":[1.0,0.208,0.125,0.733,0.95,1],"6535000337,6535000338,6535000339":[1.0,0.075,0.25,0.925,0.817,1]},
    T: { card: { w: 0.84, h: 0.78, b: 0.95 }, main: { w: 0.86, h: 0.84, b: 0.94 } },
    SEL: [
      ['html:not(.mb-artcat) .grid-product:not(.mb-artcard):not(.grid-product--id-883310365) .grid-product__picture', 'card'],
      ['.mb-po__img img', 'card'], ['.mb-latest__img img', 'card'],
      ['html:not(.mb-gift) .details-gallery__main-image-wrapper img.details-gallery__photoswipe-index-0', 'main'],
      ['html:not(.mb-gift) .details-gallery__thumbs--preview .details-gallery__photoswipe-thumb-index-0 .details-gallery__thumb-img', 'main']
    ],
    key: function (u) { u = String(u || '').replace(/[?#].*$/, ''); var m = u.match(/\/(\d+)\.\w+$/); return m ? m[1] : u.replace(/^https?:\/\/[^/]+/, ''); },
    load: function () {
      try { Fit.cache = JSON.parse(localStorage.getItem(Fit.KEY) || '{}') || {}; } catch (e) { Fit.cache = {}; }
      Object.keys(Fit.DATA).forEach(function (ks) { var v = Fit.DATA[ks]; ks.split(',').forEach(function (k) { Fit.cache[k] = { a: v[0], b: [v[1], v[2], v[3], v[4]], wb: v[5] }; }); });
    },
    save: function () {
      try { var k = Object.keys(Fit.cache); if (k.length > 400) k.slice(0, k.length - 300).forEach(function (x) { delete Fit.cache[x]; }); localStorage.setItem(Fit.KEY, JSON.stringify(Fit.cache)); } catch (e) {}
    },
    measure: function (im) {
      var W = im.naturalWidth, Hh = im.naturalHeight; if (!W || !Hh) return null;
      var s = 120 / Math.max(W, Hh), w = Math.max(8, Math.round(W * s)), h = Math.max(8, Math.round(Hh * s));
      var c = D.createElement('canvas'); c.width = w; c.height = h;
      var x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
      var d = x.getImageData(0, 0, w, h).data, col = [], row = [], bOn = 0, bN = 0, i, X, Y, r, g, b, mn, mx, on;
      for (X = 0; X < w; X++) col[X] = 0; for (Y = 0; Y < h; Y++) row[Y] = 0;
      for (Y = 0; Y < h; Y++) for (X = 0; X < w; X++) {
        i = (Y * w + X) * 4; r = d[i]; g = d[i + 1]; b = d[i + 2];
        mn = Math.min(r, g, b); mx = Math.max(r, g, b); on = mn < 215 || mx - mn > 28;
        if (on) { col[X]++; row[Y]++; }
        if (Y === 0 || Y === h - 1 || X === 0 || X === w - 1) { bN++; if (on) bOn++; }
      }
      var x0 = 0, x1 = w - 1, y0 = 0, y1 = h - 1;
      while (x0 < w - 1 && col[x0] < 2) x0++; while (x1 > x0 && col[x1] < 2) x1--;
      while (y0 < h - 1 && row[y0] < 2) y0++; while (y1 > y0 && row[y1] < 2) y1--;
      var q = function (v) { return Math.round(v * 1000) / 1000; };
      return { a: q(W / Hh), b: [q(x0 / w), q(y0 / h), q((x1 + 1) / w), q((y1 + 1) / h)], wb: bOn / bN < 0.3 ? 1 : 0 };
    },
    analyse: function (url, cb) {
      var k = Fit.key(url); if (Fit.cache[k]) return cb(Fit.cache[k]);
      if (Fit.pend[k]) { Fit.pend[k].push(cb); return; }
      Fit.pend[k] = [cb];
      var done = function (r) { var l = Fit.pend[k] || []; delete Fit.pend[k]; if (r) { Fit.cache[k] = r; Fit.save(); } l.forEach(function (f) { try { f(r); } catch (e) {} }); };
      /* Ecwid'o CDN ne visada leidžia skaityti pikselius, todėl mažą (120 px) kopiją imame per wsrv.nl (vienąkart, rezultatas įsimenamas) */
      var im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = function () { var r = null; try { r = Fit.measure(im); } catch (e) { r = null; } done(r); };
      im.onerror = function () { done(null); };
      im.src = 'https://wsrv.nl/?url=' + encodeURIComponent(String(url).replace(/^https?:\/\//, '')) + '&w=120&h=120&output=jpg&bg=white';
    },
    url: function (el) {
      if (el.tagName === 'IMG') return el.currentSrc || el.src;
      var m = String(getComputedStyle(el).backgroundImage || '').match(/url\(["']?([^"')]+)["']?\)/); return m ? m[1] : '';
    },
    place: function (el, r, kind) {
      var box = el.getBoundingClientRect(), cw = box.width, ch = box.height; if (!cw || !ch) return false;
      var p = el.parentElement;
      if (!r.wb) { p.classList.add('mb-nwb'); el.style.setProperty('--mbs', '1'); el.style.setProperty('--mbx', '0%'); el.style.setProperty('--mby', '0%'); el.__mbFit = cw / ch; return true; }
      p.classList.remove('mb-nwb');
      var T = Fit.T[kind] || Fit.T.card, a = r.a || 1, rw, rh;
      if (a > cw / ch) { rw = cw; rh = cw / a; } else { rh = ch; rw = ch * a; }
      var L = (cw - rw) / 2, Tp = (ch - rh) / 2;
      var bx0 = L + r.b[0] * rw, bx1 = L + r.b[2] * rw, by0 = Tp + r.b[1] * rh, by1 = Tp + r.b[3] * rh;
      var bw = Math.max(1, bx1 - bx0), bh = Math.max(1, by1 - by0);
      var s = Math.max(0.3, Math.min(1.7, Math.min(T.w * cw / bw, T.h * ch / bh)));
      var dx = -s * ((bx0 + bx1) / 2 - cw / 2), dy = T.b * ch - ch / 2 - s * (by1 - ch / 2);
      el.style.setProperty('--mbx', (dx / cw * 100).toFixed(2) + '%');
      el.style.setProperty('--mby', (dy / ch * 100).toFixed(2) + '%');
      el.style.setProperty('--mbs', s.toFixed(3));
      el.__mbFit = cw / ch; return true;
    },
    show: function (el) { if (el.__mbWait) { clearTimeout(el.__mbWait); el.__mbWait = 0; } el.classList.remove('mb-fit-wait'); },
    one: function (el, kind) {
      var u = Fit.url(el); if (!u || /^data:/.test(u)) return;
      var k = Fit.key(u), box = el.getBoundingClientRect(); if (!box.width || !box.height) return;
      var asp = box.width / box.height;
      if (el.__mbKey === k && el.__mbFit && Math.abs(el.__mbFit - asp) < 0.02 && el.style.getPropertyValue('--mbs')) return;
      el.__mbKey = k; el.classList.add('mb-fit');
      var r = Fit.cache[k];
      if (r) { Fit.place(el, r, kind); Fit.show(el); return; }
      if (el.tagName === 'IMG' && !(el.complete && el.naturalWidth)) { el.__mbKey = ''; el.classList.add('mb-fit-wait'); return; }   /* lazy: palaukiame, kol užsikraus */
      if (!el.__mbWait) { el.classList.add('mb-fit-wait'); el.__mbWait = setTimeout(function () { el.__mbWait = 0; el.classList.remove('mb-fit-wait'); }, 1500); }
      Fit.analyse(u, function (res) { if (el.__mbKey !== k) return; if (res) Fit.place(el, res, kind); Fit.show(el); });
    },
    scan: function () {
      Fit.raf = 0;
      if (H.classList.contains('mb-pbg-off')) return;
      Fit.SEL.forEach(function (s) { $$(s[0]).forEach(function (el) { try { Fit.one(el, s[1]); } catch (e) {} }); });
    },
    later: function () { if (!Fit.raf) Fit.raf = requestAnimationFrame(Fit.scan); },
    start: function () {
      Fit.load(); H.classList.add('mb-fit-on');
      new MutationObserver(Fit.later).observe(D.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'srcset', 'style', 'class'] });
      D.addEventListener('load', function (e) { if (e.target && e.target.tagName === 'IMG') Fit.later(); }, true);
      window.addEventListener('resize', Fit.later);
      Fit.scan();
    }
  };

  /* Omnisend formos: svetainės šriftai (Omnisend leidžia tik savo šriftus: Georgia → Newsreader, Arial → Figtree) */
  var OsFonts = {
    raf: 0,
    run: function () {
      OsFonts.raf = 0;
      $$('#omnisend-forms-wrapper p, #omnisend-forms-wrapper input, #omnisend-forms-wrapper button, .mb-osform p, .mb-osform input, .mb-osform button').forEach(function (n) {
        if (n.__mbFont) return;
        var ff = getComputedStyle(n).fontFamily || '';
        if (/georgia/i.test(ff)) { n.style.setProperty('font-family', 'Newsreader, Georgia, serif', 'important'); n.style.setProperty('font-weight', '600', 'important'); n.style.setProperty('letter-spacing', '-0.01em', 'important'); }
        else { n.style.setProperty('font-family', 'Figtree, system-ui, sans-serif', 'important'); if (n.tagName === 'P' && /^[A-Z ]{6,40}$/.test((n.textContent || '').trim())) n.style.setProperty('letter-spacing', '0.18em', 'important'); }
        n.__mbFont = 1;
      });
    },
    start: function () { new MutationObserver(function () { if (!OsFonts.raf) OsFonts.raf = requestAnimationFrame(OsFonts.run); }).observe(D.body, { childList: true, subtree: true }); OsFonts.run(); }
  };


  /* ================= Bonsai Letter juosta (Care guides ir straipsniai), 1.0.24 =================
     Viena Omnisend forma: head kodas ją paruošia #mb-ospool, čia ji perkeliama ten, kur reikia
     (pradžios puslapio 09 sekcija arba ši juosta prieš footerį). */
  var Letter = {
    id: function () { return (C.omnisend && C.omnisend.letterFormId) || '6b22b01285d2aba3c07ce57a'; },
    nodes: function () { return $$('[id="omnisend-embedded-v2-' + Letter.id() + '"]'); },
    live: function () {
      var all = Letter.nodes();
      for (var i = 0; i < all.length; i++) if (all[i].querySelector('input, form, iframe')) return all[i];
      return all.filter(function (n) { return n.closest('#mb-ospool'); })[0] || null;
    },
    mount: function (slot) {
      var n = Letter.live(); if (!n || !slot || n === slot || slot.contains(n)) return !!(slot && slot.contains(n));
      slot.parentNode.replaceChild(n, slot); return true;
    },
    want: function () {
      var p = location.pathname.replace(/\/$/, '');
      return p === String(C.urls.careGuides || '/care-guides').replace(/\/$/, '') || H.classList.contains('mb-gp-on');
    },
    band: function () {
      var b = D.getElementById('mb-letterband'); if (b) return b;
      var L = C.letter || {};
      b = el('<section class="mb mb-sec mb-letterwrap mb-letterband" id="mb-letterband" aria-labelledby="mb-letterband-h" hidden><div class="mb-wrap"><div class="mb-lettercard"><div class="mb-lettercard__txt">' +
        '<span class="mb-eyebrow">' + esc(L.eyebrow || 'The Bonsai Letter') + '</span><h2 class="mb-h2" id="mb-letterband-h">' + esc(L.title || '15% off your first tree') + '</h2>' +
        '<p class="mb-lead">' + esc(L.text || 'Seasonal care notes and a first look at new one-of-a-kind trees. About one email a fortnight.') + '</p></div>' +
        '<div class="mb-lettercard__form"><div class="mb-osform mb-letterslot"></div></div></div></div></section>');
      var f = D.getElementById('mb-footer');
      if (f && f.parentNode) f.parentNode.insertBefore(b, f); else return null;
      return b;
    },
    sync: function () {
      /* pradžios puslapis: statinė 09 sekcija */
      var home = $$('.mb-lettercard__form .mb-osform').filter(function (n) { return !n.closest('#mb-letterband'); })[0];
      if (home && !home.querySelector('input, form, iframe')) Letter.mount(home);
      var b = D.getElementById('mb-letterband');
      if (!Letter.want()) { if (b) b.hidden = true; return; }
      b = b || Letter.band(); if (!b) return;
      b.hidden = false;
      var slot = $('.mb-letterslot', b);
      if (slot) Letter.mount(slot);
      var holder = $('.mb-lettercard__form', b);
      if (!b.__t0) b.__t0 = Date.now();
      var ok = holder && holder.querySelector('input, form, iframe');
      b.classList.toggle('mb-letterband--ready', !!ok);
      if (!ok && !b.__fb && Date.now() - b.__t0 > (C.follow && C.follow.waitMs || 10000)) {
        b.__fb = 1;
        holder.insertAdjacentHTML('beforeend', '<a class="mb-btn mb-letterband__fb" href="/#mb-letter-h">Get my code</a>');
      }
      if (!ok && !b.__fb && !b.__poll) { b.__poll = setTimeout(function () { b.__poll = 0; safe('letter', Letter.sync)(); }, 600); }
    }
  };

  var Keep = {
    t: 0, on: false,
    run: function () {
      Keep.t = 0;
      if (M.headerSearch !== false) safe('headerSearch', headerSearch)();
      safe('article', Art.ensure)();
      if (/\/pages\/|cookie-policy/.test(location.pathname)) safe('legalOther', legalOther)();
      safe('signin', SignIn.ensure)();
      safe('gridHead', GridHead.ensure)();
      safe('letter', Letter.sync)();
      if (/\/products\/search/.test(location.pathname)) safe('latinNote', latinNote)();
      if (/\/products\/search/.test(location.pathname)) $$('.ec-store option[value="relevance"]').forEach(function (o) { if (o.textContent !== 'Best match') o.textContent = 'Best match'; });
      safe('sticky', stickyCartState)();
      if (/\/products\/(cart|checkout)/.test(location.pathname)) safe('checkout', Co.ensure)();
      if (/\/products\/account/.test(location.pathname)) safe('account', Acc.ensure)();
    },
    fast: function () {
      if (/\/products\/(cart|checkout)/.test(location.pathname)) { safe('checkout', Co.ensure)(); if (H.classList.contains('mb-p-cart')) safe('cartPlus', CartPlus.paint)(); }
      if (/\/products\/account/.test(location.pathname)) safe('account', Acc.ensure)();
      Co.ready();
    },
    start: function () {
      if (Keep.on) return; Keep.on = true;
      new MutationObserver(function () {
        /* krepšelis, checkout, paskyra: mūsų elementai dedami tame pačiame kadre kaip Ecwid'o (be 250 ms tarpo – nieko nesimato persipiešiant) */
        if (!Keep.busy && /\/products\/(cart|checkout|account)/.test(location.pathname)) {
          var now = Date.now(); if (now - (Keep.fT || 0) > 100) { Keep.fT = now; Keep.fN = 0; }
          if (++Keep.fN <= 12) { Keep.busy = true; try { Keep.fast(); } finally { Keep.busy = false; } }   /* apsauga nuo amžino ciklo */
        }
        if (!Keep.t) Keep.t = setTimeout(Keep.run, 250);
      }).observe(D.body, { childList: true, subtree: true });
      Keep.run();
    }
  };

  /* ================= 1.0.27: išskleidžiami blokai (DUK, gidų klausimai, prekės skiltys, footeris telefone) atsidaro sklandžiai ================= */
  var Fold = {
    still: function () { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (x) { return false; } },
    ease: 'cubic-bezier(.2,.7,.2,1)',
    /* el – turinio blokas: atidarant auga nuo 0 iki savo aukščio, uždarant – atvirkščiai */
    slide: function (el, open, done) {
      if (!el.animate || Fold.still()) { if (done) done(); return; }
      if (el._mbA) el._mbA.cancel();
      var h = el.scrollHeight, a = el.animate(open ? [{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }] : [{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: open ? 280 : 220, easing: Fold.ease, fill: open ? 'none' : 'forwards' });
      el.style.overflow = 'hidden'; el._mbA = a;
      a.onfinish = function () { el._mbA = null; if (done) done(); el.style.overflow = ''; if (!open) a.cancel(); };
      a.oncancel = function () { el._mbA = null; el.style.overflow = ''; };
    },
    details: function (d, s) {
      var wasClosing = !!(d._mbA && d._mbClosing);
      if (d._mbA) { d._mbA.cancel(); d._mbA = null; }
      var cs = getComputedStyle(d), opening = wasClosing || !d.open, start = d.getBoundingClientRect().height, end;
      d._mbClosing = !opening;
      var closedH = function () { return s.getBoundingClientRect().bottom - d.getBoundingClientRect().top + (parseFloat(getComputedStyle(s).marginBottom) || 0) + (parseFloat(cs.paddingBottom) || 0) + (parseFloat(cs.borderBottomWidth) || 0); };
      if (opening) { d.open = true; end = d.getBoundingClientRect().height; start = closedH(); } else end = closedH();
      d.style.overflow = 'hidden';
      var a = d.animate({ height: [start + 'px', end + 'px'] }, { duration: opening ? 300 : 240, easing: Fold.ease, fill: opening ? 'none' : 'forwards' });
      d._mbA = a;
      if (opening) $$(':scope > :not(summary)', d).forEach(function (c) { if (c.animate) c.animate([{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: Fold.ease }); });
      a.onfinish = function () { d._mbA = null; if (!opening) { d.open = false; a.cancel(); } d.style.overflow = ''; };
      a.oncancel = function () { d.style.overflow = ''; };
    },
    init: function () {
      D.addEventListener('click', function (e) {
        var s = e.target.closest && e.target.closest('summary'); if (!s || e.defaultPrevented) return;
        var d = s.parentElement; if (!d || d.tagName !== 'DETAILS' || !d.closest('.mb, .mb-gp, .mb-footer')) return;
        if (!d.animate || Fold.still()) return;
        e.preventDefault(); Fold.details(d, s);
      });
    }
  };
  safe('fold', Fold.init)();

  /* ================= 1.0.27: ankstyvos puslapio klasės pagal adresą =================
     Kad pirmo įkėlimo metu nesušmėžuotų Ecwid'o „žalias“ vaizdas (filtrų juosta, £0.00 kainos gidams, kitas rūšies antraštės užrašas),
     kol dar laukiama kategorijų ir gidų duomenų iš API. Vėliau categoryPage()/articlesOnPage() tai patvirtina arba pataiso. */
  var spWaitT = 0;
  function spWaitEnd() { clearTimeout(spWaitT); H.classList.remove('mb-sp-wait', 'mb-srch-wait'); }
  function presetFromPath(type) {
    var base = String(C.storeBase || '/products').replace(/\/+$/, ''), p = location.pathname.replace(/\/+$/, '');
    if (p === base && (!type || type === 'CATEGORY')) { H.classList.add('mb-hide-subcats'); return; } /* katalogo pradžia: Ecwid plytelės nesušmėžuoja (vėliau – mygtukai „Browse“) */
    if (p.indexOf(base + '/') !== 0) return;
    var slug = decodeURIComponent(p.slice(base.length + 1)); if (!slug || slug.indexOf('/') > -1) return;
    /* paieška (tiesioginis atidarymas): kol neįdėta mūsų antraštė, Ecwid'o rezultatai nematomi – kitaip jie po sekundės nušoka žemyn */
    if (slug === 'search' && (!type || (type === 'SEARCH' && H.classList.contains('mb-srch-wait')))) { H.classList.add('mb-srch-wait'); clearTimeout(spWaitT); spWaitT = setTimeout(spWaitEnd, 3500); return; }
    var cats = C.categories || {}, isCat = !type || type === 'CATEGORY', isProd = !type || type === 'PRODUCT';
    if (isCat && slug === cats.careGuides) H.classList.add('mb-artcat');
    if (isProd && (C.guides || {})[slug]) H.classList.add('mb-article');
    var sp = isCat ? (C.species || []).filter(function (s) { return s.category === slug; })[0] : null;
    if (sp && sp.categoryId !== 0) {
      H.classList.add('mb-cat-species', 'mb-cat-treecat', 'mb-sp-wait');
      clearTimeout(spWaitT); spWaitT = setTimeout(spWaitEnd, 3500);
      var ey = [sp.latin, sp.where === 'both' ? 'indoor or outdoor' : sp.where].filter(Boolean).join(' · ').replace(/["\\]/g, '');
      var st = D.getElementById('mb-pre-eyebrow') || D.head.appendChild(D.createElement('style')); st.id = 'mb-pre-eyebrow';
      st.textContent = 'html:root.mb-cat-species .ec-size .ec-wrapper .ec-store__category-page .ec-page-title::before{content:"' + ey + '" !important}';
    } else {
      var st0 = D.getElementById('mb-pre-eyebrow'); if (st0) st0.remove();
      if (isCat && [cats.bonsaiTrees, cats.indoor, cats.outdoor, cats.beginners, cats.specimen].indexOf(slug) > -1) H.classList.add('mb-cat-treecat');
    }
  }
  safe('preset', presetFromPath)();

  /* ================= router ================= */
  var ecwidQueue = [];
  function onEcwid(fn) { if (window.Ecwid && Ecwid.OnAPILoaded) Ecwid.OnAPILoaded.add(fn); else ecwidQueue.push(fn); }
  function route(page) {
    log('page', page);
    clearDyn(); Sticky.destroy(); closeSheet(); CartPlus.stop(); window.__mbProduct = null; GridHead.reset(); SignIn.done = false; $$('.mb-gp, .mb-gp__more, .mb-signin, .mb-legal__other').forEach(function (n) { n.remove(); }); H.classList.remove('mb-gp-on', 'mb-signin-on', 'mb-finder-res', 'mb-oc-on', 'mb-acc-in', 'mb-acc-si', 'mb-cat-species', 'mb-cat-treecat', 'mb-hide-subcats'); Co.total = null; $$('.mb-oc').forEach(function (n) { n.remove(); });
    var type = page && page.type;
    safe('titles', Titles.page)(); setTimeout(safe('titles', Titles.page), 300);
    if (M.consent) safe('consentMode', function () { Consent.mode(); })();
    var hadSrchWait = H.classList.contains('mb-srch-wait'); spWaitEnd(); if (hadSrchWait && type === 'SEARCH') H.classList.add('mb-srch-wait'); safe('preset', presetFromPath)(type);
    if (!/^(CART|CHECKOUT_|ORDER_CONFIRMATION)/.test(type || '')) { H.classList.remove('mb-co-ready'); Co.unlockH(); }
    if (type === 'CART') Co.unlockH();
    if (type !== 'ORDER_CONFIRMATION') Co.placing(false);
    H.className = H.className.replace(/\bmb-load-product\b|\bmb-finder-res\b|\bmb-p-[a-z_]+\b|\bmb-pd(-[a-z]+)?\b|\bmb-gift\b|\bmb-srch(-[a-z]+)?\b/g, '').replace(/\s+/g, ' ').trim(); if (type) H.classList.add('mb-p-' + String(type).toLowerCase());
    if (M.gridCards !== false && (type === 'CATEGORY' || type === 'SEARCH' || type === 'PRODUCT' || type === 'CART')) catsReady.then(function () { safe('grid', Grid.watch)(); });
    catsReady.then(function () {
      var a = M.articles ? safe('articles', articlesOnPage)(page) : null;
      return (a && a.then) ? a : [];
    }).then(function () {
      if (M.tracking) safe('tracking', Track.page)(page);
      if (type === 'PRODUCT' && M.product) safe('product', productPage)(page);
      if (type === 'SEARCH' && M.searchPage) safe('searchPage', searchPage)(page);
      if (type === 'SEARCH') setTimeout(spWaitEnd, 60);
      if (type === 'CATEGORY' && M.category) safe('category', categoryPage)(page);
      if (type === 'CART' && M.cartCheck) safe('cartCheck', cartCheck)();
      if (type === 'CART' && M.cartPlus !== false) safe('cartPlus', CartPlus.start)();
      if (/legal|terms|privacy|returns|shipping|about/i.test(String(type || '')) || /\/pages\//.test(location.pathname)) { safe('legalTitle', legalTitle)(); setTimeout(safe('legalTitle', legalTitle), 1200); }
      if (type === 'CART' && M.recent) safe('recent', function () { var t = first(C.selectors.cartTop); if (t) Recent.render(0, t.parentNode); })();
      if (/^(ACCOUNT_ROOT|ACCOUNT_SUBSCRIPTION|FAVORITES)$/.test(type || '') && M.account) safe('account', accountPage)();
      setTimeout(Keep.run, 300); setTimeout(Keep.run, 1500);
      if (type === 'CATEGORY') { setTimeout(safe('followHero', FollowHero.place), 400); setTimeout(safe('followHero', FollowHero.place), 1600); }
      if (type === 'FAVORITES' && C.favorites !== true) location.replace((C.storeBase || '/products') + '/account');
    });
  }

  function start() {
    safe('titles', Titles.start)();
    if (M.consent) safe('consent', function () { Consent.init(); })();
    if (M.footer) safe('footer', buildFooter)();
    if (M.megaMenu) catsReady.then(function () { safe('megaMenu', buildMega)(); setTimeout(safe('megaMenu', buildMega), 1500); });
    if (M.search) safe('search', function () { Search.init(); })();
    if (M.mobileMenu !== false) safe('mobileMenu', MM.init)();
    safe('faqNav', faqNav)(); setTimeout(safe('faqNav', faqNav), 1500);
    safe('tally', tallyEmbed)(); setTimeout(safe('tally', tallyEmbed), 1500);
    if (document.querySelector('.section__contact-us')) {
      [0, 800, 2000, 4000].forEach(function (t) { setTimeout(safe('contactForm', contactForm), t); });
      var cfRaf = 0, cfObs = new MutationObserver(function () { if (!cfRaf) cfRaf = requestAnimationFrame(function () { cfRaf = 0; safe('contactForm', contactForm)(); }); });
      cfObs.observe(document.querySelector('.section__contact-us').parentNode, { childList: true, subtree: true, characterData: true });
    }
    if (/\/pages\//.test(location.pathname)) { safe('legalTitle', legalTitle)(); setTimeout(safe('legalTitle', legalTitle), 1500); setTimeout(safe('legalTitle', legalTitle), 4000); }
    if (M.headerSearch !== false) { safe('headerSearch', headerSearch)(); setTimeout(safe('headerSearch', headerSearch), 1500); }
    if (M.latest !== false) catsReady.then(function () { safe('latest', latestTrees)(); setTimeout(safe('latest', latestTrees), 1500); });
    if (M.tracking) safe('tracking', function () { Track.init(); })();
    if (M.finder) { safe('finder', finderInit)(); setTimeout(safe('finder', finderInit), 1500); }
    if (M.follow) { safe('followPage', followPage)(); }
    safe('keep', Keep.start)();
    if (C.pricesAsEntered !== false) safe('prices', Prices.start)();
    if (C.productFit !== false) safe('fit', Fit.start)();
    safe('osFonts', OsFonts.start)();
    /* Favorites (Ecwid „Favorites“) išjungta: širdelės paslėptos CSS'e, puslapis nukreipiamas į paskyrą */
    if (C.favorites === true) H.classList.add('mb-fav-on');
    else if (/\/products\/account\/favorites/.test(location.pathname)) location.replace((C.storeBase || '/products') + '/account');
    if (/^\/products\/[^/]+\/?$/.test(location.pathname) && !/^\/products\/(cart|search|account|checkout|pages)/.test(location.pathname)) Catalog.all().then(function (items) {
      var here = location.pathname.replace(/\/$/, '');
      if (items.some(function (x) { return String(x.url || '').replace(/^https?:\/\/[^/]+/, '').split('?')[0].replace(/\/$/, '') === here; }) && !$('.ec-store')) H.classList.add('mb-load-product');
    }).catch(function () {});
    setTimeout(function () { H.classList.add('mb-gready'); }, 7000);
    onEcwid(safe('drawer', Drawer.init));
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
  window.MyBonsai = { consentSettings: function () { Consent.settings(); }, ask: function () { askSheet(window.__mbProduct); }, categories: function () { return catsReady; }, version: '1.0.33' };
})();
