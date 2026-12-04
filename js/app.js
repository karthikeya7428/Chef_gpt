'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const S = { pantry: store.get('chefgpt-pantry', []), favs: store.get('chefgpt-favs', []), list: store.get('chefgpt-list', []),
  cat: 'All', showFavs: false, open: null, scale: 1 };
const STAPLE = /^(salt|black pepper|water|oil|olive oil)$/;
const norm = s => s.toLowerCase().trim().replace(/s$/, '');
const CUISINE_HUE = {};
RECIPES.forEach((r, i) => { r.id = i; });
[...new Set(RECIPES.map(r => r.cuisine))].sort().forEach((c, i) => CUISINE_HUE[c] = (i * 47 + 12) % 360);

// ---------- matching ----------
function match(r) {
  const need = r.ing.filter(i => !STAPLE.test(i.name));
  const have = need.filter(i => S.pantry.some(p => { const a = norm(i.name), b = norm(p); return b.length > 2 && (a.includes(b) || b.includes(a)); }));
  return { have: new Set(have.map(i => i.name)), pct: need.length ? Math.round(have.length / need.length * 100) : 0 };
}
function visible() {
  const q = $('#search').value.toLowerCase().trim(), cu = $('#cuisine').value, di = $('#diet').value, so = $('#sort').value;
  let list = RECIPES.filter(r =>
    (!S.showFavs || S.favs.includes(r.id)) &&
    (S.cat === 'All' || r.cat === S.cat) && (cu === 'All' || r.cuisine === cu) &&
    (di === 'all' || (di === 'veg' ? r.diet !== 'non' : r.diet === di)) &&
    (!q || (r.name + ' ' + r.cuisine + ' ' + r.ing.map(i => i.name).join(' ')).toLowerCase().includes(q)));
  list = list.map(r => ({ r, m: match(r) }));
  if (S.pantry.length) list = list.filter(x => x.m.pct > 0);
  const f = { match: (a, b) => b.m.pct - a.m.pct || a.r.prep + a.r.cook - b.r.prep - b.r.cook,
    time: (a, b) => a.r.prep + a.r.cook - b.r.prep - b.r.cook, cal: (a, b) => a.r.nutrition.kcal - b.r.nutrition.kcal,
    name: (a, b) => a.r.name.localeCompare(b.r.name) }[so];
  return list.sort(f);
}

// ---------- render ----------
const dietLabel = d => ({ vegan: '🌱 Vegan', veg: '🥦 Vegetarian', non: '🍖 Non-veg' })[d];
const art = r => `style="--h:${CUISINE_HUE[r.cuisine]}"`;
function render() {
  const items = visible();
  $('#resultCount').textContent = `${items.length} recipe${items.length === 1 ? '' : 's'}` + (S.pantry.length ? ` using ${S.pantry.join(', ')}` : '') + (S.showFavs ? ' · favorites only' : '');
  $('#empty').hidden = items.length > 0;
  $('#grid').innerHTML = items.map(({ r, m }) => `
   <div class="card" tabindex="0" role="button" data-id="${r.id}" aria-label="Open ${esc(r.name)}">
    <div class="art" ${art(r)}><span>${r.emoji}</span><span class="tag">${dietLabel(r.diet)}</span>
     <button class="heart ${S.favs.includes(r.id) ? 'on' : ''}" data-fav="${r.id}" aria-label="Toggle favorite">${S.favs.includes(r.id) ? '♥' : '♡'}</button></div>
    <div class="cbody"><h3>${esc(r.name)}</h3>
     <div class="meta"><span>${r.cuisine}</span><span>⏱ ${r.prep + r.cook} min</span><span>🔥 ${r.nutrition.kcal} kcal</span></div>
     ${S.pantry.length ? `<div class="mt">You have ${m.pct}% of the ingredients</div><div class="bar"><i style="width:${m.pct}%"></i></div>` : `<div class="mt">${r.cat} · serves ${r.serv}</div>`}
    </div></div>`).join('');
  $('#favCount').textContent = S.favs.length; $('#listCount').textContent = S.list.filter(i => !i.done).length;
  $('#favNavBtn').classList.toggle('on', S.showFavs);
}
function renderChips() {
  $('#chips').innerHTML = S.pantry.map((p, i) => `<span class="chip">${esc(p)}<button type="button" data-rm="${i}" aria-label="Remove ${esc(p)}">✕</button></span>`).join('');
}
function renderCats() {
  $('#cats').innerHTML = ['All', ...new Set(RECIPES.map(r => r.cat))].map(c => `<button class="btn ${c === S.cat ? 'primary' : ''}" data-cat="${c}">${c}</button>`).join('');
}

// ---------- pantry ----------
function addIngredients(text) {
  const parts = text.split(/,|;|\band\b|\n/i).map(s => s.trim().toLowerCase()).filter(Boolean);
  let added = 0;
  parts.forEach(p => { if (!S.pantry.includes(p)) { S.pantry.push(p); added++; } });
  store.set('chefgpt-pantry', S.pantry); renderChips(); render();
  return added;
}
$('#pantryForm').addEventListener('submit', e => { e.preventDefault(); const v = $('#ingInput').value; $('#ingInput').value = ''; if (v.trim()) addIngredients(v); });
$('#chips').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; S.pantry.splice(+b.dataset.rm, 1); store.set('chefgpt-pantry', S.pantry); renderChips(); render(); });

// ---------- voice input ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
$('#micBtn').addEventListener('click', () => {
  const msg = $('#voiceMsg');
  if (!SR) { msg.textContent = 'Voice input isn’t supported in this browser. Try Chrome or Edge, or type your ingredients.'; return; }
  if (rec) { rec.stop(); return; }
  rec = new SR(); rec.lang = 'en-US'; rec.interimResults = false;
  rec.onstart = () => { $('#micBtn').classList.add('rec'); msg.textContent = 'Listening… say your ingredients, like “eggs, tomato and cheese”.'; };
  rec.onresult = e => { const t = e.results[0][0].transcript; const n = addIngredients(t); msg.textContent = `Heard “${t}”. Added ${n} ingredient${n === 1 ? '' : 's'}.`; };
  rec.onerror = e => { msg.textContent = e.error === 'not-allowed' ? 'Microphone access was blocked. Allow it in your browser settings.' : 'Couldn’t hear that. Try again.'; };
  rec.onend = () => { rec = null; $('#micBtn').classList.remove('rec'); };
  try { rec.start(); } catch { rec = null; }
});

// ---------- filters ----------
$('#cuisine').innerHTML = '<option value="All">All cuisines</option>' + [...new Set(RECIPES.map(r => r.cuisine))].sort().map(c => `<option>${c}</option>`).join('');
const ingNames = [...new Set(RECIPES.flatMap(r => r.ing.map(i => i.name)))].sort();
$('#ingList').innerHTML = ingNames.map(n => `<option value="${esc(n)}">`).join('');
['#search', '#cuisine', '#diet', '#sort'].forEach(s => $(s).addEventListener('input', render));
$('#cats').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return; S.cat = b.dataset.cat; renderCats(); render(); });
$('#favNavBtn').addEventListener('click', () => { S.showFavs = !S.showFavs; render(); if (S.showFavs && !S.favs.length) toast('No favorites yet. Tap ♡ on a recipe.'); $('#grid').scrollIntoView({ behavior: 'smooth' }); });

// ---------- favorites ----------
function toggleFav(id) {
  const i = S.favs.indexOf(id); i < 0 ? S.favs.push(id) : S.favs.splice(i, 1);
  store.set('chefgpt-favs', S.favs); toast(i < 0 ? 'Saved to favorites' : 'Removed from favorites'); render();
  if (S.open !== null) { const b = $('#mFav'); if (b) b.textContent = S.favs.includes(S.open) ? '♥ Saved' : '♡ Save'; }
}
$('#grid').addEventListener('click', e => {
  const h = e.target.closest('[data-fav]'); if (h) { e.stopPropagation(); toggleFav(+h.dataset.fav); return; }
  const c = e.target.closest('.card'); if (c) openRecipe(+c.dataset.id);
});
$('#grid').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('card')) { e.preventDefault(); openRecipe(+e.target.dataset.id); } });

// ---------- recipe modal ----------
const fmt = n => String(Math.round(n * 100) / 100);
function scaled(q) { const m = q.match(/^([\d.]+)\s*(.*)$/); return m ? `${fmt(parseFloat(m[1]) * S.scale)} ${m[2]}`.trim() : q; }
function openRecipe(id, keepScale) {
  const r = RECIPES[id]; S.open = id; if (!keepScale) S.scale = 1;
  const m = match(r), serv = Math.max(1, Math.round(r.serv * S.scale));
  $('#sheet').innerHTML = `
   <button class="btn close" id="mClose" aria-label="Close">✕</button>
   <div class="art" ${art(r)}><span>${r.emoji}</span></div>
   <div class="sbody"><h2 id="mTitle">${esc(r.name)}</h2>
    <div class="meta"><span>${r.cuisine}</span><span>${r.cat}</span><span>${dietLabel(r.diet)}</span></div>
    <div class="stats">
     <div class="stat"><b>${r.prep} min</b><small>Preparation</small></div><div class="stat"><b>${r.cook} min</b><small>Cooking</small></div>
     <div class="stat"><b class="servings"><button class="btn" id="sMinus" aria-label="Fewer servings">−</button>${serv}<button class="btn" id="sPlus" aria-label="More servings">+</button></b><small>Servings</small></div>
     <div class="stat"><b>${r.nutrition.kcal}</b><small>kcal / serving</small></div>
     <div class="stat"><b>${r.nutrition.protein} g</b><small>Protein</small></div><div class="stat"><b>${r.nutrition.carbs} g</b><small>Carbs</small></div><div class="stat"><b>${r.nutrition.fat} g</b><small>Fat</small></div></div>
    <div class="two"><div><h3>Ingredients</h3><ul class="ings">${r.ing.map(i => `<li class="${m.have.has(i.name) ? 'have' : 'miss'}"><span><b>${esc(scaled(i.q))}</b> ${esc(i.name)}</span></li>`).join('')}</ul>
      <div class="actions"><button class="btn" id="mAddMiss">🛒 Add missing</button><button class="btn" id="mAddAll">🛒 Add all</button></div></div>
     <div><h3>Method</h3><ol class="steps">${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div></div>
    <div class="actions"><button class="btn primary" id="mFav">${S.favs.includes(id) ? '♥ Saved' : '♡ Save'}</button><button class="btn" id="mSpeak">🔊 Read aloud</button>
     <button class="btn" id="mTimer" ${r.cook ? '' : 'disabled'}>⏱ Timer ${r.cook} min</button><button class="btn" id="mPrint">🖨 Print</button></div></div>`;
  $('#modal').hidden = false; document.body.style.overflow = 'hidden'; $('#mClose').focus();
}
function closeRecipe() { $('#modal').hidden = true; document.body.style.overflow = ''; S.open = null; stopSpeak(); }
$('#modal').addEventListener('click', e => {
  const t = e.target, r = RECIPES[S.open];
  if (t === $('#modal') || t.id === 'mClose') return closeRecipe();
  if (t.id === 'sPlus') { S.scale = Math.min(S.scale + 1 / r.serv, 6); openRecipe(S.open, true); }
  if (t.id === 'sMinus') { S.scale = Math.max(S.scale - 1 / r.serv, 1 / r.serv); openRecipe(S.open, true); }
  if (t.id === 'mFav') toggleFav(S.open);
  if (t.id === 'mAddAll') addToList(r.ing.map(i => `${scaled(i.q)} ${i.name}`));
  if (t.id === 'mAddMiss') { const m = match(r); const x = r.ing.filter(i => !m.have.has(i.name) && !STAPLE.test(i.name)); x.length ? addToList(x.map(i => `${scaled(i.q)} ${i.name}`)) : toast('You already have everything!'); }
  if (t.id === 'mTimer') { setTimer(r.cook * 60); openDrawer('#timerDrawer'); startTimer(); }
  if (t.id === 'mPrint') { document.body.classList.add('print-recipe'); window.print(); }
  if (t.id === 'mSpeak') speaking ? stopSpeak() : speak(r);
});
window.addEventListener('afterprint', () => document.body.classList.remove('print-recipe', 'print-list'));
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeRecipe(); document.querySelectorAll('.drawer').forEach(d => d.hidden = true); } });

// ---------- text to speech ----------
let speaking = false;
function speak(r) {
  if (!('speechSynthesis' in window)) return toast('Text-to-speech isn’t supported in this browser.');
  const txt = `${r.name}. Serves ${r.serv}. Preparation ${r.prep} minutes, cooking ${r.cook} minutes. Ingredients: ${r.ing.map(i => scaled(i.q) + ' ' + i.name).join(', ')}. Method: ${r.steps.map((s, i) => `Step ${i + 1}. ${s}`).join(' ')}`;
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.rate = .95;
  u.onend = u.onerror = () => { speaking = false; const b = $('#mSpeak'); if (b) b.textContent = '🔊 Read aloud'; };
  speaking = true; $('#mSpeak').textContent = '⏹ Stop reading'; speechSynthesis.speak(u);
}
function stopSpeak() { if ('speechSynthesis' in window) speechSynthesis.cancel(); speaking = false; const b = $('#mSpeak'); if (b) b.textContent = '🔊 Read aloud'; }

// ---------- shopping list ----------
function addToList(arr) {
  let n = 0; arr.forEach(t => { if (!S.list.some(i => i.t.toLowerCase() === t.toLowerCase())) { S.list.push({ t, done: false }); n++; } });
  saveList(); toast(n ? `Added ${n} item${n > 1 ? 's' : ''} to your shopping list` : 'Already on your list');
}
function saveList() { store.set('chefgpt-list', S.list); renderList(); render(); }
function renderList() {
  $('#listItems').innerHTML = S.list.length ? S.list.map((it, i) => `<li class="${it.done ? 'done' : ''}"><input type="checkbox" data-chk="${i}" ${it.done ? 'checked' : ''} aria-label="Bought ${esc(it.t)}"><span>${esc(it.t)}</span><button data-del="${i}" aria-label="Delete ${esc(it.t)}">✕</button></li>`).join('') : '<li><span>Your list is empty. Add items above or from a recipe.</span></li>';
}
$('#listForm').addEventListener('submit', e => { e.preventDefault(); const v = $('#listInput').value.trim(); if (v) addToList([v]); $('#listInput').value = ''; });
$('#listItems').addEventListener('click', e => {
  if (e.target.dataset.chk !== undefined) { S.list[+e.target.dataset.chk].done = e.target.checked; saveList(); }
  if (e.target.dataset.del !== undefined) { S.list.splice(+e.target.dataset.del, 1); saveList(); }
});
$('#listClearDone').onclick = () => { S.list = S.list.filter(i => !i.done); saveList(); };
$('#listClearAll').onclick = () => { if (!S.list.length || confirm('Clear the whole shopping list?')) { S.list = []; saveList(); } };
$('#listPrint').onclick = () => { document.body.classList.add('print-list'); window.print(); };

// ---------- drawers ----------
function openDrawer(sel) { document.querySelectorAll('.drawer').forEach(d => d.hidden = d.matches(sel) ? false : true); }
$('#listNavBtn').onclick = () => { const d = $('#listDrawer'); d.hidden ? openDrawer('#listDrawer') : d.hidden = true; };
$('#timerNavBtn').onclick = () => { const d = $('#timerDrawer'); d.hidden ? openDrawer('#timerDrawer') : d.hidden = true; };
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('.drawer').hidden = true);

// ---------- timer ----------
let left = 0, tick = null;
const clock = $('#clock');
function showClock() { const m = Math.floor(left / 60), s = left % 60; clock.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; document.title = tick ? `${clock.textContent} · ChefGPT` : 'ChefGPT – Recipe Generator'; }
function setTimer(sec) { pauseTimer(); left = Math.max(0, sec); clock.classList.remove('ring'); showClock(); }
function startTimer() {
  if (tick || left <= 0) return;
  const end = Date.now() + left * 1000;
  tick = setInterval(() => { left = Math.max(0, Math.round((end - Date.now()) / 1000)); showClock(); if (left <= 0) { pauseTimer(); done(); } }, 250);
  showClock();
}
function pauseTimer() { clearInterval(tick); tick = null; showClock(); }
function done() {
  clock.classList.add('ring'); toast('⏰ Time’s up! Check your dish.');
  try { const a = new (window.AudioContext || window.webkitAudioContext)(); [0, .35, .7].forEach(t => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(.3, a.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + t + .3); o.start(a.currentTime + t); o.stop(a.currentTime + t + .3); }); } catch {}
  if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
}
document.querySelectorAll('[data-min]').forEach(b => b.onclick = () => setTimer(+b.dataset.min * 60));
$('#tSet').onclick = () => setTimer((+$('#tMin').value || 0) * 60 + (+$('#tSec').value || 0));
$('#tStart').onclick = startTimer; $('#tPause').onclick = pauseTimer; $('#tReset').onclick = () => setTimer(0);

// ---------- random, theme, toast ----------
$('#randomBtn').onclick = () => {
  const pool = visible(); const pick = (pool.length ? pool : RECIPES.map(r => ({ r })))[Math.floor(Math.random() * (pool.length || RECIPES.length))].r;
  openRecipe(pick.id);
};
function setTheme(t) { document.documentElement.dataset.theme = t; $('#themeBtn').textContent = t === 'dark' ? '☀️' : '🌙'; store.set('chefgpt-theme', t); }
$('#themeBtn').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2400); }

// ---------- init ----------
const setHH = () => document.documentElement.style.setProperty('--hh', $('.top').offsetHeight + 'px');
setHH(); addEventListener('resize', setHH);
setTheme(store.get('chefgpt-theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
renderCats(); renderChips(); renderList(); render(); showClock();
