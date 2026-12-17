/**
 * MyBonsai – rūšių laiškų skaičiuoklė (GitHub Actions, kartą per dieną).
 *
 * Kas ketvirtadienį 11:00 UK laiku patikrina, 12:00 UK laiku išsiunčia.
 * Kiekvienam sekėjui (Omnisend žyma follows-<rūšis>, subscribed) suskaičiuoja naujus, dar neparduotus
 * medžius jo rūšyse nuo jo paskutinio laiško. Jei jų >= min_trees (3) ir praėjo >= min_days_between (60) dienų –
 * siunčia Omnisend įvykį „species alert“ su iki 5 naujausių medžių (t1_…t5_). Laišką išsiunčia Omnisend
 * automatizacija „Nauji sekamos rūšies medžiai“ (pagal trees_shown parenka laišką su 1–5 medžiais).
 * TEST_EMAIL: vienas bandomasis laiškas tam adresui (prenumeruojamas, gauna 3 naujausius medžius), sekėjai neliečiami.
 *
 * SAUGIKLIS: kol DRY_RUN nėra „false“, niekas nesiunčiama – žurnale tik parašoma, kam ir kiek būtų siųsta.
 * Reikia Node 20+. Aplinkos kintamieji: OMNISEND_API_KEY, ECWID_STORE_ID, ECWID_PUBLIC_TOKEN, DRY_RUN.
 */
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const cfg = JSON.parse(await readFile(new URL('./digest-config.json', import.meta.url), 'utf8'));
const env = process.env;
const DRY = String(env.DRY_RUN ?? 'true').toLowerCase() !== 'false';
const TEST = String(env.TEST_EMAIL || '').trim().toLowerCase();
const SCHED = String(env.SCHEDULED || '').toLowerCase() === 'true';
const OMNI = env.OMNISEND_BASE || 'https://api.omnisend.com';
const ECWID = env.ECWID_BASE || 'https://app.ecwid.com/api/v3/';
for (const k of ['OMNISEND_API_KEY', 'ECWID_STORE_ID', 'ECWID_PUBLIC_TOKEN']) {
  if (!env[k]) { console.error(`Missing secret ${k} (GitHub → Settings → Secrets and variables → Actions)`); process.exit(1); }
}
const now = Math.floor(Date.now() / 1000);
const DAY = 86400;
const short = (email) => createHash('sha256').update(email).digest('hex').slice(0, 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* Weekly slot in UK time (Europe/London handles GMT/BST): check at check_hour, send at send_hour */
const S = { weekday: 'Thu', check_hour: 11, send_hour: 12, timezone: 'Europe/London', ...(cfg.schedule || {}) };
const local = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: S.timezone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { wd: p.weekday, h: +p.hour, m: +p.minute, text: `${p.weekday} ${p.hour}:${p.minute}` };
};
if (SCHED) {
  const t = local();
  if (t.wd !== S.weekday || t.h < S.check_hour || t.h > S.send_hour + 2) { console.log(`UK time ${t.text}: not the weekly slot (${S.weekday} ${S.check_hour}:00), nothing to do.`); process.exit(0); }
  console.log(`UK time ${t.text}: weekly check, emails go out at ${S.send_hour}:00 UK time.`);
}
async function waitForSendHour() {
  for (;;) { const t = local(); if (t.h >= S.send_hour) return; await sleep(Math.min(60000, ((S.send_hour - t.h) * 60 - t.m) * 60000)); }
}

async function http(method, url, headers = {}, body) {
  for (let attempt = 0; attempt < 3; attempt++) {
    let res;
    try {
      res = await fetch(url, { method, headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(25000) });
    } catch (e) { if (attempt === 2) return { status: 0, json: { error: String(e) } }; await sleep(2000 * (attempt + 1)); continue; }
    const text = await res.text();
    let json; try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text.slice(0, 300) }; }
    if (res.status !== 429 && res.status < 500) return { status: res.status, json };
    await sleep(2000 + attempt * 3000);
  }
  return { status: 0, json: {} };
}
const omni = (method, path, body, query) => http(method, OMNI + path + (query ? '?' + new URLSearchParams(query) : ''),
  { Authorization: `Omnisend-API-Key ${env.OMNISEND_API_KEY}`, 'Omnisend-Version': cfg.omnisend_version }, body);
const ecwid = (path, query) => http('GET', `${ECWID}${env.ECWID_STORE_ID}/${path}?${new URLSearchParams(query)}`, { Authorization: `Bearer ${env.ECWID_PUBLIC_TOKEN}` });

const emailOf = (c) => (c.email || (c.identifiers || []).find((i) => i.type === 'email')?.id || '').toLowerCase();
const statusOf = (c) => c.status || (c.identifiers || []).find((i) => i.type === 'email')?.channels?.email?.status || 'nonSubscribed';
const attr = (p, name) => ((p.attributes || []).find((a) => (a.name || '').toLowerCase() === name.toLowerCase())?.value || '');
const ts = (v) => { const t = v ? Date.parse(v) : NaN; return Number.isFinite(t) ? Math.floor(t / 1000) : null; };

console.log(`--- start ${DRY ? '(DRY RUN – nothing is sent)' : '(LIVE)'}`);

/* 1. Followers from Omnisend tags */
const followers = new Map();
for (const slug of (TEST ? [] : Object.keys(cfg.species))) {
  let after = null, pages = 0;
  do {
    const q = { tag: cfg.tag_prefix + slug, limit: '250' }; if (after) q.after = after;
    const { status, json } = await omni('GET', '/api/contacts', null, q);
    if (status !== 200) { console.log(`Omnisend contacts error ${status} for ${slug}: ${JSON.stringify(json).slice(0, 300)}`); break; }
    for (const c of json.contacts || json.data || []) {
      const email = emailOf(c);
      if (!email || statusOf(c) !== 'subscribed') continue;
      const cp = c.customProperties || {};
      if (!followers.has(email)) followers.set(email, { species: [], last: ts(cp.species_alert_last), since: ts(c.createdAt) });
      followers.get(email).species.push(slug);
    }
    const p = json.paging || {};
    after = (p.hasMore || p.next) ? (p.cursors?.after || null) : null;
  } while (after && ++pages < 200);
}
console.log(`Followers: ${followers.size}`);
if (!followers.size && !TEST) { console.log('--- end'); process.exit(0); }

/* 2. New in-stock trees from Ecwid (category ID found by its slug) */
let treesCat = 0;
let liveSlugs = null; // įjungtų kategorijų adresai: į išjungtą rūšies kategoriją laiške nenukreipiame
if (cfg.bonsai_trees_category_slug) {
  const { status, json } = await ecwid('categories', { limit: '100', responseFields: 'items(id,url,customSlug)' });
  if (status === 200) {
    const slugOf = (c) => c.customSlug || String(c.url || '').split('?')[0].replace(/\/$/, '').split('/').pop();
    liveSlugs = new Set((json.items || []).map(slugOf));
    const hit = (json.items || []).find((c) => slugOf(c) === cfg.bonsai_trees_category_slug);
    treesCat = hit ? hit.id : 0;
  }
  console.log(`Category ${cfg.bonsai_trees_category_slug}: ${treesCat || 'not found – using all products'}`);
}
const valueToSlug = Object.fromEntries(Object.entries(cfg.species).map(([s, v]) => [v.value.toLowerCase(), s]));
const trees = [];
for (let offset = 0, count = 100; count === 100 && offset < 2000; offset += count) {
  const q = { createdFrom: String(now - (cfg.lookback_days || 180) * DAY), enabled: 'true', inStock: 'true', limit: '100', offset: String(offset), sortBy: 'ADDED_TIME_DESC',
    responseFields: 'total,count,items(id,name,url,price,defaultDisplayedPriceFormatted,inStock,quantity,unlimited,thumbnailUrl,hdThumbnailUrl,imageUrl,createTimestamp,attributes(name,value))' };
  if (treesCat) { q.category = String(treesCat); q.includeProductsFromSubcategories = 'true'; }
  const { status, json } = await ecwid('products', q);
  if (status !== 200) { console.log(`Ecwid error ${status}: ${JSON.stringify(json).slice(0, 300)}`); break; }
  const items = json.items || []; count = items.length;
  for (const p of items) {
    if (p.quantity != null && !p.unlimited && p.quantity < 1) continue;
    const slug = valueToSlug[attr(p, cfg.attributes.species).toLowerCase()];
    if (!slug) continue;
    const age = attr(p, cfg.attributes.age), height = attr(p, cfg.attributes.height), type = attr(p, cfg.attributes.tree_type);
    trees.push({ slug, created: p.createTimestamp || 0, name: p.name, url: p.url || '', image: p.hdThumbnailUrl || p.imageUrl || p.thumbnailUrl || '',
      price: p.defaultDisplayedPriceFormatted || `£${Number(p.price || 0).toFixed(2)}`, species: cfg.species[slug].value,
      latin: attr(p, cfg.attributes.latin), meta: [age && `Approx. ${age}`, height, type].filter(Boolean).join(' · ') });
  }
}
console.log(`New in-stock trees (last ${cfg.lookback_days || 180} days): ${trees.length}`);

/* Įvykis: iki max_trees_in_email medžių plokščiomis savybėmis t1_…t5_ (Omnisend laiškas jas įdeda į korteles) */
function buildEvent(email, followed, mine) {
  const n = mine.length, show = mine.slice(0, cfg.max_trees_in_email);
  const inMail = [...new Set(mine.map((t) => t.slug))];
  const names = inMail.map((s) => cfg.species[s].value);
  const one = names.length === 1 ? names[0] : '';
  const lc = (x) => x.charAt(0).toLowerCase() + x.slice(1);
  const headline = n === 1 ? (one ? `A new ${lc(one)} tree has arrived` : 'A new tree has arrived') : (one ? `${n} new ${lc(one)} trees have arrived` : `${n} new trees in the species you follow`);
  const more = n - show.length;
  const liveCat = inMail.length === 1 && (!liveSlugs || liveSlugs.has(cfg.species[inMail[0]].url.split('/').pop()));
  const props = {
    tree_count: n, trees_shown: show.length, more_count: more,
    more_line: more > 0 ? `And ${more} more new ${more === 1 ? 'tree' : 'trees'} on the site.` : '',
    species_names: names.join(', '),
    followed_species_names: followed.map((s) => cfg.species[s] ? cfg.species[s].value : s).join(', '),
    species_headline: headline,
    subject_line: n === 1 ? `New at MyBonsai: ${show[0].name}` : (one ? `${n} new ${lc(one)} trees at MyBonsai` : `${n} new trees in the species you follow`),
    preheader: show.map((t) => t.name).slice(0, 2).join(' · ') + (n > 2 ? ` and ${n - 2} more` : '') + '. Each one checked by a bonsai keeper.',
    see_all_url: cfg.site_url + (liveCat ? cfg.species[inMail[0]].url : '/products/bonsai-trees'),
    trees: show.map(({ name, url, image, price, species, latin, meta }) => ({ name, url, image, price, species, latin, meta })),
  };
  show.forEach((t, i) => { const k = 't' + (i + 1) + '_'; props[k + 'name'] = t.name; props[k + 'url'] = t.url; props[k + 'image'] = t.image; props[k + 'price'] = t.price; props[k + 'meta'] = t.meta || [t.latin, t.species].filter(Boolean).join(' · '); });
  return { eventName: cfg.event_name, origin: 'api', contact: { email }, properties: props };
}

/* Bandomasis laiškas (TEST_EMAIL): adresas prenumeruojamas, gauna iki 3 naujausių medžių; sekėjų laiškai nesiunčiami */
if (TEST) {
  const pick = trees.slice().sort((a, b) => b.created - a.created).slice(0, 3);
  if (!pick.length) { console.log('TEST: no in-stock trees found'); process.exit(1); }
  const event = buildEvent(TEST, [...new Set(pick.map((t) => t.slug))], pick);
  console.log(`TEST event for ${short(TEST)}: ${pick.length} trees – ${event.properties.subject_line}`);
  if (DRY) { console.log(JSON.stringify(event.properties, null, 1)); console.log('--- end (dry run, nothing sent)'); process.exit(0); }
  const c = await omni('POST', '/api/contacts', { identifiers: [{ type: 'email', id: TEST, channels: { email: { status: 'subscribed', statusDate: new Date().toISOString() } } }], tags: ['test: species alert'] });
  console.log(`contact: ${c.status}`);
  const r = await omni('POST', '/api/events', event);
  console.log(`event: ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
  process.exit(r.status >= 200 && r.status < 300 ? 0 : 1);
}

/* 3. Per follower: enough trees collected? */
let sent = 0, waiting = 0, failed = 0;
const queue = [];
for (const [email, f] of followers) {
  if (f.last && now - f.last < cfg.min_days_between * DAY) continue;
  const since = f.last || Math.max(f.since || 0, now - cfg.first_lookback_days * DAY);
  const mine = trees.filter((t) => f.species.includes(t.slug) && t.created > since).sort((a, b) => b.created - a.created);
  const n = mine.length;
  const fallback = cfg.fallback_weeks > 0 && n > 0 && now - since >= cfg.fallback_weeks * 7 * DAY;
  if (n < cfg.min_trees && !fallback) { if (n) waiting++; continue; }
  queue.push({ email, n, event: buildEvent(email, f.species, mine) });
}
console.log(`To send: ${queue.length}`);

/* 4. Send (scheduled runs wait until the send hour) */
if (queue.length && SCHED && !DRY) { await waitForSendHour(); console.log(`UK time ${local().text}: sending.`); }
for (const { email, n, event } of queue) {
  if (DRY) { console.log(`WOULD SEND to ${short(email)}: ${n} trees (${event.properties.species_names})`); sent++; continue; }
  const r = await omni('POST', '/api/events', event);
  if (r.status >= 200 && r.status < 300) {
    await omni('POST', '/api/contacts', { identifiers: [{ type: 'email', id: email }], customProperties: { species_alert_last: new Date().toISOString() } });
    console.log(`SENT to ${short(email)}: ${n} trees`); sent++;
  } else { console.log(`FAILED for ${short(email)}: ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`); failed++; }
  await sleep(200);
}
console.log(`Done. ${DRY ? 'Would send' : 'Sent'}: ${sent} · still collecting (<${cfg.min_trees} trees): ${waiting} · failed: ${failed}`);
console.log('--- end');
if (failed) process.exit(1);
