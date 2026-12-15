/* Korpa — mesečna potrošačka korpa (PWA, bez servera; podaci ostaju na telefonu) */
(() => {
'use strict';
const VERZIJA = '1.3';
const BG = {
  krediti: { name: 'Krediti i banka', e: '🏦', c: '#6366f1' },
  racuni: { name: 'Računi i pretplate', e: '🧾', c: '#0ea5e9' },
};
const $ = (s, r = document) => r.querySelector(s);
const KEY = 'korpa.v1';
const MES = ['Januar','Februar','Mart','April','Maj','Jun','Jul','Avgust','Septembar','Oktobar','Novembar','Decembar'];
const PAL = ['#0f766e','#f97316','#8b5cf6','#ec4899','#0ea5e9','#eab308','#22c55e','#ef4444','#6366f1','#14b8a6'];
const UNITS = ['kom','kg','l','pak','g','ml'];

const uid = () => Math.random().toString(36).slice(2, 9);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtN = n => { n = Math.round(n || 0); return (n < 0 ? '−' : '') + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
const din = n => fmtN(n) + ' din';
const fmtQ = n => String(+(+n || 0).toFixed(2)).replace('.', ',');
const num = v => { const x = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return isFinite(x) && x >= 0 ? x : 0; };
const ym = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const ymLabel = k => { const [y, m] = k.split('-'); return MES[+m - 1] + ' ' + y; };
const ymShift = (k, d) => { const [y, m] = k.split('-').map(Number); return ym(new Date(y, m - 1 + d, 1)); };
const initial = s => (String(s).trim()[0] || '?').toUpperCase();
const buzz = () => { try { navigator.vibrate && navigator.vibrate(12); } catch (e) {} };

/* ---------- stanje ---------- */
function seed() {
  const groups = [], items = [];
  window.KORPA_PLAN.forEach(g => {
    groups.push({ id: g.id, name: g.name, e: g.e, c: g.c });
    g.items.forEach(([name, q, p, u, e]) => items.push({ id: uid(), g: g.id, name, q, p, u, e }));
  });
  return { groups, items };
}
function load() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (!s || !Array.isArray(s.items)) s = { v: 1, ...seed(), members: [], active: null, months: {}, collapsed: {} };
  s.months = s.months || {}; s.members = s.members || []; s.collapsed = s.collapsed || {};
  if (!Array.isArray(s.bills)) s.bills = seedBills();
  s.rmap = s.rmap || {};  // zapamćeno: naziv sa računa → artikal u korpi
  return s;
}
function seedBills() { return window.KORPA_RACUNI.map(([g, name, e]) => ({ id: uid(), g, name, e, a: 0, d: null, end: '' })); }
let S = load();
let saveT;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Memorija je puna — napravi rezervnu kopiju'); }
}, 120); };

let view = 'lista', month = ym(new Date()), filter = 'all', query = '';

const logOf = (k = month) => (S.months[k] && S.months[k].log) || [];
const boughtMap = (k = month) => { const m = {}; for (const r of logOf(k)) m[r.i] = (m[r.i] || 0) + r.q; return m; };
const spentOf = (k = month) => logOf(k).reduce((a, r) => a + r.q * r.p, 0);
const planTotal = () => S.items.reduce((a, i) => a + i.q * i.p, 0);
const groupOf = id => S.groups.find(g => g.id === id) || { id: '', name: 'Ostalo', e: '🛒', c: '#64748b' };
const itemOf = id => S.items.find(i => i.id === id);
const member = id => S.members.find(m => m.id === id);

/* računi i krediti */
const paidOf = (k = month) => (S.months[k] && S.months[k].paid) || {};
const paidSum = (k = month, g) => Object.values(paidOf(k)).filter(p => !g || p.g === g).reduce((a, p) => a + p.a, 0);
const activeBills = (k = month) => S.bills.filter(b => !b.end || b.end >= k);
const billsPlan = (k = month, g) => activeBills(k).filter(b => !g || b.g === g).reduce((a, b) => a + b.a, 0);
const billOf = id => S.bills.find(b => b.id === id);
const mIdx = k => { const [y, m] = k.split('-').map(Number); return y * 12 + m; };
function billState(b) {
  if (paidOf()[b.id]) return 'paid';
  const now = ym(new Date());
  if (month < now) return 'late';
  if (month === now && b.d) { const day = new Date().getDate(); if (day > b.d) return 'late'; if (b.d - day <= 3) return 'soon'; }
  return '';
}
function markPaid(b, a) {
  const m = S.months[month] || (S.months[month] = { log: [] });
  m.paid = m.paid || {};
  m.paid[b.id] = { a, t: Date.now(), by: S.active || null, n: b.name, e: b.e, g: b.g };
  save(); buzz(); render();
  toast(`${b.e} ${b.name} — plaćeno ${din(a)}`, () => { delete m.paid[b.id]; save(); render(); });
}

function addPurchase(it, q, p, by) {
  if (!(q > 0)) return;
  const m = S.months[month] || (S.months[month] = { log: [] });
  const row = { i: it.id, n: it.name, e: it.e, g: it.g, q, p, by: by || null, t: Date.now() };
  m.log.push(row); save(); buzz(); render();
  toast(`${it.e} ${it.name} +${fmtQ(q)} ${it.u}`, () => {
    const k = m.log.indexOf(row); if (k >= 0) m.log.splice(k, 1); save(); render();
  });
}

/* ---------- zaglavlje ---------- */
function renderTop() {
  $('#monthName').textContent = ymLabel(month);
  const m = member(S.active);
  const b = $('#btnMember');
  b.innerHTML = m ? esc(initial(m.name)) : '<svg><use href="#i-user"/></svg>';
  b.style.background = m ? m.c : '';
  b.title = m ? 'Kupuje: ' + m.name : 'Ukućani';
  const now = ym(new Date()), mm = month;
  month = now; const due = activeBills(now).filter(x => ['late', 'soon'].includes(billState(x))).length; month = mm;
  $('#billBadge').hidden = !due; $('#billBadge').textContent = due;
  if (view === 'racuni') {
    const bp = billsPlan(), ps = paidSum(), paid = paidOf();
    const open = activeBills().filter(x => !paid[x.id]);
    const pc = bp ? ps / bp * 100 : 0;
    $('#hero').innerHTML = `
      <div class="ring" style="--p:${Math.min(100, pc).toFixed(1)}"><div><b>${Math.round(pc)}%</b><small>plaćeno</small></div></div>
      <div class="hero-nums">
        <div><small>Plaćeno</small><b>${din(ps)}</b></div>
        <div><small>Krediti i računi</small><b>${din(bp)}</b></div>
        <div><small>Preostalo</small><b>${open.length} · ${din(open.reduce((a, x) => a + x.a, 0))}</b></div>
      </div>`;
    return;
  }
  const plan = planTotal(), spent = spentOf(), bm = boughtMap();
  let need = 0, needCost = 0;
  S.items.forEach(i => { const r = Math.max(0, i.q - (bm[i.id] || 0)); if (r > 0) { need++; needCost += r * i.p; } });
  const pct = plan ? spent / plan * 100 : 0;
  $('#hero').innerHTML = `
    <div class="ring ${pct > 100 ? 'over' : ''}" style="--p:${Math.min(100, pct).toFixed(1)}"><div><b>${Math.round(pct)}%</b><small>budžeta</small></div></div>
    <div class="hero-nums">
      <div><small>Potrošeno</small><b>${din(spent)}</b></div>
      <div><small>Mesečni plan</small><b>${din(plan)}</b></div>
      <div><small>Za kupovinu</small><b>${need} art. · ${din(needCost)}</b></div>
    </div>`;
}

/* ---------- Lista ---------- */
function renderLista() {
  $('#v-lista').innerHTML = `
    <div class="toolbar">
      <label class="search"><svg><use href="#i-search"/></svg><input id="q" type="search" placeholder="Pretraži artikle…" value="${esc(query)}" autocomplete="off"></label>
      <button class="ibtn solid acc" data-act="scan" aria-label="Skeniraj račun" title="Skeniraj račun"><svg><use href="#i-scan"/></svg></button>
      <button class="ibtn solid" data-act="share" aria-label="Pošalji listu"><svg><use href="#i-share"/></svg></button>
    </div>
    <div class="chips">${[['all','Sve'],['need','Za kupovinu'],['done','Kupljeno']].map(([k, l]) =>
      `<button class="chip ${filter === k ? 'on' : ''}" data-act="filter" data-k="${k}">${l}</button>`).join('')}</div>
    <div id="listBody"></div>`;
  $('#q').addEventListener('input', e => { query = e.target.value; renderListBody(); });
  renderListBody();
}
function renderListBody() {
  const b = boughtMap(), q = query.trim().toLowerCase();
  let h = '';
  for (const g of S.groups) {
    const all = S.items.filter(i => i.g === g.id);
    const dn = all.filter(i => (b[i.id] || 0) >= i.q).length;
    let its = all;
    if (q) its = its.filter(i => i.name.toLowerCase().includes(q));
    if (filter === 'need') its = its.filter(i => (b[i.id] || 0) < i.q);
    if (filter === 'done') its = its.filter(i => (b[i.id] || 0) >= i.q);
    if (!its.length && (q || filter !== 'all')) continue;
    const col = S.collapsed[g.id] && !q;
    h += `<div class="grp" style="--c:${g.c}">
      <button class="grp-h" data-act="collapse" data-g="${g.id}">
        <span class="grp-ic">${g.e}</span>
        <span class="grp-t"><b>${esc(g.name)}</b><span class="grp-bar"><i style="width:${all.length ? dn / all.length * 100 : 0}%"></i></span></span>
        <span class="grp-c">${dn}/${all.length}</span>
        <svg class="chev ${col ? '' : 'open'}"><use href="#i-right"/></svg>
      </button>
      ${col ? '' : `<div class="tiles">${its.map(i => tile(i, b[i.id] || 0)).join('')}
        ${filter === 'all' && !q ? `<button class="tile add" data-act="new" data-g="${g.id}"><span class="t-e"><svg><use href="#i-plus"/></svg></span><span class="t-n">Dodaj</span></button>` : ''}</div>`}
    </div>`;
  }
  if (!h) h = `<div class="empty"><div>${filter === 'need' ? '🎉' : '🔍'}</div><b>${filter === 'need' ? 'Sve je kupljeno!' : 'Nema rezultata'}</b><small>${filter === 'need' ? 'Mesečna korpa je puna.' : 'Probaj drugu reč ili filter.'}</small></div>`;
  $('#listBody').innerHTML = h;
}
function tile(i, got) {
  const done = got >= i.q && i.q > 0, part = got > 0 && !done;
  return `<div class="tile ${done ? 'done' : ''} ${part ? 'part' : ''}" data-act="buy" data-i="${i.id}" role="button" tabindex="0">
    <span class="t-e">${i.e || '🛒'}</span>
    <span class="t-n">${esc(i.name)}</span>
    <span class="t-q">${fmtQ(got)} / ${fmtQ(i.q)} ${esc(i.u)}</span>
    <span class="t-bar"><i style="width:${Math.min(100, i.q ? got / i.q * 100 : 0)}%"></i></span>
    ${done ? '<span class="t-ok"><svg><use href="#i-check"/></svg></span>'
           : `<button class="t-all" data-act="buyall" data-i="${i.id}" aria-label="Kupljeno sve"><svg><use href="#i-check"/></svg></button>`}
  </div>`;
}

function buySheet(id) {
  const i = itemOf(id); if (!i) return;
  const g = groupOf(i.g);
  const got = boughtMap()[id] || 0, rest = Math.max(0, i.q - got);
  let by = S.active;
  openSheet(`
    <div class="sh-head"><span class="sh-e" style="--c:${g.c}">${i.e}</span>
      <div><b>${esc(i.name)}</b><small>${esc(g.name)} · kupljeno ${fmtQ(got)} od ${fmtQ(i.q)} ${esc(i.u)}</small></div>
      <button class="ibtn" data-act="close" aria-label="Zatvori"><svg><use href="#i-x"/></svg></button></div>
    <div class="stepper"><button data-st="-1" aria-label="Manje"><svg><use href="#i-minus"/></svg></button>
      <label><input id="bq" inputmode="decimal" value="1"><span>${esc(i.u)}</span></label>
      <button data-st="1" aria-label="Više"><svg><use href="#i-plus"/></svg></button></div>
    <div class="chips center">${[2, 5, 10].map(n => `<button class="chip" data-add="${n}">+${n}</button>`).join('')}
      ${rest > 0 ? `<button class="chip accent" data-set="${rest}">Sve što fali · ${fmtQ(rest)}</button>` : ''}</div>
    <label class="fld"><span>Cena po jedinici (din)</span><input id="bp" inputmode="decimal" value="${fmtQ(i.p)}"></label>
    ${S.members.length ? `<div class="fld"><span>Kupio/la</span><div class="chips" id="bby">${S.members.map(m =>
      `<button class="chip mem ${m.id === by ? 'on' : ''}" data-m="${m.id}"><i style="background:${m.c}">${esc(initial(m.name))}</i>${esc(m.name)}</button>`).join('')}</div></div>` : ''}
    <div class="sh-total" id="btot"></div>
    <div class="row2"><button class="btn ghost" data-act="edit" data-i="${id}"><svg><use href="#i-edit"/></svg>Uredi</button>
      <button class="btn primary" id="bok"><svg><use href="#i-cart"/></svg>Dodaj u kupljeno</button></div>
    ${got > 0 ? `<button class="btn link" id="bundo"><svg><use href="#i-undo"/></svg>Poništi poslednju kupovinu</button>` : ''}
  `, sh => {
    const q = $('#bq', sh), p = $('#bp', sh);
    const upd = () => { $('#btot', sh).innerHTML = `Ukupno: <b>${din(num(q.value) * num(p.value))}</b>`; };
    q.oninput = p.oninput = upd; upd();
    sh.onclick = e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.st) q.value = fmtQ(Math.max(0, num(q.value) + +t.dataset.st));
      if (t.dataset.add) q.value = fmtQ(num(q.value) + +t.dataset.add);
      if (t.dataset.set) q.value = fmtQ(+t.dataset.set);
      if (t.dataset.m) { by = by === t.dataset.m ? null : t.dataset.m; sh.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x.dataset.m === by)); }
      if (t.id === 'bok') {
        const pr = num(p.value);
        if (pr !== i.p && pr > 0 && confirm(`Upisati novu cenu ${din(pr)} i u mesečni plan?`)) { i.p = pr; }
        closeSheet(); addPurchase(i, num(q.value), pr, by);
      }
      if (t.id === 'bundo') {
        const log = logOf(); for (let k = log.length - 1; k >= 0; k--) if (log[k].i === id) { log.splice(k, 1); break; }
        save(); closeSheet(); render(); toast('Poslednja kupovina je poništena');
      }
      upd();
    };
  });
}

function shareList() {
  const b = boughtMap();
  let txt = `🛒 Lista za kupovinu — ${ymLabel(month)}\n`, n = 0;
  for (const g of S.groups) {
    const its = S.items.filter(i => i.g === g.id && (b[i.id] || 0) < i.q);
    if (!its.length) continue;
    txt += `\n${g.e} ${g.name}\n` + its.map(i => `• ${i.name} — ${fmtQ(i.q - (b[i.id] || 0))} ${i.u}`).join('\n') + '\n';
    n += its.length;
  }
  if (!n) return toast('Sve je kupljeno — lista je prazna 🎉');
  if (navigator.share) navigator.share({ title: 'Lista za kupovinu', text: txt }).catch(() => {});
  else navigator.clipboard.writeText(txt).then(() => toast('Lista je kopirana — nalepi je u Viber'), () => toast('Kopiranje nije uspelo'));
}

/* ---------- Budžet ---------- */
function renderBudzet() {
  const plan = planTotal();
  let h = `<div class="card sum">
      <div><small>Mesečni plan</small><b id="bpl">${din(plan)}</b></div>
      <div><small>Artikala</small><b>${S.items.length}</b></div>
      <div><small>Grupa</small><b>${S.groups.length}</b></div></div>
    <div class="stack" id="stack">${stackBar()}</div>`;
  for (const g of S.groups) {
    const its = S.items.filter(i => i.g === g.id);
    h += `<div class="card gcard" style="--c:${g.c}">
      <button class="gc-h" data-act="group" data-g="${g.id}"><span class="grp-ic">${g.e}</span><b>${esc(g.name)}</b>
        <span class="gc-sum" data-gs="${g.id}">${din(its.reduce((a, i) => a + i.q * i.p, 0))}</span><svg class="pen"><use href="#i-edit"/></svg></button>
      ${its.length ? `<div class="brow head"><span>Artikal</span><span>Kol.</span><span>Cena</span><span>Ukupno</span></div>` : ''}
      ${its.map(i => `<div class="brow" data-i="${i.id}">
        <button class="b-n" data-act="edit" data-i="${i.id}"><span>${i.e}</span><em>${esc(i.name)}</em></button>
        <label class="b-q"><input data-f="q" inputmode="decimal" value="${fmtQ(i.q)}" aria-label="Količina"><small>${esc(i.u)}</small></label>
        <input class="b-p" data-f="p" inputmode="decimal" value="${fmtQ(i.p)}" aria-label="Cena">
        <span class="b-t">${fmtN(i.q * i.p)}</span></div>`).join('')}
      <button class="btn link" data-act="new" data-g="${g.id}"><svg><use href="#i-plus"/></svg>Dodaj artikal</button>
    </div>`;
  }
  h += `<button class="btn ghost wide" data-act="group"><svg><use href="#i-plus"/></svg>Nova grupa</button>`;
  $('#v-budzet').innerHTML = h;
}
function stackBar() {
  const plan = planTotal() || 1;
  return S.groups.map(g => {
    const v = S.items.filter(i => i.g === g.id).reduce((a, i) => a + i.q * i.p, 0);
    return v ? `<i style="flex:${v / plan};background:${g.c}" title="${esc(g.name)}"></i>` : '';
  }).join('');
}
document.addEventListener('input', e => {
  const f = e.target.dataset.f; if (!f) return;
  const row = e.target.closest('.brow'), it = itemOf(row && row.dataset.i); if (!it) return;
  it[f] = num(e.target.value); save();
  row.querySelector('.b-t').textContent = fmtN(it.q * it.p);
  const gs = $(`[data-gs="${it.g}"]`);
  if (gs) gs.textContent = din(S.items.filter(i => i.g === it.g).reduce((a, i) => a + i.q * i.p, 0));
  $('#bpl').textContent = din(planTotal()); $('#stack').innerHTML = stackBar(); renderTop();
});

function editSheet(id, gId) {
  const isNew = !id;
  const src = isNew ? null : itemOf(id);
  const i = src ? { ...src } : { id: uid(), g: gId || (S.groups[0] && S.groups[0].id), name: '', q: 1, p: 0, u: 'kom', e: '🛒' };
  let picked = !isNew;
  openSheet(`
    <div class="sh-head"><button class="sh-e pick" id="ee" style="--c:${groupOf(i.g).c}" aria-label="Promeni ikonicu">${i.e}</button>
      <div><b>${isNew ? 'Novi artikal' : 'Uredi artikal'}</b><small>dodirni ikonicu da je promeniš</small></div>
      <button class="ibtn" data-act="close" aria-label="Zatvori"><svg><use href="#i-x"/></svg></button></div>
    <div class="emoji-grid" id="eg" hidden>${window.KORPA_EMOJI_SET.map(x => `<button data-e="${x}">${x}</button>`).join('')}</div>
    <label class="fld"><span>Naziv</span><input id="en" value="${esc(i.name)}" placeholder="npr. Kafa" autocomplete="off"></label>
    <label class="fld"><span>Grupa</span><select id="eG">${S.groups.map(g => `<option value="${g.id}" ${g.id === i.g ? 'selected' : ''}>${g.e} ${esc(g.name)}</option>`).join('')}</select></label>
    <div class="grid3">
      <label class="fld"><span>Mesečno</span><input id="eq" inputmode="decimal" value="${fmtQ(i.q)}"></label>
      <label class="fld"><span>Jedinica</span><select id="eu">${[...new Set([...UNITS, i.u])].map(u => `<option ${u === i.u ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select></label>
      <label class="fld"><span>Cena (din)</span><input id="ep" inputmode="decimal" value="${i.p ? fmtQ(i.p) : ''}" placeholder="0"></label>
    </div>
    <div class="sh-total" id="etot"></div>
    <div class="row2">${isNew ? '<button class="btn ghost" data-act="close">Otkaži</button>'
      : '<button class="btn danger" id="edel"><svg><use href="#i-trash"/></svg>Obriši</button>'}
      <button class="btn primary" id="eok"><svg><use href="#i-check"/></svg>Sačuvaj</button></div>
  `, sh => {
    const en = $('#en', sh), ee = $('#ee', sh), eq = $('#eq', sh), ep = $('#ep', sh), eG = $('#eG', sh);
    const upd = () => { $('#etot', sh).innerHTML = `Mesečno: <b>${din(num(eq.value) * num(ep.value))}</b>`; };
    eq.oninput = ep.oninput = upd; upd();
    eG.onchange = () => { ee.style.setProperty('--c', groupOf(eG.value).c); };
    en.oninput = () => {
      if (picked) return;
      const s = en.value.toLowerCase(); let best = '🛒', len = 0;
      for (const [k, v] of window.KORPA_EMOJI_HINTS) if (s.includes(k) && k.length > len) { best = v; len = k.length; }
      i.e = best; ee.textContent = best;
    };
    if (isNew) setTimeout(() => en.focus(), 260);
    sh.onclick = e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.id === 'ee') $('#eg', sh).hidden = !$('#eg', sh).hidden;
      if (t.dataset.e) { i.e = t.dataset.e; ee.textContent = i.e; picked = true; $('#eg', sh).hidden = true; }
      if (t.id === 'eok') {
        const name = en.value.trim(); if (!name) { en.focus(); return toast('Upiši naziv artikla'); }
        Object.assign(i, { name, g: eG.value, q: num(eq.value), p: num(ep.value), u: $('#eu', sh).value });
        if (src) Object.assign(src, i); else S.items.push(i);
        save(); closeSheet(); render(); toast(`${i.e} ${name} — sačuvano`);
      }
      if (t.id === 'edel' && confirm(`Obrisati „${i.name}“ iz plana? Ranije kupovine ostaju u statistici.`)) {
        S.items = S.items.filter(x => x.id !== i.id); save(); closeSheet(); render(); toast('Artikal je obrisan');
      }
    };
  });
}

function groupSheet(gid) {
  const src = S.groups.find(g => g.id === gid);
  const g = src ? { ...src } : { id: uid(), name: '', e: '🛒', c: PAL[S.groups.length % PAL.length] };
  const cnt = S.items.filter(i => i.g === g.id).length;
  openSheet(`
    <div class="sh-head"><button class="sh-e pick" id="ge" style="--c:${g.c}">${g.e}</button>
      <div><b>${src ? 'Uredi grupu' : 'Nova grupa'}</b><small>${src ? cnt + ' artikala' : 'npr. Za bebu, Apoteka…'}</small></div>
      <button class="ibtn" data-act="close" aria-label="Zatvori"><svg><use href="#i-x"/></svg></button></div>
    <div class="emoji-grid" id="gg" hidden>${window.KORPA_EMOJI_SET.map(x => `<button data-e="${x}">${x}</button>`).join('')}</div>
    <label class="fld"><span>Naziv grupe</span><input id="gn" value="${esc(g.name)}" autocomplete="off"></label>
    <div class="fld"><span>Boja</span><div class="swatches">${PAL.map(c => `<button data-c="${c}" style="background:${c}" class="${c === g.c ? 'on' : ''}" aria-label="Boja"></button>`).join('')}</div></div>
    ${src ? `<div class="row2"><button class="btn ghost" data-mv="-1">↑ Pomeri gore</button><button class="btn ghost" data-mv="1">↓ Pomeri dole</button></div>` : ''}
    <div class="row2">${src ? '<button class="btn danger" id="gdel"><svg><use href="#i-trash"/></svg>Obriši</button>' : '<button class="btn ghost" data-act="close">Otkaži</button>'}
      <button class="btn primary" id="gok"><svg><use href="#i-check"/></svg>Sačuvaj</button></div>
  `, sh => {
    const ge = $('#ge', sh);
    sh.onclick = e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.id === 'ge') $('#gg', sh).hidden = !$('#gg', sh).hidden;
      if (t.dataset.e) { g.e = t.dataset.e; ge.textContent = g.e; $('#gg', sh).hidden = true; }
      if (t.dataset.c) { g.c = t.dataset.c; ge.style.setProperty('--c', g.c); sh.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x === t)); }
      if (t.dataset.mv) {
        const k = S.groups.indexOf(src), j = k + +t.dataset.mv;
        if (j >= 0 && j < S.groups.length) { S.groups.splice(k, 1); S.groups.splice(j, 0, src); save(); render(); toast('Redosled je promenjen'); }
      }
      if (t.id === 'gok') {
        g.name = $('#gn', sh).value.trim(); if (!g.name) return toast('Upiši naziv grupe');
        if (src) Object.assign(src, g); else S.groups.push(g);
        save(); closeSheet(); render();
      }
      if (t.id === 'gdel' && confirm(cnt ? `Obrisati grupu „${g.name}“ i njenih ${cnt} artikala?` : `Obrisati grupu „${g.name}“?`)) {
        S.groups = S.groups.filter(x => x.id !== g.id); S.items = S.items.filter(i => i.g !== g.id);
        save(); closeSheet(); render(); toast('Grupa je obrisana');
      }
    };
  });
}

/* ---------- Računi i krediti ---------- */
function renderRacuni() {
  const paid = paidOf(), bp = billsPlan(), ps = paidSum();
  let h = `<div class="card sum">
      <div><small>Mesečno</small><b>${din(bp)}</b></div>
      <div><small>Plaćeno</small><b>${fmtN(ps)}</b></div>
      <div><small>Ostalo</small><b>${activeBills().filter(b => !paid[b.id]).length}</b></div></div>`;
  if (!S.bills.some(b => b.a)) h += `<div class="hint">✍️ Dodirni stavku i upiši mesečni iznos, rok plaćanja i (za kredite) poslednju ratu.</div>`;
  for (const [gid, G] of Object.entries(BG)) {
    const bs = S.bills.filter(b => b.g === gid);
    h += `<div class="card gcard" style="--c:${G.c}">
      <div class="gc-h"><span class="grp-ic">${G.e}</span><b>${G.name}</b><span class="gc-sum">${din(billsPlan(month, gid))}</span></div>
      ${bs.map(billRow).join('')}
      <button class="btn link" data-act="newbill" data-g="${gid}"><svg><use href="#i-plus"/></svg>Dodaj</button></div>`;
  }
  $('#v-racuni').innerHTML = h;
}
function billRow(b) {
  const p = paidOf()[b.id], st = billState(b), ended = b.end && b.end < month;
  const left = b.end && !ended ? mIdx(b.end) - mIdx(month) + 1 : 0;
  const sub = [
    st === 'late' ? '<em class="late">kasni</em>' : st === 'soon' ? '<em class="soon">uskoro rok</em>' : '',
    b.d ? `rok ${b.d}.` : '',
    ended ? 'otplaćeno ✔' : left ? `još ${left} ${left % 10 >= 2 && left % 10 <= 4 && (left % 100 < 12 || left % 100 > 14) ? 'rate' : 'rata'}` : '',
    p ? 'plaćeno ' + new Date(p.t).getDate() + '.' + (new Date(p.t).getMonth() + 1) + '.' : '',
  ].filter(Boolean).join(' · ') || (b.a ? '' : 'dodirni da upišeš iznos');
  return `<div class="bill ${st} ${ended ? 'ended' : ''}">
    <button class="bl-n" data-act="bill" data-b="${b.id}"><span class="bl-e">${b.e}</span><span class="bl-t"><b>${esc(b.name)}</b><small>${sub}</small></span></button>
    <span class="bl-a">${p ? fmtN(p.a) : b.a ? fmtN(b.a) : '—'}</span>
    ${ended ? '<span></span>' : `<button class="bl-pay ${p ? 'on' : ''}" data-act="pay" data-b="${b.id}">${p ? '<svg><use href="#i-check"/></svg>' : 'Plati'}</button>`}
  </div>`;
}
function billSheet(id, gId, focusAmount) {
  const src = id && billOf(id);
  const b = src ? { ...src } : { id: uid(), g: gId || 'racuni', name: '', e: '🧾', a: 0, d: null, end: '' };
  const p = src && paidOf()[src.id];
  openSheet(`
    <div class="sh-head"><button class="sh-e pick" id="be" style="--c:${BG[b.g].c}" aria-label="Promeni ikonicu">${b.e}</button>
      <div><b>${src ? esc(b.name) : 'Nova stavka'}</b><small>${BG[b.g].name} · ${ymLabel(month)}</small></div>
      <button class="ibtn" data-act="close" aria-label="Zatvori"><svg><use href="#i-x"/></svg></button></div>
    <div class="emoji-grid" id="beg" hidden>${window.KORPA_RACUNI_EMOJI.map(x => `<button data-e="${x}">${x}</button>`).join('')}</div>
    ${src ? `<div class="paybox ${p ? 'on' : ''}">
      <label class="fld"><span>${p ? 'Plaćeno za ' + ymLabel(month) : 'Iznos za ' + ymLabel(month) + ' (din)'}</span>
        <input id="pa" inputmode="decimal" value="${p ? fmtQ(p.a) : b.a ? fmtQ(b.a) : ''}" placeholder="0" ${p ? 'disabled' : ''}></label>
      <button class="btn ${p ? 'ghost' : 'primary'} wide" id="bpay"><svg><use href="#i-${p ? 'undo' : 'check'}"/></svg>${p ? 'Poništi plaćanje' : 'Označi kao plaćeno'}</button></div>` : ''}
    <label class="fld"><span>Naziv</span><input id="bn" value="${esc(b.name)}" placeholder="npr. Vrtić" autocomplete="off"></label>
    <div class="grid2">
      <label class="fld"><span>Grupa</span><select id="bG">${Object.entries(BG).map(([k, G]) => `<option value="${k}" ${k === b.g ? 'selected' : ''}>${G.e} ${G.name}</option>`).join('')}</select></label>
      <label class="fld"><span>Mesečni iznos (din)</span><input id="ba" inputmode="decimal" value="${b.a ? fmtQ(b.a) : ''}" placeholder="0"></label></div>
    <div class="grid2">
      <label class="fld"><span>Rok plaćanja (dan)</span><input id="bd" inputmode="numeric" value="${b.d || ''}" placeholder="npr. 15"></label>
      <label class="fld"><span>Poslednja rata</span><input id="bE" type="month" value="${esc(b.end)}"></label></div>
    <div class="row2">${src ? '<button class="btn danger" id="bdel"><svg><use href="#i-trash"/></svg>Obriši</button>' : '<button class="btn ghost" data-act="close">Otkaži</button>'}
      <button class="btn primary" id="bok"><svg><use href="#i-check"/></svg>Sačuvaj</button></div>
  `, sh => {
    const be = $('#be', sh);
    $('#bG', sh).onchange = e => be.style.setProperty('--c', BG[e.target.value].c);
    if (!src) setTimeout(() => $('#bn', sh).focus(), 260);
    else if (focusAmount) setTimeout(() => $('#ba', sh).focus(), 260);
    sh.onclick = e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.id === 'be') $('#beg', sh).hidden = !$('#beg', sh).hidden;
      if (t.dataset.e) { b.e = t.dataset.e; be.textContent = b.e; $('#beg', sh).hidden = true; }
      if (t.id === 'bpay') {
        if (p) { delete S.months[month].paid[src.id]; save(); closeSheet(); render(); return toast('Plaćanje je poništeno'); }
        const a = num($('#pa', sh).value) || num($('#ba', sh).value);
        if (!a) { $('#pa', sh).focus(); return toast('Upiši iznos'); }
        if (!src.a) src.a = a;
        closeSheet(); markPaid(src, a);
      }
      if (t.id === 'bok') {
        const name = $('#bn', sh).value.trim(); if (!name) return toast('Upiši naziv');
        const d = Math.round(num($('#bd', sh).value)), end = $('#bE', sh).value.trim();
        Object.assign(b, { name, g: $('#bG', sh).value, a: num($('#ba', sh).value), d: d >= 1 && d <= 31 ? d : null, end: /^\d{4}-\d{2}$/.test(end) ? end : '' });
        if (src) Object.assign(src, b); else S.bills.push(b);
        save(); closeSheet(); render(); toast(`${b.e} ${name} — sačuvano`);
      }
      if (t.id === 'bdel' && confirm(`Obrisati „${b.name}“? Ranija plaćanja ostaju u statistici.`)) {
        S.bills = S.bills.filter(x => x.id !== b.id); save(); closeSheet(); render(); toast('Stavka je obrisana');
      }
    };
  });
}

/* ---------- Statistika ---------- */
function renderStat() {
  const log = logOf(), spent = spentOf(), plan = planTotal();
  const useSpent = spent > 0;
  const rows = S.groups.map(g => ({
    g, plan: S.items.filter(i => i.g === g.id).reduce((a, i) => a + i.q * i.p, 0),
    spent: log.filter(r => r.g === g.id).reduce((a, r) => a + r.q * r.p, 0),
  }));
  const other = log.filter(r => !S.groups.some(g => g.id === r.g)).reduce((a, r) => a + r.q * r.p, 0);
  if (other) rows.push({ g: groupOf(''), plan: 0, spent: other });
  const base = useSpent ? spent : plan || 1;
  let acc = 0;
  const cone = rows.map(r => { const v = useSpent ? r.spent : r.plan; const a = acc; acc += v / base * 100; return `${r.g.c} ${a}% ${acc}%`; }).join(',');
  const parts = [
    { e: '🛒', n: 'Korpa', c: '#0f766e', v: spent, pl: plan },
    { e: BG.krediti.e, n: BG.krediti.name, c: BG.krediti.c, v: paidSum(month, 'krediti'), pl: billsPlan(month, 'krediti') },
    { e: BG.racuni.e, n: BG.racuni.name, c: BG.racuni.c, v: paidSum(month, 'racuni'), pl: billsPlan(month, 'racuni') },
  ];
  const tv = parts.reduce((a, x) => a + x.v, 0), tp = parts.reduce((a, x) => a + x.pl, 0);
  let h = `<div class="card"><div class="card-t">Svi troškovi <small>${ymLabel(month)}</small></div>
    <div class="total-big"><b>${din(tv)}</b><small>od planiranih ${din(tp)}</small></div>
    <div class="stack">${parts.map(x => x.v ? `<i style="flex:${x.v};background:${x.c}"></i>` : '').join('') || '<i style="flex:1;background:var(--line)"></i>'}</div>
    ${parts.map(x => { const pc = x.pl ? x.v / x.pl * 100 : (x.v ? 100 : 0);
      return `<div class="pv" style="--c:${x.c}"><div class="pv-t"><span>${x.e} ${x.n}</span><span><b>${fmtN(x.v)}</b> / ${fmtN(x.pl)} din</span></div>
      <div class="pv-bar ${pc > 100 ? 'over' : ''}"><i style="width:${Math.min(100, pc)}%"></i></div></div>`; }).join('')}
  </div>
  <div class="card">
    <div class="card-t">${useSpent ? 'Potrošnja po grupama' : 'Plan po grupama'} <small>${ymLabel(month)}</small></div>
    <div class="donut-wrap"><div class="donut" style="background:conic-gradient(${cone || 'var(--line) 0 100%'})"><div><b>${fmtN(useSpent ? spent : plan)}</b><small>din</small></div></div>
    <div class="legend">${rows.filter(r => r.plan || r.spent).map(r => {
      const v = useSpent ? r.spent : r.plan;
      return `<div><i style="background:${r.g.c}"></i><span>${r.g.e} ${esc(r.g.name)}</span><b>${Math.round(v / base * 100)}%</b></div>`; }).join('')}</div></div>
  </div>
  <div class="card"><div class="card-t">Plan i potrošnja</div>${rows.filter(r => r.plan || r.spent).map(r => {
    const pct = r.plan ? r.spent / r.plan * 100 : (r.spent ? 100 : 0);
    return `<div class="pv" style="--c:${r.g.c}"><div class="pv-t"><span>${r.g.e} ${esc(r.g.name)}</span><span><b>${fmtN(r.spent)}</b> / ${fmtN(r.plan)} din</span></div>
      <div class="pv-bar ${pct > 100 ? 'over' : ''}"><i style="width:${Math.min(100, pct)}%"></i></div></div>`; }).join('')}
  </div>`;

  // ukućani
  if (S.members.length && log.length) {
    const per = {}; log.forEach(r => { const k = r.by && member(r.by) ? r.by : '_'; per[k] = (per[k] || 0) + r.q * r.p; });
    const max = Math.max(...Object.values(per), 1);
    h += `<div class="card"><div class="card-t">Ko je koliko kupio</div>${[...S.members, { id: '_', name: 'Bez imena', c: '#94a3b8' }].filter(m => per[m.id]).map(m =>
      `<div class="mrow"><i class="av" style="background:${m.c}">${esc(initial(m.name))}</i><div><div class="pv-t"><span>${esc(m.name)}</span><b>${din(per[m.id])}</b></div>
       <div class="pv-bar" style="--c:${m.c}"><i style="width:${per[m.id] / max * 100}%"></i></div></div></div>`).join('')}</div>`;
  }

  // poslednjih 6 meseci
  const ks = [5, 4, 3, 2, 1, 0].map(d => ymShift(month, -d));
  const vals = ks.map(k => spentOf(k) + paidSum(k)), mx = Math.max(tp, ...vals, 1);
  h += `<div class="card"><div class="card-t">Poslednjih 6 meseci — sve ukupno <small>linija = plan</small></div>
    <div class="cols" style="--pl:${tp / mx * 100}%">${ks.map((k, j) =>
      `<div class="col ${k === month ? 'cur' : ''}"><span class="cv">${vals[j] ? fmtQ(+(vals[j] / 1000).toFixed(vals[j] < 10000 ? 1 : 0)) + 'k' : '·'}</span><div class="ba"><i style="height:${vals[j] / mx * 100}%" class="${vals[j] > tp ? 'over' : ''}"></i></div><small>${MES[+k.split('-')[1] - 1].slice(0, 3)}</small></div>`).join('')}</div></div>`;

  // najskuplji artikli
  const top = [...S.items].sort((a, b) => b.q * b.p - a.q * a.p).slice(0, 6);
  h += `<div class="card"><div class="card-t">Najveće stavke u planu</div>${top.map((i, k) =>
    `<div class="toprow"><span class="rk">${k + 1}</span><span class="te">${i.e}</span><span class="tn">${esc(i.name)}<small>${fmtQ(i.q)} ${esc(i.u)} × ${fmtN(i.p)} din</small></span><b>${din(i.q * i.p)}</b></div>`).join('')}</div>`;

  // dnevnik
  if (log.length) {
    h += `<div class="card"><div class="card-t">Poslednje kupovine</div>${log.slice(-8).reverse().map(r => {
      const d = new Date(r.t), m = member(r.by);
      return `<div class="toprow"><span class="te">${r.e}</span><span class="tn">${esc(r.n)}<small>${d.getDate()}.${d.getMonth() + 1}. ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}${m ? ' · ' + esc(m.name) : ''}</small></span><b>${fmtQ(r.q)} × ${fmtN(r.p)}</b></div>`; }).join('')}</div>`;
  }
  $('#v-stat').innerHTML = h;
}

/* ---------- Podešavanja ---------- */
function renderPod() {
  const tema = localStorage.getItem('korpa.tema') || 'auto';
  $('#v-pod').innerHTML = `
  <div class="card"><div class="card-t">Ukućani</div>
    <div class="chips">${S.members.map(m => `<span class="chip mem ${m.id === S.active ? 'on' : ''}"><i style="background:${m.c}">${esc(initial(m.name))}</i>${esc(m.name)}</span>`).join('') || '<small class="muted">Još nema ukućana.</small>'}</div>
    <button class="btn ghost wide" data-act="members"><svg><use href="#i-user"/></svg>Uredi ukućane</button></div>
  <div class="card"><div class="card-t">Izgled</div>
    <div class="seg">${[['auto','Auto'],['light','Svetla'],['dark','Tamna']].map(([k, l]) => `<button class="${tema === k ? 'on' : ''}" data-act="tema" data-k="${k}">${l}</button>`).join('')}</div></div>
  <div class="card"><div class="card-t">Deljenje</div>
    <button class="btn ghost wide" data-act="sharelist"><svg><use href="#i-share"/></svg>Pošalji listu za kupovinu</button>
    <button class="btn ghost wide" data-act="shareplan"><svg><use href="#i-link"/></svg>Pošalji plan ukućanima (link)</button>
    <small class="muted">Link prenosi artikle, cene i ukućane na drugi telefon. Kupovine se vode na svakom telefonu posebno.</small>
    <div class="fld"><span>Dobio si link? Nalepi ga ovde (instalirana aplikacija ne otvara linkove sama)</span>
      <div class="addrow"><input id="planLink" placeholder="https://tr1fa.github.io/Korpa/#…" autocomplete="off" inputmode="url"><button class="btn ghost" data-act="importlink">Uvezi</button></div></div></div>
  <div class="card"><div class="card-t">Podaci</div>
    <button class="btn ghost wide" data-act="csv"><svg><use href="#i-download"/></svg>Izvoz za Excel — ${ymLabel(month)}</button>
    <button class="btn ghost wide" data-act="backup"><svg><use href="#i-download"/></svg>Rezervna kopija (sve)</button>
    <label class="btn ghost wide"><svg><use href="#i-upload"/></svg>Vrati iz rezervne kopije<input type="file" id="restore" accept=".json,application/json" hidden></label>
    <button class="btn ghost wide" data-act="clearmonth"><svg><use href="#i-refresh"/></svg>Obriši kupovine — ${ymLabel(month)}</button>
    <button class="btn danger wide" data-act="reset"><svg><use href="#i-trash"/></svg>Vrati početni plan iz Excela</button></div>
  <p class="foot">Korpa ${VERZIJA} · podaci ostaju samo na ovom telefonu</p>`;
  $('#restore').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    f.text().then(t => {
      const d = JSON.parse(t); if (!d || !Array.isArray(d.items)) throw 0;
      if (!confirm('Zameniti sve podatke na ovom telefonu podacima iz kopije?')) return;
      S = d; S.months = S.months || {}; S.members = S.members || []; S.collapsed = S.collapsed || {};
      if (!Array.isArray(S.bills)) S.bills = seedBills();
      S.rmap = S.rmap || {};
      save(); render(); toast('Podaci su vraćeni');
    }).catch(() => toast('Fajl nije ispravna rezervna kopija'));
  };
}

function memberSheet(welcome) {
  const draw = () => `
    <div class="sh-head"><span class="sh-e" style="--c:#0f766e">${welcome ? '👋' : '👨‍👩‍👧'}</span>
      <div><b>${welcome ? 'Dobro došli u Korpu' : 'Ukućani'}</b><small>${welcome ? 'Mesečna korpa iz Excela je već učitana.' : 'Dodirni ime — ta osoba sada kupuje'}</small></div>
      <button class="ibtn" data-act="close" aria-label="Zatvori"><svg><use href="#i-x"/></svg></button></div>
    ${welcome ? '<p class="muted">Ko je u domaćinstvu? Svaka kupovina pamti ko je kupio, pa u statistici vidite ko je koliko potrošio. Može i kasnije, iz Podešavanja.</p>' : ''}
    <div class="mlist">${S.members.map(m => `<div class="mitem ${m.id === S.active ? 'on' : ''}">
      <button class="mpick" data-pick="${m.id}"><i class="av" style="background:${m.c}">${esc(initial(m.name))}</i>${esc(m.name)}${m.id === S.active ? '<svg><use href="#i-check"/></svg>' : ''}</button>
      <button class="ibtn" data-del="${m.id}" aria-label="Ukloni"><svg><use href="#i-trash"/></svg></button></div>`).join('')}</div>
    <div class="addrow"><input id="mn" placeholder="Ime ukućana" autocomplete="off"><button class="btn primary" id="madd"><svg><use href="#i-plus"/></svg>Dodaj</button></div>
    ${welcome ? '<button class="btn primary wide" data-act="close">Počni kupovinu</button>' : ''}`;
  openSheet(draw(), sh => {
    const redraw = () => { sh.innerHTML = draw(); save(); renderTop(); if (view === 'pod') renderPod(); };
    const add = () => {
      const n = $('#mn', sh).value.trim(); if (!n) return;
      const m = { id: uid(), name: n, c: PAL[(S.members.length + 1) % PAL.length] };
      S.members.push(m); if (!S.active) S.active = m.id; redraw(); $('#mn', sh).focus();
    };
    sh.onkeydown = e => { if (e.key === 'Enter' && e.target.id === 'mn') add(); };
    sh.onclick = e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.id === 'madd') add();
      if (t.dataset.pick) { S.active = t.dataset.pick; redraw(); toast('Kupuje: ' + member(S.active).name); }
      if (t.dataset.del) {
        const m = member(t.dataset.del);
        if (confirm(`Ukloniti ${m.name}?`)) { S.members = S.members.filter(x => x.id !== m.id); if (S.active === m.id) S.active = S.members[0] ? S.members[0].id : null; redraw(); }
      }
    };
  });
}

const b64e = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

function sharePlan() {
  const d = { g: S.groups.map(g => [g.id, g.name, g.e, g.c]), i: S.items.map(i => [i.g, i.name, i.q, i.p, i.u, i.e]), m: S.members.map(m => [m.name, m.c]), b: S.bills.map(b => [b.g, b.name, b.e, b.a, b.d, b.end]) };
  const url = location.origin + location.pathname + '#plan=' + b64e(JSON.stringify(d));
  if (navigator.share) navigator.share({ title: 'Korpa — naš mesečni plan', text: 'Otvori link da učitaš naš mesečni plan u Korpu:', url }).catch(() => {});
  else navigator.clipboard.writeText(url).then(() => toast('Link je kopiran'), () => prompt('Kopiraj link:', url));
}
function importPlanFromHash() {
  const m = location.hash.match(/^#(plan|dodaj)=([A-Za-z0-9_-]+)/); if (!m) return;
  history.replaceState(null, '', location.pathname);
  importPlan(m[1], m[2]);
}
// "dodaj" = samo dodaje grupe/artikle/račune koji ne postoje (po nazivu); ništa ne briše i ne menja
function mergePlan(d) {
  const same = (a, b) => norm(a) === norm(b), gmap = {}, newG = [], newI = [], newB = [];
  (d.g || []).forEach(([id, name, e, c]) => {
    const g = S.groups.find(x => x.id === id || same(x.name, name)) || newG.find(x => same(x.name, name));
    if (g) { gmap[id] = g.id; return; }
    const ng = { id: S.groups.some(x => x.id === id) ? uid() : id, name, e, c }; newG.push(ng); gmap[id] = ng.id;
  });
  (d.i || []).forEach(([g, name, q, p, u, e]) => {
    if (!S.items.some(x => same(x.name, name)) && !newI.some(x => same(x.name, name))) newI.push({ id: uid(), g: gmap[g] || g, name, q, p, u, e });
  });
  (d.b || []).forEach(([g, name, e, a, dd, end]) => {
    if (BG[g] && !S.bills.some(x => same(x.name, name))) newB.push({ id: uid(), g, name, e, a, d: dd, end });
  });
  if (!newI.length && !newB.length && !newG.length) return toast('Sve iz linka već postoji u korpi');
  const list = [...newI, ...newB].map(x => x.name);
  if (!confirm(`Dodati u korpu${newG.length ? ' (nove grupe: ' + newG.map(g => g.name).join(', ') + ')' : ''}:\n\n• ${list.join('\n• ')}\n\nPostojeće stavke se ne menjaju.`)) return;
  S.groups.push(...newG); S.items.push(...newI); S.bills.push(...newB);
  localStorage.setItem('korpa.welcomed', '1');
  save(); render(); toast(`Dodato: ${list.length} ${stavki(list.length)} ✔`);
}
function importPlan(kind, code) {
  try {
    const d = JSON.parse(b64d(code));
    if (kind === 'dodaj') return mergePlan(d);
    if (!confirm(`Učitati deljeni plan (${d.i.length} artikala, ${d.g.length} grupa)? Tvoj trenutni plan se menja, kupovine ostaju.`)) return;
    S.groups = d.g.map(([id, name, e, c]) => ({ id, name, e, c }));
    S.items = d.i.map(([g, name, q, p, u, e]) => ({ id: uid(), g, name, q, p, u, e }));
    if (d.b) {
      const old = S.bills;  // isti naziv = isti ID, da plaćanja ostanu vezana
      S.bills = d.b.map(([g, name, e, a, dd, end]) => ({ id: (old.find(o => o.name === name) || { id: uid() }).id, g, name, e, a, d: dd, end }));
    }
    if (d.m && d.m.length) {
      const old = S.members;
      S.members = d.m.map(([name, c]) => old.find(o => o.name === name) || { id: uid(), name, c });
      if (!member(S.active)) S.active = null;
    }
    localStorage.setItem('korpa.welcomed', '1');
    save(); render(); toast('Plan je učitan ✔');
    if (!S.active && S.members.length) setTimeout(() => memberSheet(false), 400);
  } catch (e) { toast('Link nije ispravan'); }
}

function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function exportCsv() {
  const b = boughtMap(), sp = {};
  logOf().forEach(r => sp[r.i] = (sp[r.i] || 0) + r.q * r.p);
  const q = v => '"' + String(v).replace(/"/g, '""') + '"', nn = v => String(+(+v).toFixed(2)).replace('.', ',');
  const rows = [['Grupa', 'Artikal', 'Jedinica', 'Plan kol.', 'Cena (din)', 'Plan (din)', 'Kupljeno kol.', 'Potrošeno (din)']];
  S.groups.forEach(g => S.items.filter(i => i.g === g.id).forEach(i =>
    rows.push([g.name, i.name, i.u, nn(i.q), nn(i.p), nn(i.q * i.p), nn(b[i.id] || 0), nn(sp[i.id] || 0)])));
  rows.push(['UKUPNO KORPA', '', '', '', '', nn(planTotal()), '', nn(spentOf())]);
  const paid = paidOf();
  rows.push([], ['Grupa', 'Kredit / račun', 'Rok (dan)', 'Poslednja rata', '', 'Mesečno (din)', 'Plaćeno', 'Plaćeno (din)']);
  S.bills.forEach(b => rows.push([BG[b.g].name, b.name, b.d || '', b.end, '', nn(b.a), paid[b.id] ? 'da' : 'ne', nn(paid[b.id] ? paid[b.id].a : 0)]));
  rows.push(['UKUPNO KREDITI I RAČUNI', '', '', '', '', nn(billsPlan()), '', nn(paidSum())]);
  download(`Korpa ${month}.csv`, '﻿' + rows.map(r => r.map(q).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
}

/* ---------- skeniranje fiskalnog računa (QR → PURS → stavke) ---------- */
const RACUN_API = 'https://wsizwmgcnxhmzwwwzcwh.supabase.co/functions/v1/korpa-racun';
const CYR = { а:'a',б:'b',в:'v',г:'g',д:'d',ђ:'dj',е:'e',ж:'z',з:'z',и:'i',ј:'j',к:'k',л:'l',љ:'lj',м:'m',н:'n',њ:'nj',о:'o',
  п:'p',р:'r',с:'s',т:'t',ћ:'c',у:'u',ф:'f',х:'h',ц:'c',ч:'c',џ:'dz',ш:'s' };
const norm = s => String(s).toLowerCase().replace(/[а-шђјљњћџ]/g, c => CYR[c] || c).replace(/đ/g, 'dj')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const cleanName = n => String(n).replace(/\s*\([^()]{1,3}\)\s*$/, '').split('/')
  .filter((s, k) => k === 0 || !/^\s*(kom|kom\.|kg|l|pak|g|ml|\d+)\s*$/i.test(s)).join('/').replace(/^\d{4,}\s+/, '').trim();
const stavki = n => (n % 10 === 1 && n % 100 !== 11 ? 'stavka' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'stavke' : 'stavki');
const fmt2 = v => { const s = (Math.round(Math.abs(+v || 0) * 100) / 100).toFixed(2).split('.'); return (v < 0 ? '−' : '') + fmtN(+s[0]) + ',' + s[1]; };
let jsqrP;
const loadJsQR = () => jsqrP || (jsqrP = new Promise((ok, err) => {
  const s = document.createElement('script'); s.src = 'vendor/jsQR.min.js';
  s.onload = () => ok(window.jsQR); s.onerror = () => { jsqrP = null; err(new Error('Čitač QR koda nije učitan — proveri internet.')); };
  document.head.appendChild(s);
}));
async function decodeQR(file) {
  const src = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, err) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => err(new Error('Slika nije mogla da se otvori.')); i.src = src; });
    if ('BarcodeDetector' in window) {
      try { const r = await new window.BarcodeDetector({ formats: ['qr_code'] }).detect(img); if (r[0]) return r[0].rawValue; } catch (e) {}
    }
    const jsQR = await loadJsQR();
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    const W = img.naturalWidth, H = img.naturalHeight; let last = 0;
    for (const max of [1400, 2200, 900, 3200]) {
      const k = Math.min(1, max / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k);
      if (w === last) continue; last = w;
      c.width = w; c.height = h; x.drawImage(img, 0, 0, w, h);
      const r = jsQR(x.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'attemptBoth' });
      if (r && r.data) return r.data;
    }
    return null;
  } finally { URL.revokeObjectURL(src); }
}
function parseJournal(j) {  // rezerva ako PURS ne vrati spisak stavki
  const L = String(j).split(/\r?\n/), out = [];
  let i = L.findIndex(l => /^(Назив|Naziv)\s+(Цена|Cena)/.test(l.trim()));
  if (i < 0) return out;
  let name = '', prev = 0;
  const n = v => parseFloat(v.replace(/\./g, '').replace(',', '.'));
  for (i++; i < L.length; i++) {
    const l = L[i]; if (/^-{10,}/.test(l.trim())) break;
    const m = l.match(/^\s*(-?[\d.]+,\d{2})\s+(-?[\d.,]+)\s+(-?[\d.]+,\d{2})\s*$/);
    if (m) { out.push({ n: name.trim(), q: n(m[2]), p: n(m[1]), t: n(m[3]) }); name = ''; prev = 0; }
    else { name += prev >= 40 ? l.trimEnd() : (name ? ' ' : '') + l.trim(); prev = l.trimEnd().length; }
  }
  return out;
}
async function fetchReceipt(url) {
  if (!/^https:\/\/suf\.purs\.gov\.rs(:443)?\/v\/?\?vl=/.test(url)) throw new Error('Ovaj QR kod nije sa fiskalnog računa.');
  let r;
  try { r = await fetch(RACUN_API + '?u=' + encodeURIComponent(url)); } catch (e) { throw new Error('Nema interneta — pokušaj ponovo.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) throw new Error(d.error || 'Greška ' + r.status);
  if (!d.items || !d.items.length) d.items = parseJournal(d.journal || '');
  if (!d.items.length) throw new Error('Na računu nisu pronađene stavke.');
  return d;
}
function matchItem(name) {
  const key = norm(name), saved = S.rmap[key];
  if (saved && (saved === 'skip' || saved === 'other' || itemOf(saved))) return saved;
  const words = key.split(' ');
  let best = 'other', bs = 0;
  for (const it of S.items) {
    const iw = norm(it.name).split(' ').filter(w => w.length >= 3); if (!iw.length) continue;
    const hit = iw.filter(w => { const st = w.slice(0, Math.max(3, Math.min(5, w.length - 1))); return words.some(x => x.startsWith(st)); }).length;
    const sc = hit / iw.length + hit * 0.01;
    if (hit && sc >= 0.5 && sc > bs) { bs = sc; best = it.id; }
  }
  return best;
}

function scanSheet() {
  openSheet(`
    <div class="sh-head"><span class="sh-e" style="--c:#0f766e"><svg><use href="#i-scan"/></svg></span>
      <div><b>Skeniraj račun</b><small>stavke se same upisuju u korpu</small></div>
      <button class="ibtn" data-act="close" aria-label="Zatvori"><svg><use href="#i-x"/></svg></button></div>
    <p class="muted">Fotografiši <b>QR kod</b> sa dna fiskalnog računa — izbliza, oštro i ceo u kadru. Aplikacija preuzme stavke od Poreske uprave.</p>
    <label class="btn primary wide big"><svg><use href="#i-camera"/></svg>Fotografiši QR kod<input type="file" id="rfile" accept="image/*" hidden></label>
    <div class="or"><span>ili nalepi link sa računa</span></div>
    <div class="addrow"><input id="rurl" placeholder="https://suf.purs.gov.rs/v/?vl=…" autocomplete="off" inputmode="url"><button class="btn ghost" id="rgo">Učitaj</button></div>
    <div class="status" id="rst"></div>
  `, sh => {
    const st = $('#rst', sh);
    const say = (t, err) => { st.className = 'status' + (err ? ' err' : ''); st.innerHTML = err ? esc(t) : `<span class="spin"></span>${esc(t)}`; };
    const go = async url => {
      try { say('Preuzimam račun od Poreske uprave…'); const d = await fetchReceipt(url.trim()); receiptSheet(d); }
      catch (e) { say(e.message, true); }
    };
    $('#rfile', sh).onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try {
        say('Čitam QR kod…');
        const url = await decodeQR(f);
        if (!url) return say('QR kod nije pronađen. Slikaj samo QR kod, izbliza i oštro, pa probaj ponovo.', true);
        go(url);
      } catch (er) { say(er.message, true); }
    };
    $('#rgo', sh).onclick = () => { const v = $('#rurl', sh).value; v.trim() ? go(v) : $('#rurl', sh).focus(); };
  });
}

function receiptSheet(d) {
  const t = new Date(d.time), mk = isNaN(t) ? month : ym(t), when = isNaN(t) ? Date.now() : +t;
  const rc = d.number || String(when);
  const merged = {};
  d.items.forEach(x => {
    const name = cleanName(x.n) || x.n, k = norm(name);
    if (!merged[k]) merged[k] = { name, q: 0, t: 0 };
    merged[k].q += +x.q || 0; merged[k].t += +x.t || 0;
  });
  const lines = Object.values(merged).filter(l => l.q > 0 && l.t > 0).map(l => ({ ...l, map: matchItem(l.name), user: false }));
  const dup = Object.values(S.months).some(m => (m.log || []).some(r => r.rc === rc));
  const bad = d.transactionType === 1 ? 'Ovo je račun za refundaciju (povraćaj).' : d.invoiceType && d.invoiceType !== 0 ? 'Ovo nije običan račun (predračun, kopija ili obuka).' : '';
  const opts = sel => `<option value="skip" ${sel === 'skip' ? 'selected' : ''}>⏭ Preskoči</option>
    <option value="other" ${sel === 'other' ? 'selected' : ''}>🧾 Ostalo (samo trošak)</option>` +
    S.groups.map(g => `<optgroup label="${g.e} ${esc(g.name)}">${S.items.filter(i => i.g === g.id).map(i =>
      `<option value="${i.id}" ${sel === i.id ? 'selected' : ''}>${i.e} ${esc(i.name)}</option>`).join('')}</optgroup>`).join('');
  const isItem = v => v !== 'skip' && v !== 'other';
  openSheet(`
    <div class="sh-head"><span class="sh-e" style="--c:#0f766e">🧾</span>
      <div><b>${esc(d.shop || 'Fiskalni račun')}</b><small>${isNaN(t) ? '' : t.getDate() + '.' + (t.getMonth() + 1) + '.' + t.getFullYear() + '. ' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0') + ' · '}${lines.length} ${stavki(lines.length)} · ${fmt2(d.total ?? lines.reduce((a, l) => a + l.t, 0))} din</small></div>
      <button class="ibtn" data-act="close" aria-label="Zatvori"><svg><use href="#i-x"/></svg></button></div>
    ${dup ? '<div class="hint">⚠️ Ovaj račun je već unet. Ako ga dodaš ponovo, troškovi će se duplirati.</div>' : ''}
    ${bad ? `<div class="hint">⚠️ ${bad}</div>` : ''}
    <p class="muted">Proveri gde ide svaka stavka. Aplikacija pamti tvoj izbor za sledeći put.</p>
    <div class="rlines">${lines.map((l, k) => `<div class="rl ${isItem(l.map) ? '' : 'noq'} ${l.map === 'skip' ? 'skip' : ''}" data-k="${k}">
      <div class="rl-t"><b>${esc(l.name)}</b><span>${fmtQ(l.q)} × ${fmt2(l.t / l.q)} = <b>${fmt2(l.t)}</b></span></div>
      <div class="rl-m"><select data-k="${k}" aria-label="Artikal u korpi">${opts(l.map)}</select>
        <input data-q="${k}" inputmode="decimal" value="${fmtQ(l.q)}" aria-label="Količina u korpi"></div></div>`).join('')}</div>
    <div class="sh-total" id="rtot"></div>
    <button class="btn primary wide" id="rok"><svg><use href="#i-cart"/></svg>Dodaj u korpu — ${ymLabel(mk)}</button>
  `, sh => {
    const upd = () => {
      const on = lines.filter(l => l.map !== 'skip');
      $('#rtot', sh).innerHTML = `Dodaje se ${on.length} ${stavki(on.length)}: <b>${fmt2(on.reduce((a, l) => a + l.t, 0))} din</b>`;
    };
    upd();
    sh.onchange = e => {
      const k = e.target.dataset.k; if (k === undefined) return;
      const l = lines[k]; l.map = e.target.value; l.user = true;
      const row = e.target.closest('.rl'); row.classList.toggle('noq', !isItem(l.map)); row.classList.toggle('skip', l.map === 'skip'); upd();
    };
    $('#rok', sh).onclick = () => {
      const m = S.months[mk] || (S.months[mk] = { log: [] }), rows = [];
      lines.forEach((l, k) => {
        if (l.user || isItem(l.map)) S.rmap[norm(l.name)] = l.map;
        if (l.map === 'skip') return;
        const it = isItem(l.map) && itemOf(l.map);
        const q = it ? (num($(`[data-q="${k}"]`, sh).value) || l.q) : l.q;
        rows.push(it ? { i: it.id, n: it.name, e: it.e, g: it.g, q, p: l.t / q, by: S.active || null, t: when, rc, src: l.name }
                     : { i: null, n: l.name, e: '🧾', g: '', q, p: l.t / q, by: S.active || null, t: when, rc });
      });
      if (!rows.length) return toast('Sve stavke su preskočene');
      m.log.push(...rows); month = mk; save(); buzz(); closeSheet(); render();
      toast(`🧾 ${rows.length} ${stavki(rows.length)} · ${din(rows.reduce((a, r) => a + r.q * r.p, 0))} → ${ymLabel(mk)}`, () => {
        m.log = m.log.filter(r => !rows.includes(r)); save(); render();
      });
    };
  });
}

/* ---------- akcije ---------- */
const ACT = {
  buy: a => buySheet(a.dataset.i),
  buyall: a => { const i = itemOf(a.dataset.i), r = i.q - (boughtMap()[i.id] || 0); addPurchase(i, r > 0 ? +r.toFixed(2) : 1, i.p, S.active); },
  edit: a => editSheet(a.dataset.i),
  new: a => editSheet(null, a.dataset.g),
  group: a => groupSheet(a.dataset.g),
  bill: a => { const b = billOf(a.dataset.b); billSheet(b.id, null, !b.a); },
  newbill: a => billSheet(null, a.dataset.g),
  pay: a => {
    const b = billOf(a.dataset.b), m = S.months[month], p = m && m.paid && m.paid[b.id];
    if (p) { delete m.paid[b.id]; save(); render(); return toast(`${b.e} ${b.name} — plaćanje poništeno`, () => { m.paid[b.id] = p; save(); render(); }); }
    if (!b.a) return billSheet(b.id, null, true);
    markPaid(b, b.a);
  },
  collapse: a => { S.collapsed[a.dataset.g] = !S.collapsed[a.dataset.g]; save(); renderListBody(); },
  filter: a => { filter = a.dataset.k; document.querySelectorAll('[data-act="filter"]').forEach(x => x.classList.toggle('on', x === a)); renderListBody(); },
  share: shareList, sharelist: shareList, shareplan: sharePlan, scan: () => scanSheet(),
  importlink: () => {
    const m = $('#planLink').value.trim().match(/#(plan|dodaj)=([A-Za-z0-9_-]+)/);
    if (!m) return toast('To nije link iz Korpe');
    $('#planLink').value = ''; importPlan(m[1], m[2]);
  },
  close: () => closeSheet(),
  members: () => memberSheet(false),
  tema: a => {
    const k = a.dataset.k;
    if (k === 'auto') { localStorage.removeItem('korpa.tema'); delete document.documentElement.dataset.theme; }
    else { localStorage.setItem('korpa.tema', k); document.documentElement.dataset.theme = k; }
    renderPod();
  },
  csv: exportCsv,
  backup: () => download(`Korpa rezervna kopija ${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(S), 'application/json'),
  clearmonth: () => { if (logOf().length && confirm(`Obrisati sve kupovine za ${ymLabel(month)}? Plaćeni računi ostaju.`)) { S.months[month].log = []; save(); render(); toast('Kupovine su obrisane'); } },
  reset: () => { if (confirm('Vratiti početni plan iz Excela? Tvoje izmene plana se brišu (kupovine i ukućani ostaju).')) { Object.assign(S, seed()); save(); render(); toast('Početni plan je vraćen'); } },
};
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a) return;
  e.stopPropagation(); const f = ACT[a.dataset.act]; if (f) f(a, e);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeSheet();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('tile') && e.target.dataset.act) { e.preventDefault(); e.target.click(); }
});

/* ---------- list (bottom sheet), toast ---------- */
let sheetT;
function openSheet(html, mount) {
  const sh = $('#sheet'), sc = $('#scrim');
  clearTimeout(sheetT); sh.onclick = sh.onkeydown = null; hideToast();
  sh.innerHTML = '<div class="grab"></div><div class="sh-body"></div>';
  const body = sh.lastChild; body.innerHTML = html;
  sh.hidden = sc.hidden = false;
  requestAnimationFrame(() => { sh.classList.add('open'); sc.classList.add('open'); });
  if (mount) mount(body);
}
function closeSheet() {
  const sh = $('#sheet'), sc = $('#scrim'); if (sh.hidden) return;
  sh.classList.remove('open'); sc.classList.remove('open');
  sheetT = setTimeout(() => { sh.hidden = sc.hidden = true; sh.innerHTML = ''; }, 250);
}
$('#scrim').onclick = closeSheet;

let toastT;
function toast(msg, undo) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button><svg><use href="#i-undo"/></svg>Poništi</button>' : ''}`;
  t.hidden = false; requestAnimationFrame(() => t.classList.add('show'));
  if (undo) t.querySelector('button').onclick = () => { undo(); hideToast(); };
  clearTimeout(toastT); toastT = setTimeout(hideToast, undo ? 4500 : 2600);
}
function hideToast() { const t = $('#toast'); t.classList.remove('show'); setTimeout(() => { if (!t.classList.contains('show')) t.hidden = true; }, 250); }

/* ---------- navigacija ---------- */
function render() {
  renderTop();
  if (view === 'lista') renderLista();
  if (view === 'budzet') renderBudzet();
  if (view === 'racuni') renderRacuni();
  if (view === 'stat') renderStat();
  if (view === 'pod') renderPod();
  $('#fab').hidden = !['lista', 'budzet', 'racuni'].includes(view);
}
function go(v) {
  view = v;
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  document.querySelectorAll('.view').forEach(s => s.hidden = s.id !== 'v-' + v);
  render(); window.scrollTo({ top: 0 });
}
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => go(b.dataset.v));
$('#mPrev').onclick = () => { month = ymShift(month, -1); render(); };
$('#mNext').onclick = () => { month = ymShift(month, 1); render(); };
$('#btnMember').onclick = () => memberSheet(false);
$('#fab').onclick = () => view === 'racuni' ? billSheet(null) : editSheet(null);

importPlanFromHash();
render();
if (!localStorage.getItem('korpa.welcomed') && !S.members.length) {
  localStorage.setItem('korpa.welcomed', '1');
  setTimeout(() => memberSheet(true), 500);
}
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
