{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const egp = n => `${n} ج.م`;
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const ITEMS = {}, CAT = {};
MENU.forEach(c => c.items.forEach(i => { ITEMS[i.id] = i; CAT[i.id] = c; }));

// ---------- الوقت بتوقيت القاهرة ----------
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const clock12 = t => { if (t === '12:00') return '12 الظهر'; if (t === '00:00') return '12 بالليل'; const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'صباحًا' : 'مساءً'}`; };
function cairo(at = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit' }).formatToParts(at).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), min: +p.hour * 60 + +p.minute };
}
// بعد نص الليل وقبل القفل، لسه بنحسب يوم الشغل اللي بدأ امبارح.
function business() {
  const now = cairo(), late = mins(SHOP.close) < mins(SHOP.open) && now.min < mins(SHOP.close);
  return late ? { ...cairo(new Date(Date.now() - 864e5)), min: now.min } : now;
}
const isOpen = () => { const m = cairo().min, o = mins(SHOP.open), c = mins(SHOP.close); return c > o ? m >= o && m < c : m >= o || m < c; };

// ---------- العروض والأسعار ----------
const live = o => { const b = business(); return o.days.includes(b.day) && (!o.from || b.date >= o.from) && (!o.to || b.date <= o.to); };
const base = (item, size) => Array.isArray(item.price) ? item.price[size ?? 0] : item.price;
function price(item, size) {
  const full = base(item, size);
  let now = full;
  for (const o of OFFERS) if (live(o) && o.cat === CAT[item.id].id) {
    if (o.type === 'percent') now = Math.min(now, Math.round(full * (1 - o.percent / 100)));
    if (o.type === 'size' && size === o.pay) now = Math.min(now, base(item, o.as));
  }
  return { full, now };
}
const comboFull = o => o.parts.reduce((s, [id, size, n]) => s + base(ITEMS[id], size) * n, 0);

// ---------- السلة ----------
const KEY = 'oplus-order:' + SHOP.name;
let S = { cart: [], form: {} };
let sent = '';
const FIELDS = ['name', 'tel', 'zone', 'addr', 'note'];
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const valid = l => l.combo ? OFFERS.some(o => o.id === l.combo && live(o)) : ITEMS[l.id] && !ITEMS[l.id].off;
function unit(l) {
  if (l.combo) return OFFERS.find(o => o.id === l.combo).price;
  return price(ITEMS[l.id], l.size).now + l.extras.reduce((s, e) => s + EXTRAS.find(x => x.id === e).price, 0);
}
function title(l) {
  if (l.combo) return 'عرض ' + OFFERS.find(o => o.id === l.combo).name;
  return ITEMS[l.id].name + (l.size != null ? ` ${SIZES[l.size]}` : '');
}
const detail = l => l.combo ? OFFERS.find(o => o.id === l.combo).about : [...l.extras.map(e => EXTRAS.find(x => x.id === e).name), l.note].filter(Boolean).join('، ');
const same = (a, b) => a.combo === b.combo && a.id === b.id && a.size === b.size && a.note === b.note && String(a.extras) === String(b.extras);
function add(l) {
  const old = S.cart.find(x => same(x, l));
  if (old) old.n = Math.min(50, old.n + l.n); else S.cart.push(l);
  sent = ''; draw();
}
function totals() {
  const food = S.cart.reduce((s, l) => s + unit(l) * l.n, 0);
  const how = document.querySelector('[name=how]:checked').value;
  const zone = SHOP.zones.find(z => z.id === $('zone').value);
  const fee = how === 'd' && zone ? zone.fee : 0;
  return { food, how, zone, fee, all: food + fee };
}

// ---------- رسم البيتزا ----------
const SPOTS = [[0, -8], [-34, -34], [36, -30], [-48, 10], [48, 14], [-18, 42], [24, 44], [4, -56], [-6, 20], [20, 4]];
const TOP = {
  pepperoni: '<circle r="12" fill="#a81510"/><circle r="9.5" cx="-1" cy="-1" fill="#d3372b"/>',
  sausage: '<circle r="9" fill="#6b2a17"/><circle r="6.5" cx="-1" cy="-1" fill="#93432a"/>',
  chicken: '<path d="M-11-4Q-4-13 8-8Q14 2 5 9Q-9 11-11-4Z" fill="#b8641f"/><path d="M-9-4Q-3-11 6-7Q8-2 0 1Q-8 3-9-4Z" fill="#e69a4a"/>',
  shrimp: '<path d="M-10 4A11 11 0 1 1 8 8" fill="none" stroke="#d95a3c" stroke-width="8" stroke-linecap="round"/><path d="M-10 4A11 11 0 1 1 8 8" fill="none" stroke="#ff9d7c" stroke-width="4" stroke-linecap="round"/>',
  olive: '<circle r="5.5" fill="none" stroke="#2c2435" stroke-width="4"/>',
  pepper: '<path d="M-11 3Q0-12 11 3" fill="none" stroke="#2f8a3b" stroke-width="5" stroke-linecap="round"/>',
  basil: '<path d="M-14 0Q0-13 14 0Q0 13-14 0Z" fill="#1c7a3c"/><path d="M-12 0H11" stroke="#7cc47d" stroke-width="1.5"/>'
};
function pizza(top, slice) {
  const body = `<circle r="96" fill="#b8631d"/><circle r="93" cx="-1.5" cy="-1.5" fill="#e8a14a"/><circle r="80" fill="#c43a1b"/><circle r="76" fill="#ffd36b"/><path d="M-60-30Q-30-66 14-58Q-20-46-40-10Q-58 0-60-30Z" fill="#ffe7a3"/><path d="M10 50Q44 40 56 6Q66 40 34 60Q14 66 10 50Z" fill="#f5b544"/>` +
    SPOTS.map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 47})">${TOP[top[i % top.length]]}</g>`).join('');
  if (!slice) return `<svg viewBox="-100 -100 200 200" aria-hidden="true"><ellipse cx="4" cy="6" rx="95" ry="93" fill="#0002"/>${body}</svg>`;
  const wedge = 'M0 0L-140-58L-140 58Z';
  return `<svg viewBox="-128 -104 232 212" aria-hidden="true"><defs><clipPath id="w1"><path d="${wedge}"/></clipPath><clipPath id="w2"><path d="M0 0L-140-58V-140H140V140H-140V58Z"/></clipPath></defs><ellipse cx="7" cy="10" rx="97" ry="95" fill="#8f0f0a"/><g clip-path="url(#w2)">${body}</g><g transform="translate(-23 0)"><g clip-path="url(#w1)"><g>${body}</g></g></g></svg>`;
}

// ---------- الصفحة ----------
function tag(item, size) {
  const p = price(item, size);
  return `<b>${p.now}</b> <small>ج.م</small>${p.now < p.full ? `<s>${p.full}</s>` : ''}`;
}
function drawMenu() {
  $('nav').innerHTML = MENU.map(c => `<a href="#${c.id}">${c.name}</a>`).join('');
  $('menu').innerHTML = MENU.map(c => `<section class="cat" id="${c.id}"><h2>${c.name}</h2><div class="${c.id === 'pizza' ? 'pz' : 'ls'}">${c.items.map(i => {
    const sized = Array.isArray(i.price);
    const cut = (sized ? SIZES.map((_, s) => s) : [null]).map(s => price(i, s)).some(p => p.now < p.full);
    const btn = `<button class="${i.off ? 'line' : 'go'}" data-pick="${i.id}" ${i.off ? 'disabled' : ''}>${i.off ? 'خلص النهارده' : 'أضف'}</button>`;
    const money = `<div class="price">${sized ? 'من ' : ''}${tag(i, sized ? 0 : null)}</div>`;
    const text = `<div class="d"><h3>${i.name}</h3><p>${i.about}</p>${cut ? '<span class="badge">في عرض النهارده</span>' : ''}</div>`;
    return `<article class="it ${i.off ? 'off' : ''}">${text}${i.top ? pizza(i.top) : ''}${money}${btn}</article>`;
  }).join('')}</div></section>`).join('');
}
function drawOffer() {
  const today = business().day, o = OFFERS.find(live);
  const week = `<ul class="week" aria-label="عروض الأسبوع">${OFFERS.map(x => `<li class="${x === o ? 'now' : ''}">${x.days.map(d => DAYS[d]).join(' و')}: ${x.name}</li>`).join('')}</ul>`;
  if (!o) { $('offer').innerHTML = `<div class="t"><h2>عروض الأسبوع</h2></div>${week}`; return; }
  const money = o.type === 'combo' ? `<div class="price"><b>${o.price}</b> ج.م<s>${comboFull(o)}</s></div>` : '';
  const act = o.type === 'combo' ? `<button class="btn" data-combo="${o.id}">أضف العرض</button>` : `<a class="btn" href="#${o.cat}">اختار من ${CAT_NAME(o.cat)}</a>`;
  $('offer').innerHTML = `<div class="t"><p>عرض ${DAYS[today]}</p><h2>${o.name}</h2><p>${o.about}</p></div>${money}${act}${week}`;
}
function CAT_NAME(id) { return MENU.find(c => c.id === id).name; }
function drawState() {
  const on = isOpen();
  $('state').textContent = on ? `فاتحين لحد ${clock12(SHOP.close)}` : `هنفتح ${clock12(SHOP.open)}`;
  $('state').classList.toggle('on', on);
  $('closed').hidden = on;
  $('closed').textContent = `المطعم قافل دلوقتي. الطلب هيتجهز أول ما نفتح ${clock12(SHOP.open)}.`;
}

// ---------- اختيار الصنف ----------
let cur = null;
function openPick(id) {
  const i = ITEMS[id], c = CAT[id], sized = Array.isArray(i.price);
  cur = { id, size: sized ? 1 : null, extras: [], note: '', n: 1 };
  $('pick').innerHTML = `<div class="dlg"><div class="top"><div><h2>${i.name}</h2><p>${i.about}</p></div><button class="x" data-close aria-label="قفل">×</button></div>
  ${sized ? `<fieldset><legend>الحجم</legend><div class="opt">${SIZES.map((s, k) => `<label><input type="radio" name="size" id="size-${k}" value="${k}" ${k === 1 ? 'checked' : ''}><span>${s}<br><span class="price">${price(i, k).now} ج.م${price(i, k).now < price(i, k).full ? `<s>${price(i, k).full}</s>` : ''}</span></span></label>`).join('')}</div></fieldset>` : ''}
  ${c.extras.length ? `<fieldset><legend>إضافات (اختياري)</legend><div class="opt">${c.extras.map(e => { const x = EXTRAS.find(y => y.id === e); return `<label><input type="checkbox" name="extra" id="extra-${e}" value="${e}">${x.name} +${x.price}</label>`; }).join('')}</div></fieldset>` : ''}
  <label class="f">ملاحظة على الصنف (اختياري)<input id="inote" maxlength="80" placeholder="مثلًا: من غير زيتون"></label>
  <div class="top" style="align-items:center"><div class="q"><button data-n="1" aria-label="زوّد">+</button><b id="pn">1</b><button data-n="-1" aria-label="قلّل">−</button></div><button class="go" id="addit" style="flex:1"></button></div></div>`;
  drawPick(); $('pick').showModal();
}
function drawPick() { $('pn').textContent = cur.n; $('addit').textContent = `أضف للطلب، ${egp(unit(cur) * cur.n)}`; }

// ---------- السلة والرسالة ----------
function draw() {
  const before = S.cart.length;
  S.cart = S.cart.filter(valid);
  if (S.cart.length < before) $('lost').hidden = false;
  const n = S.cart.reduce((s, l) => s + l.n, 0), t = totals();
  $('bar').hidden = !n;
  $('opencart').innerHTML = `<span>شوف طلبك (${n})</span><span>${egp(t.food)}</span>`;
  $('lines').innerHTML = n ? S.cart.map((l, k) => `<div class="row"><div><b>${esc(title(l))}</b><small>${esc(detail(l))}</small></div><span>${egp(unit(l) * l.n)}</span><div class="q"><button data-line="${k}" data-by="1" aria-label="زوّد">+</button><b>${l.n}</b><button data-line="${k}" data-by="-1" aria-label="قلّل">−</button></div></div>`).join('') : '<p class="note">السلة فاضية. اختار أصنافك من المنيو.</p>';
  $('form').hidden = !n; $('form').style.display = n ? 'grid' : 'none';
  $('deliv').hidden = t.how !== 'd';
  $('sum').innerHTML = `<div><span>الأصناف</span><span>${egp(t.food)}</span></div>${t.how === 'd' ? `<div><span>التوصيل</span><span>${t.zone ? egp(t.fee) : 'اختار المنطقة'}</span></div>` : ''}<div class="all"><span>الإجمالي</span><span>${egp(t.all)}</span></div>`;
  $('after').hidden = !sent;
  save();
}
const digits = s => s.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '');
const mobile = () => digits($('tel').value).replace(/^(00)?20(?=1)/, '0');
function check() {
  const t = totals(), bad = [];
  if (!$('name').value.trim()) bad.push(['name', 'اكتب اسمك.']);
  if (!/^01[0125]\d{8}$/.test(mobile())) bad.push(['tel', 'رقم الموبايل لازم يكون 11 رقم ويبدأ بـ 01.']);
  if (t.how === 'd') {
    if (!t.zone) bad.push(['zone', 'اختار المنطقة.']);
    if ($('addr').value.trim().length < 6) bad.push(['addr', 'اكتب العنوان بالتفصيل.']);
    if (t.food < SHOP.minDelivery) bad.push([null, `أقل طلب للتوصيل ${egp(SHOP.minDelivery)} قبل رسوم التوصيل.`]);
  }
  ['name', 'tel', 'zone', 'addr'].forEach(f => $(f).closest('.f').classList.toggle('bad', bad.some(b => b[0] === f)));
  $('err').textContent = bad.map(b => b[1]).join(' ');
  if (bad[0]?.[0]) $(bad[0][0]).focus();
  return !bad.length;
}
function message() {
  const t = totals(), pay = document.querySelector('[name=pay]:checked').value, note = $('note').value.trim();
  return [
    `*طلب جديد من موقع ${SHOP.name}*${SHOP.demo ? ' (تجربة)' : ''}`, '',
    ...S.cart.flatMap(l => [`${l.n} × ${title(l)} = ${egp(unit(l) * l.n)}`, detail(l) && `   ${detail(l)}`]).filter(Boolean), '',
    `الأصناف: ${egp(t.food)}`, t.how === 'd' && `التوصيل: ${egp(t.fee)}`, `*الإجمالي: ${egp(t.all)}*`, '',
    `الاستلام: ${t.how === 'd' ? 'توصيل' : 'من المطعم'}`, `الاسم: ${$('name').value.trim()}`, `الموبايل: ${mobile()}`,
    t.how === 'd' && `المنطقة: ${t.zone.name}`, t.how === 'd' && `العنوان: ${$('addr').value.trim()}`,
    `الدفع: ${pay}`, !!note && `ملاحظات: ${note}`, !isOpen() && 'الطلب اتبعت والمطعم قافل، يتجهز أول ما نفتح.'
  ].filter(x => x || x === '' ).join('\n');
}

// ---------- الأحداث ----------
document.addEventListener('click', e => {
  const b = e.target.closest('button,a'); if (!b) return;
  const d = b.dataset;
  if ('close' in d) b.closest('dialog').close();
  if (d.pick) openPick(d.pick);
  if (d.combo) { add({ combo: d.combo, n: 1 }); $('cart').showModal(); }
  if (d.n) { cur.n = Math.max(1, Math.min(50, cur.n + +d.n)); drawPick(); }
  if (d.line) { const l = S.cart[d.line]; l.n = Math.min(50, l.n + +d.by); if (l.n < 1) S.cart.splice(d.line, 1); sent = ''; draw(); }
});
for (const id of ['pick', 'cart', 'track']) $(id).addEventListener('click', e => { if (e.target === $(id)) $(id).close(); });
$('pick').addEventListener('input', () => {
  const s = document.querySelector('[name=size]:checked'); if (s) cur.size = +s.value;
  cur.extras = [...document.querySelectorAll('[name=extra]:checked')].map(x => x.value);
  cur.note = $('inote').value.trim(); drawPick();
});
$('pick').addEventListener('click', e => { if (e.target.id === 'addit') { add(cur); $('pick').close(); } });
$('opencart').addEventListener('click', () => { draw(); drawState(); $('cart').showModal(); });
$('form').addEventListener('submit', e => e.preventDefault());
$('form').addEventListener('input', () => {
  FIELDS.forEach(f => S.form[f] = $(f).value);
  S.form.how = document.querySelector('[name=how]:checked').value;
  S.form.pay = document.querySelector('[name=pay]:checked').value;
  sent = ''; draw();
});
$('send').addEventListener('click', e => {
  draw();
  if (!S.cart.length || !check()) { e.preventDefault(); return; }
  $('send').href = `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(message())}`;
  sent = 1; $('after').hidden = false;
});
// الطلب المباشر: السيرفر بيحسب السعر تاني ويقارنه باللي الزبون شايفه.
const ONLINE = !!OPLUS.url;
const WHY = {
  price_changed: 'الأسعار أو العروض اتغيرت. حدّث الصفحة وراجع طلبك.', offer_ended: 'العرض اللي في السلة خلص. شيله وجرب تاني.', item_off: 'فيه صنف في السلة خلص. شيله وجرب تاني.',
  shop_paused: 'المحل موقف استقبال الطلبات دلوقتي. جرب كمان شوية.', too_many: 'فيه طلبات كتير مستنية رد من المحل. استنى شوية وجرب تاني.', bad_phone: 'راجع رقم الموبايل.', min_delivery: `أقل طلب للتوصيل ${egp(SHOP.minDelivery)} قبل رسوم التوصيل.`
};
async function rpc(name, body) {
  const r = await fetch(`${OPLUS.url}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: OPLUS.key, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  const j = await r.json();
  if (!r.ok) throw Object.assign(new Error(j.message), { code: j.message });
  return j;
}
$('order').hidden = !ONLINE; $('send').hidden = $('copy').hidden = ONLINE;
$('order').addEventListener('click', async () => {
  draw();
  if (!S.cart.length || !check()) return;
  const t = totals(), b = $('order');
  const p = { shop: SHOP.slug, how: t.how, zone: t.zone?.id, name: $('name').value.trim(), tel: mobile(), address: $('addr').value.trim(), pay: document.querySelector('[name=pay]:checked').value, note: $('note').value.trim(), total: t.all, lines: S.cart };
  // نفس الطلب بنفس المفتاح: لو النت قطع بعد الإرسال وضغط تاني، ما يتسجلش مرتين.
  const sig = JSON.stringify(p);
  if (S.sig !== sig) { S.sig = sig; S.key = crypto.randomUUID(); save(); }
  b.disabled = true; b.textContent = 'بنبعت الطلب...'; $('err').textContent = ''; $('fallback').hidden = true;
  try {
    const o = await rpc('place_order', { p: { ...p, key: S.key } });
    S.cart = []; S.sig = S.key = null; draw(); $('cart').close(); follow(o);
  } catch (e) {
    $('err').textContent = WHY[e.code] || '';
    if (!WHY[e.code]) { $('fallback').hidden = false; $('send').hidden = false; }
  }
  b.disabled = false; b.textContent = 'ابعت الطلب';
});
$('copy').addEventListener('click', async () => {
  if (!check()) return;
  try { await navigator.clipboard.writeText(message()); $('copy').textContent = 'اتنسخ'; } catch { $('copy').textContent = 'النسخ مش متاح هنا'; }
  setTimeout(() => $('copy').textContent = 'انسخ الطلب', 2000);
});
$('clear').addEventListener('click', () => { S.cart = []; sent = ''; $('lost').hidden = true; draw(); $('cart').close(); });

// ---------- متابعة الطلب ----------
const TKEY = 'oplus-track:' + SHOP.name;
let T = null, timer = 0;
const STEPS = how => [['new', 'وصل المحل'], ['accepted', 'اتقبل وبيتجهز'], ['ready', how === 'd' ? 'جاهز ومستني المندوب' : 'جاهز للاستلام'], ...(how === 'd' ? [['out', 'خرج للتوصيل']] : []), ['done', how === 'd' ? 'وصلك' : 'استلمته']];
const timeOf = at => new Intl.DateTimeFormat('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Cairo' }).format(at);
function drawTrack(o) {
  const end = o.status === 'rejected' || o.status === 'cancelled', steps = STEPS(o.how), at = steps.findIndex(x => x[0] === o.status);
  $('tno').textContent = `طلب رقم ${o.no}`; $('tshop').textContent = o.shop;
  $('tnow').textContent = end ? (o.status === 'rejected' ? 'المحل ما قدرش يقبل الطلب' : 'الطلب اتلغى') : o.status === 'new' ? 'مستنيين رد المحل' : steps[at][1];
  $('tmore').textContent = end ? `السبب: ${o.reason}` : o.status === 'accepted' ? `يجهز حوالي ${timeOf(new Date(Date.parse(o.accepted_at) + o.minutes * 6e4))}` : '';
  $('tsteps').hidden = end;
  $('tsteps').innerHTML = steps.map((x, k) => `<li class="${k <= at ? 'ok' : ''} ${k === at ? 'at' : ''}"${k === at ? ' aria-current="step"' : ''}>${x[1]}</li>`).join('');
  $('tlines').innerHTML = o.lines.map(l => `<div class="row"><div><b>${l.n} × ${esc(l.title)}</b><small>${esc(l.detail)}</small></div><span>${egp(l.unit * l.n)}</span></div>`).join('') + `<div class="sum" style="margin-top:12px">${o.how === 'd' ? `<div><span>التوصيل</span><span>${egp(o.fee)}</span></div>` : ''}<div class="all"><span>الإجمالي</span><span>${egp(o.total)}</span></div></div>`;
  $('tlate').hidden = !(o.status === 'new' && Date.now() - Date.parse(o.created_at) > 5 * 6e4);
  $('tcall').href = `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(`بسأل عن طلب رقم ${o.no}`)}`;
  $('openlive').textContent = `طلب رقم ${o.no}: ${$('tnow').textContent}`;
  return end || o.status === 'done';
}
async function poll() {
  clearTimeout(timer);
  if (!T) return;
  const mine = T;
  let over = false;
  try {
    const o = await rpc('track_order', { p_track: mine.track });
    if (T !== mine) return;
    $('toff').hidden = true;
    if (!o) { T = null; $('live').hidden = true; localStorage.removeItem(TKEY); return; }
    over = drawTrack(o);
    $('live').hidden = false;
    if (over) { try { localStorage.removeItem(TKEY); } catch {} }
  } catch { if (T === mine) $('toff').hidden = false; }
  if (!over && T === mine) timer = setTimeout(poll, document.hidden ? 30000 : 6000);
}
function follow(o) {
  T = o;
  try { localStorage.setItem(TKEY, JSON.stringify(o)); } catch {}
  $('tno').textContent = `طلب رقم ${o.no}`; $('tshop').textContent = SHOP.name; $('tnow').textContent = 'الطلب وصل المحل'; $('tmore').textContent = '';
  $('tsteps').innerHTML = $('tlines').innerHTML = ''; $('tlate').hidden = $('toff').hidden = true;
  $('track').showModal(); poll();
}
$('openlive').addEventListener('click', () => { $('track').showModal(); if (T) poll(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && T && $('live').hidden === false) poll(); });
if (ONLINE) { try { T = JSON.parse(localStorage.getItem(TKEY)); } catch {} poll(); }

// ---------- البداية ----------
$('demo').hidden = !SHOP.demo;
$('shop').textContent = $('fname').textContent = document.title = SHOP.name;
$('hours').textContent = `كل يوم من ${clock12(SHOP.open)} لحد ${clock12(SHOP.close)}`;
$('wa').textContent = SHOP.phone; $('wa').href = `https://wa.me/${SHOP.whatsapp}`; $('wa').target = '_blank';
$('heropic').innerHTML = pizza(['pepperoni', 'basil', 'olive', 'pepperoni'], true);
$('zone').innerHTML = '<option value="">اختار المنطقة</option>' + SHOP.zones.map(z => `<option value="${z.id}">${z.name}، ${egp(z.fee)}</option>`).join('');
$('pay').innerHTML = SHOP.pay.map((p, k) => `<label><input type="radio" name="pay" id="pay-${k}" value="${p}" ${k ? '' : 'checked'}>${p}</label>`).join('');
function start(data) {
  try { S = { cart: [], form: {}, ...(data?.cart ? data : JSON.parse(localStorage.getItem(KEY) || '{}')) }; } catch {}
  FIELDS.forEach(f => { if (S.form[f]) $(f).value = S.form[f]; });
  for (const r of ['how', 'pay']) document.querySelectorAll(`[name=${r}]`).forEach(x => { if (x.value === S.form[r]) x.checked = true; });
  drawMenu(); drawOffer(); drawState(); draw();
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => S);
if (hot?.ready) hot.ready(start); else start(hot?.data);
let day = business().day;
setInterval(() => { drawState(); if (business().day !== day) { day = business().day; drawMenu(); drawOffer(); draw(); } }, 60000);
}
