{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const egp = n => `${n} ج.م`;
const KEY = 'oplus-orders-session', EVERY = 4000, LOST = 15000;
let auth = null, shop = null, orders = [], live = false, lastOk = 0, timer = 0, busy = new Set();

// ---------- الاتصال ----------
async function req(path, { method = 'GET', body, token } = {}) {
  const r = await fetch(OPLUS.url + path, { method, headers: { apikey: OPLUS.key, 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(12000), cache: 'no-store' });
  const text = await r.text(); let j = null; try { j = text ? JSON.parse(text) : null; } catch {}
  if (!r.ok) throw Object.assign(new Error(j?.message || j?.msg || `http ${r.status}`), { status: r.status, code: j?.message || j?.error_code });
  return j;
}
function keep(s) { auth = { at: s.access_token, rt: s.refresh_token, exp: Date.now() + (s.expires_in - 60) * 1000 }; try { localStorage.setItem(KEY, JSON.stringify(auth)); } catch {} }
let renewing = null;
function renew() {
  return renewing ??= (async () => {
    try { keep(await req('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: auth.rt } })); }
    catch (e) { if (e.status >= 400 && e.status < 500 && e.status !== 429) { leave(); throw Object.assign(e, { left: true }); } throw e; }
    finally { renewing = null; }
  })();
}
async function api(path, opt = {}) {
  if (Date.now() > auth.exp) await renew();
  try { return await req(path, { ...opt, token: auth.at }); }
  catch (e) { if (e.status !== 401 || !auth) throw e; await renew(); return req(path, { ...opt, token: auth.at }); }
}
const rpc = (name, body) => api(`/rest/v1/rpc/${name}`, { method: 'POST', body });

// ---------- الصوت ----------
let ctx = null;
function tone(f, at, len, vol = .5) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + len); o.connect(g).connect(ctx.destination); o.start(at); o.stop(at + len); }
function ring() { if (!ctx) return; ctx.resume(); const t = ctx.currentTime; [0, .18, .36].forEach((d, i) => tone([880, 1175, 1480][i], t + d, .3)); }
function buzz() { if (!ctx) return; ctx.resume(); const t = ctx.currentTime; tone(220, t, .5, .35); tone(180, t + .5, .6, .35); }
// بيرن كل 3 ثواني لحد ما كل الأوردرات الجديدة يترد عليها.
setInterval(() => { if (!live) return; if (orders.some(o => o.status === 'new')) ring(); else if (Date.now() - lastOk > LOST && Math.floor(Date.now() / 3000) % 5 === 0) buzz(); }, 3000);
let lock = null;
async function awake() { try { lock = await navigator.wakeLock?.request('screen'); } catch {} }

// ---------- التحديث ----------
const OPEN = ['new', 'accepted', 'ready', 'out'];
async function pull() {
  clearTimeout(timer);
  if (!live) return;
  try {
    const since = new Date(Date.now() - 18 * 36e5).toISOString();
    const [o, s] = await Promise.all([api(`/rest/v1/orders?select=*&or=(status.in.(${OPEN.join(',')}),created_at.gte.${encodeURIComponent(since)})&order=created_at.asc&limit=500`), api('/rest/v1/shops?select=id,name,accepting')]);
    if (!live) return;
    lastOk = Date.now(); shop = s[0] || shop;
    const rang = o.some(x => x.status === 'new' && !orders.some(y => y.id === x.id));
    // الأوردر اللي بنغيره دلوقتي يفضل على حاله لحد ما الرد يوصل
    orders = o.map(x => busy.has(x.id) ? orders.find(y => y.id === x.id) || x : x);
    draw(); if (rang) ring();
  } catch (e) { if (e.left) return; }
  health();
  timer = setTimeout(pull, EVERY);
}
function health() { const off = Date.now() - lastOk > LOST || !navigator.onLine; $('offline').hidden = !off; $('net').textContent = off ? 'مش متصل' : 'متصل'; $('net').classList.toggle('off', off); }
setInterval(() => live && health(), 2000);

// ---------- الرسم ----------
const ago = at => { const m = Math.max(0, Math.floor((Date.now() - Date.parse(at)) / 6e4)); return m < 1 ? 'دلوقتي' : m < 60 ? `من ${m} دقيقة` : `من ${Math.floor(m / 60)} ساعة و${m % 60} دقيقة`; };
const NAMES = { done: 'اتسلم', rejected: 'مرفوض', cancelled: 'ملغي' };
function when(o) {
  if (o.status !== 'accepted') return `<span>${ago(o.created_at)}</span>`;
  const left = Math.ceil((Date.parse(o.accepted_at) + o.minutes * 6e4 - Date.now()) / 6e4);
  return `<span class="${left < 0 ? 'late' : ''}">${left < 0 ? `متأخر ${-left} دقيقة` : `فاضل ${left} دقيقة`}</span>`;
}
function act(o) {
  const dis = busy.has(o.id) ? 'disabled' : '', no = (s, t) => `<button class="bad" data-why="${s}" data-id="${o.id}" ${dis}>${t}</button>`, go = (s, t) => `<button class="main" data-go="${s}" data-id="${o.id}" ${dis}>${t}</button>`;
  if (o.status === 'new') return `<p class="lbl">اقبله ويجهز خلال كام دقيقة؟</p><div class="mins">${[15, 30, 45, 60].map(m => `<button data-go="accepted" data-min="${m}" data-id="${o.id}" aria-label="اقبل أوردر ${o.no} ويجهز خلال ${m} دقيقة" ${dis}>${m}</button>`).join('')}</div><div class="act">${no('rejected', 'ارفض')}</div>`;
  if (o.status === 'accepted') return `<div class="act">${go('ready', 'جاهز')}${no('cancelled', 'إلغاء')}</div>`;
  if (o.status === 'ready') return `<div class="act">${o.how === 'd' ? go('out', 'خرج للتوصيل') : go('done', 'الزبون استلم')}${no('cancelled', 'إلغاء')}</div>`;
  return `<div class="act">${go('done', 'اتسلم')}${no('cancelled', 'إلغاء')}</div>`;
}
const card = o => `<article class="o ${o.status === 'new' ? 'new' : ''}"><div class="t"><b>#${o.no}</b><strong>${o.how === 'd' ? 'توصيل' : 'استلام من المحل'}${o.status === 'out' ? '، في الطريق' : ''}</strong>${when(o)}</div>
 <ul>${o.lines.map(l => `<li><b>${l.n}×</b><span>${esc(l.title)}</span><span>${l.unit * l.n}</span>${l.detail ? `<small>${esc(l.detail)}</small>` : ''}</li>`).join('')}</ul>
 ${o.note ? `<p class="note">${esc(o.note)}</p>` : ''}
 <div class="who"><p>${esc(o.customer_name)}، <a href="tel:${esc(o.phone)}" dir="ltr">${esc(o.phone)}</a></p>${o.how === 'd' ? `<p>${esc(o.zone)}: ${esc(o.address)}</p>` : ''}</div>
 <div class="sum"><span>${esc(o.pay)}${o.fee ? `، منهم ${o.fee} توصيل` : ''}</span><b>${egp(o.total)}</b></div>${act(o)}</article>`;
let shown = '';
function draw() {
  const g = [['new'], ['accepted'], ['ready', 'out']].map(s => orders.filter(o => s.includes(o.status)));
  const past = orders.filter(o => !OPEN.includes(o.status)).reverse();
  const html = g.map((l, i) => l.map(card).join('') || `<p class="empty">${['مفيش أوردرات جديدة. أول ما ييجي واحد الشاشة هترن.', 'مفيش حاجة بتتجهز.', 'مفيش أوردرات جاهزة.'][i]}</p>`);
  const key = JSON.stringify([html, past.map(o => o.id + o.status), shop]);
  if (key !== shown) { // ما نعيدش الرسم من غير داعي، عشان الزرار ما يختفيش تحت صباع الكاشير
    shown = key; const f = document.activeElement?.dataset;
    const back = f?.id && `[data-id="${f.id}"]${f.go ? `[data-go="${f.go}"]` : `[data-why="${f.why}"]`}${f.min ? `[data-min="${f.min}"]` : ''}`;
    html.forEach((h, i) => { $('c' + i).innerHTML = h; $('n' + i).textContent = g[i].length || ''; });
    $('plist').innerHTML = past.map(o => `<div><b>#${o.no}</b><span>${NAMES[o.status]}${o.reason ? `: ${esc(o.reason)}` : ''}</span><span>${esc(o.customer_name)}</span><span>${egp(o.total)}</span></div>`).join('');
    const done = past.filter(o => o.status === 'done');
    $('ptitle').textContent = `اللي خلص في آخر 18 ساعة: ${done.length} اتسلموا بـ ${egp(done.reduce((s, o) => s + o.total, 0))}`;
    if (shop) { $('shop').textContent = shop.name; $('pause').textContent = shop.accepting ? 'وقف الاستقبال' : 'ارجع استقبل'; $('paused').hidden = shop.accepting; }
    if (back) document.querySelector(back)?.focus();
  }
  document.title = g[0].length ? `(${g[0].length}) أوردر جديد` : 'OPlus Orders';
}

// ---------- الأفعال ----------
const MSG = { bad_step: 'الأوردر ده اتغير من جهاز تاني. راجع حالته.', not_found: 'الأوردر مش موجود.' };
function say(t) { $('fail').textContent = t; $('fail').hidden = !t; }
async function move(id, status, minutes, reason) {
  if (busy.has(id)) return;
  busy.add(id); say(''); draw();
  try { const o = await rpc('set_order_status', { p_id: id, p_status: status, p_minutes: minutes ?? null, p_reason: reason ?? null }); orders = orders.map(x => x.id === id ? o : x); }
  catch (e) { say(MSG[e.code] || 'التغيير ما اتسجلش. راجع النت واضغط تاني.'); }
  busy.delete(id); draw(); pull();
}
const REASONS = { rejected: ['المحل زحمة دلوقتي', 'فيه صنف خلص', 'العنوان بره منطقة التوصيل', 'المحل هيقفل'], cancelled: ['الزبون طلب الإلغاء', 'الزبون مش بيرد', 'فيه صنف خلص', 'مفيش مندوب متاح'] };
let asking = null;
document.addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if (!d) return;
  if (d.go) move(d.id, d.go, d.min ? +d.min : null);
  if (d.why) { const o = orders.find(x => x.id === d.id); asking = { id: d.id, s: d.why }; $('wtitle').textContent = `${d.why === 'rejected' ? 'رفض' : 'إلغاء'} أوردر #${o.no}`; $('wlist').innerHTML = REASONS[d.why].map(r => `<button value="${r}">${r}</button>`).join(''); $('why').returnValue = ''; $('why').showModal(); }
});
$('why').addEventListener('close', () => { const r = $('why').returnValue; if (r && asking) move(asking.id, asking.s, null, r); asking = null; });
$('pause').addEventListener('click', async () => { if (!shop) return; $('pause').disabled = true; say(''); try { shop = { ...shop, accepting: await rpc('set_accepting', { p_on: !shop.accepting }) }; draw(); } catch { say('التغيير ما اتسجلش. راجع النت واضغط تاني.'); } $('pause').disabled = false; });
$('test').addEventListener('click', ring);

// ---------- الدخول ----------
function show(id) { for (const x of ['login', 'gate', 'app']) $(x).hidden = x !== id; }
function leave() { live = false; clearTimeout(timer); auth = shop = null; orders = []; shown = ''; try { localStorage.removeItem(KEY); } catch {} lock?.release?.(); document.title = 'OPlus Orders'; show('login'); }
async function gate() {
  const s = await api('/rest/v1/shops?select=id,name,accepting');
  if (!s.length) { leave(); $('lerr').textContent = 'الحساب ده مش مربوط بمحل. كلم OPlus.'; return; }
  shop = s[0]; $('gshop').textContent = shop.name; show('gate');
}
$('login').addEventListener('submit', async e => {
  e.preventDefault(); $('enter').disabled = true; $('lerr').textContent = '';
  try { keep(await req('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: $('email').value.trim(), password: $('pass').value } })); $('pass').value = ''; await gate(); }
  catch (x) { $('lerr').textContent = x.status === 400 ? 'الإيميل أو كلمة السر غلط.' : 'مش قادرين نوصل للسيرفر. راجع النت وجرب تاني.'; }
  $('enter').disabled = false;
});
$('begin').addEventListener('click', () => { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); ring(); live = true; lastOk = Date.now(); show('app'); awake(); draw(); health(); pull(); });
for (const id of ['out1', 'out2']) $(id).addEventListener('click', () => { if (auth) req('/auth/v1/logout?scope=local', { method: 'POST', token: auth.at }).catch(() => {}); leave(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && live) { awake(); pull(); } });
addEventListener('online', () => live && pull()); addEventListener('offline', () => live && health());

try { auth = JSON.parse(localStorage.getItem(KEY)); } catch {}
if (!OPLUS.url) { show('login'); $('lerr').textContent = 'الشاشة لسه مش مربوطة بقاعدة البيانات.'; $('enter').disabled = true; }
else if (auth) gate().catch(() => { if (auth) { show('login'); $('lerr').textContent = 'مش قادرين نوصل للسيرفر. حدّث الصفحة لما النت يرجع.'; } });
else show('login');
}
