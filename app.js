/* Korpa — mesečna potrošačka korpa (PWA, bez servera; podaci ostaju na telefonu) */
(() => {
'use strict';
const VERZIJA = '1.0';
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
  return s;
}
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
  let h = `<div class="card">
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
  const vals = ks.map(k => spentOf(k)), mx = Math.max(plan, ...vals, 1);
  h += `<div class="card"><div class="card-t">Poslednjih 6 meseci <small>linija = plan</small></div>
    <div class="cols" style="--pl:${plan / mx * 100}%">${ks.map((k, j) =>
      `<div class="col ${k === month ? 'cur' : ''}"><span class="cv">${vals[j] ? fmtQ(+(vals[j] / 1000).toFixed(vals[j] < 10000 ? 1 : 0)) + 'k' : '·'}</span><div class="ba"><i style="height:${vals[j] / mx * 100}%" class="${vals[j] > plan ? 'over' : ''}"></i></div><small>${MES[+k.split('-')[1] - 1].slice(0, 3)}</small></div>`).join('')}</div></div>`;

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
    <small class="muted">Link prenosi artikle, cene i ukućane na drugi telefon. Kupovine se vode na svakom telefonu posebno.</small></div>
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
  const d = { g: S.groups.map(g => [g.id, g.name, g.e, g.c]), i: S.items.map(i => [i.g, i.name, i.q, i.p, i.u, i.e]), m: S.members.map(m => [m.name, m.c]) };
  const url = location.origin + location.pathname + '#plan=' + b64e(JSON.stringify(d));
  if (navigator.share) navigator.share({ title: 'Korpa — naš mesečni plan', text: 'Otvori link da učitaš naš mesečni plan u Korpu:', url }).catch(() => {});
  else navigator.clipboard.writeText(url).then(() => toast('Link je kopiran'), () => prompt('Kopiraj link:', url));
}
function importPlanFromHash() {
  const m = location.hash.match(/^#plan=(.+)$/); if (!m) return;
  history.replaceState(null, '', location.pathname);
  try {
    const d = JSON.parse(b64d(m[1]));
    if (!confirm(`Učitati deljeni plan (${d.i.length} artikala, ${d.g.length} grupa)? Tvoj trenutni plan se menja, kupovine ostaju.`)) return;
    S.groups = d.g.map(([id, name, e, c]) => ({ id, name, e, c }));
    S.items = d.i.map(([g, name, q, p, u, e]) => ({ id: uid(), g, name, q, p, u, e }));
    if (d.m && d.m.length) {
      const old = S.members;
      S.members = d.m.map(([name, c]) => old.find(o => o.name === name) || { id: uid(), name, c });
      if (!member(S.active)) S.active = null;
    }
    localStorage.setItem('korpa.welcomed', '1');
    save(); toast('Plan je učitan ✔');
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
  rows.push(['UKUPNO', '', '', '', '', nn(planTotal()), '', nn(spentOf())]);
  download(`Korpa ${month}.csv`, '﻿' + rows.map(r => r.map(q).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
}

/* ---------- akcije ---------- */
const ACT = {
  buy: a => buySheet(a.dataset.i),
  buyall: a => { const i = itemOf(a.dataset.i), r = i.q - (boughtMap()[i.id] || 0); addPurchase(i, r > 0 ? +r.toFixed(2) : 1, i.p, S.active); },
  edit: a => editSheet(a.dataset.i),
  new: a => editSheet(null, a.dataset.g),
  group: a => groupSheet(a.dataset.g),
  collapse: a => { S.collapsed[a.dataset.g] = !S.collapsed[a.dataset.g]; save(); renderListBody(); },
  filter: a => { filter = a.dataset.k; document.querySelectorAll('[data-act="filter"]').forEach(x => x.classList.toggle('on', x === a)); renderListBody(); },
  share: shareList, sharelist: shareList, shareplan: sharePlan,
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
  clearmonth: () => { if (logOf().length && confirm(`Obrisati sve kupovine za ${ymLabel(month)}?`)) { delete S.months[month]; save(); render(); toast('Kupovine su obrisane'); } },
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
  if (view === 'stat') renderStat();
  if (view === 'pod') renderPod();
  $('#fab').hidden = !(view === 'lista' || view === 'budzet');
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
$('#fab').onclick = () => editSheet(null);

importPlanFromHash();
render();
if (!localStorage.getItem('korpa.welcomed') && !S.members.length) {
  localStorage.setItem('korpa.welcomed', '1');
  setTimeout(() => memberSheet(true), 500);
}
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
