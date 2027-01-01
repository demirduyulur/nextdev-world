// Company Tycoon: screen, sound and time. The rules live in rules.js.
const $ = id => document.getElementById(id);
const SAVE = 'company-tycoon-1', MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } } };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let s = upgrade(store.get(SAVE)), tab = 'sales', pace = 1, mute = !!store.get(SAVE + '-mute'), clock = 0, combo = 0, comboUntil = 0, drawn = '';
let bubbles = [], floats = [], confetti = [], nextBubble = 1;
const WORDS = ['Nova', 'Comet', 'Lumen', 'Orbit', 'Echo', 'Mango', 'Bolt', 'Tempo', 'Zephyr', 'Koi', 'Atlas', 'Pico'];

function money(n) {
  const a = Math.abs(n), sign = n < 0 ? '-$' : '$';
  return sign + (a >= 1e9 ? (a / 1e9).toFixed(1) + 'B' : a >= 1e6 ? (a / 1e6).toFixed(1) + 'M' : a >= 1e4 ? Math.round(a / 1e3) + 'K' : Math.round(a).toLocaleString('en'));
}
const count = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : Math.round(n).toLocaleString('en');
function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k === 'class' ? node.className = v : k.startsWith('on') ? node.addEventListener(k.slice(2), v) : k in node && k !== 'style' ? node[k] = v : node.setAttribute(k, v);
  node.append(...kids.filter(x => x != null)); return node;
}
const gel = (text, onclick, look = '', disabled = false) => el('button', { class: 'gel ' + look, type: 'button', onclick, disabled }, el('span', {}, text));
const colour = score => score >= 8 ? '#2b9c38' : score >= 6 ? '#2f7fdc' : score >= 4 ? '#d98a10' : '#c6291f';

// Sound
let audio;
function beep(notes, length = .09, shape = 'triangle', volume = .09) {
  if (mute) return;
  try {
    audio ??= new AudioContext(); if (audio.state === 'suspended') audio.resume();
    notes.forEach((note, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * length;
      o.type = shape; o.frequency.value = 440 * 2 ** (note / 12);
      g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(.001, t + length * 1.8);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + length * 2);
    });
  } catch { /* no sound here */ }
}

// Windows on top of the game
const dialog = $('dialog');
let locked = false;
dialog.addEventListener('cancel', e => { if (locked) e.preventDefault(); });
function show(lock, ...kids) { locked = lock; dialog.replaceChildren(...kids.filter(Boolean)); if (!dialog.open) dialog.showModal(); dialog.scrollTop = 0; }
const close = () => { dialog.close(); render(); };

function welcome() {
  const field = el('input', { class: 'text', maxLength: 20, value: 'NeXTDEV', 'aria-label': 'Company name' });
  const go = () => { s = newGame(field.value.trim() || 'My Company'); tab = 'sales'; bubbles = []; save(); close(); say('Welcome to your garage. Make your first computer!'); beep([0, 4, 7, 12]); };
  field.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  show(true, el('h2', {}, 'It’s 1984.'), el('p', {}, 'You have a garage, $30,000 and an idea. Build a company worth $100 million.'), el('fieldset', {}, el('legend', {}, 'Name your company'), field), el('div', { class: 'go' }, gel('Open the garage', go)));
  field.select();
}
function makeWindow() {
  let product = s.history.at(-1)?.product || 'pc', price = 'fair', points, title, typed = false;
  const reset = () => {
    points = [...(s.learned[product]?.points || [4, 3, 3])];
    if (!typed) { const old = s.history.filter(p => p.product === product).length; title = WORDS[(s.history.length * 5 + product.length) % WORDS.length] + (old ? ' ' + (old + 1) : ''); }
  };
  reset();
  const paint = () => {
    const left = 10 - sum(points), spec = PRODUCTS[product], known = s.learned[product], weeks = Math.ceil(spec.work / speed(s));
    const field = el('input', { class: 'text', maxLength: 22, value: title, 'aria-label': 'Product name', oninput: e => { title = e.target.value; typed = true; } });
    const choice = (on, act, name, note, disabled) => el('button', { type: 'button', class: 'choice', 'aria-pressed': on, disabled, onclick: () => { act(); paint(); } }, name, el('small', {}, note));
    show(false, el('h2', {}, 'Make something'),
      el('fieldset', {}, el('legend', {}, 'What is it?'), el('div', { class: 'choices' }, ...s.unlocked.map(id => choice(product === id, () => { product = id; reset(); }, PRODUCTS[id].name, money(PRODUCTS[id].cost) + (s.trend.hot === id ? ' · hot now' : s.trend.cold === id ? ' · slow now' : ''), s.cash < PRODUCTS[id].cost)))),
      el('p', {}, spec.hint + (known ? ` Last time: ${known.score}/10. ${known.tip}` : '')),
      el('fieldset', {}, el('legend', {}, left ? `Spend your effort (${left} left)` : 'Spend your effort'), ...AXES.map((name, i) => el('div', { class: 'axis' }, name,
        el('button', { type: 'button', 'aria-label': 'Less ' + name, disabled: !points[i], onclick: () => { points[i]--; paint(); } }, '−'),
        el('div', { class: 'pips', role: 'img', 'aria-label': points[i] + ' of 10' }, ...Array.from({ length: 10 }, (_, n) => el('i', { class: n < points[i] ? 'on' : '' }))),
        el('button', { type: 'button', 'aria-label': 'More ' + name, disabled: !left, onclick: () => { points[i]++; paint(); } }, '+')))),
      el('fieldset', {}, el('legend', {}, 'Price'), el('div', { class: 'choices', style: 'grid-template-columns:repeat(3,1fr)' }, ...Object.entries(PRICES).map(([id, p]) => choice(price === id, () => { price = id; }, p.name, { budget: 'Sells a lot', fair: 'Safe choice', premium: 'Must be great' }[id])))),
      el('fieldset', {}, el('legend', {}, 'Name'), field),
      skill(s) < needed(s, product) * .8 ? el('p', {}, 'Your team isn’t skilled enough for this yet. Hire or train first for better reviews.') : null,
      el('div', { class: 'go' }, gel('Cancel', close, 'clear'), gel(`Start · ${money(spec.cost)} · ${weeks} weeks`, () => { if (start(s, { product, points, price, title: title.trim() || spec.name })) { beep([0, 7]); close(); say(`Work on ${s.project.title} has started. Pop the bubbles to go faster!`); } }, '', left > 0 || s.cash < spec.cost)));
  };
  paint();
}
const QUIPS = { great: ['I want three.', 'This changes my desk.', 'Take my money.', 'I forgot to eat.'], good: ['Well made.', 'My mum gets it.', 'A solid buy.', 'Nice work.'], fine: ['It’s okay.', 'Wait for the next one.', 'It works, mostly.', 'Fine, I guess.'], bad: ['Mine caught fire.', 'A bold doorstop.', 'I miss my old one.', 'Why?'] };
function reviewWindow(item) {
  const quips = QUIPS[item.score >= 8.5 ? 'great' : item.score >= 6.5 ? 'good' : item.score >= 4 ? 'fine' : 'bad'], from = Math.floor(Math.random() * 4);
  const critics = ['Byte Weekly', 'The Daily Gadget', 'Your neighbour'].map((who, i) => el('div', { class: 'critic' }, el('span', { class: 'score', style: `--c:${colour(item.score)}` }, String(Math.round(clamp(item.score + [-.4, .5, -.1][i], 1, 10)))), el('div', {}, el('b', {}, quips[(from + i) % 4]), el('small', { style: 'display:block' }, who))));
  const total = el('div', { class: 'total', style: `color:${colour(item.score)}` }, item.score.toFixed(1)), tip = el('p', { class: 'tip' }, item.tip + (item.tired ? ' It also came too soon after the last one.' : '') + (item.rival ? item.beat ? ` You beat ${item.rival}!` : ` ${item.rival} has a better one.` : ''));
  const buttons = el('div', { class: 'go' }, gel('Sell it!', close));
  show(false, el('h2', {}, item.title), el('p', {}, `${PRODUCTS[item.product].name}. The reviews are in.`), el('div', { class: 'critics' }, ...critics), total, tip, buttons);
  const wait = calm ? 0 : 420;
  critics.forEach((c, i) => setTimeout(() => { c.classList.add('in'); beep([i * 3]); }, wait * (i + 1)));
  setTimeout(() => { total.classList.add('in'); if (item.score >= 8) { beep([0, 4, 7, 12, 16], .1); party(); } else beep(item.score >= 5 ? [0, 4] : [0, -5], .14); }, wait * 4.4);
}
function endWindow(won, raised) {
  const years = Math.max(1, Math.round(s.week / 52));
  if (won) { party(); beep([0, 4, 7, 12, 7, 12, 16], .12); }
  show(true, el('h2', {}, won ? 'You’re going public!' : 'Out of money.'),
    el('p', {}, won ? `${s.name} is worth ${money(value(s))}. From a garage to the stock market in ${years} ${years === 1 ? 'year' : 'years'}, with ${s.history.length} products. Investors gave you ${money(raised)}. Now go after your rivals!` : `The bank closed ${s.name} after ${years} ${years === 1 ? 'year' : 'years'} and ${s.history.length} products. Every founder has one of these stories.`),
    el('div', { class: 'go' }, won ? gel('Keep playing', close, 'clear') : null, gel('New company', welcome)));
}

// Panels
const row = (name, note, ...acts) => el('div', { class: 'row' }, el('div', {}, el('b', {}, name), el('small', {}, note)), el('div', { class: 'acts' }, ...acts));
const act = (fn, ok) => () => { if (fn()) { beep(ok || [0, 5]); save(); render(true); } };
function line(points, up) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'polyline'), low = Math.min(...points), high = Math.max(...points);
  svg.setAttribute('viewBox', '0 0 70 26'); svg.setAttribute('class', 'line'); svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('points', points.map((v, i) => `${(2 + i * 66 / Math.max(1, points.length - 1)).toFixed(1)},${(23 - (high > low ? (v - low) / (high - low) : .5) * 20).toFixed(1)}`).join(' '));
  path.setAttribute('stroke', up ? '#2b9c38' : '#c6291f'); svg.append(path); return svg;
}
const PANELS = {
  market() {
    const all = [{ name: s.name, worth: value(s), chart: s.chart.length ? s.chart : [value(s)], you: true }, ...s.rivals.map((r, i) => ({ name: RIVALS[i].name, worth: price(r), chart: r.chart, r, i }))].sort((a, b) => b.worth - a.worth);
    return [...all.map((c, place) => {
      const old = c.chart.at(-9) ?? c.chart[0], now = c.chart.at(-1), up = now >= old, change = old ? Math.round((now / old - 1) * 100) : 0;
      const gain = c.r?.owned ? Math.round(price(c.r) * c.r.owned / 100 - c.r.paid) : 0;
      const note = c.you ? 'Your company' : !c.r.owned ? `A 10% slice costs ${money(slicePrice(c.r) * (1 + FEE))}` : `You own ${c.r.owned}%${runs(c.r) ? ' and run it' : ''} · ${gain < 0 ? '' : '+'}${money(gain)}`;
      return el('div', { class: 'row firm' + (c.you ? ' you' : '') }, el('div', {}, el('b', {}, `${place + 1}. ${c.name}`), el('small', {}, `${money(c.worth)} `, el('span', { class: up ? 'up' : 'down' }, `${up ? '▲' : '▼'} ${Math.abs(change)}%`)), el('small', {}, note)), line(c.chart, up),
        c.you ? null : el('div', { class: 'acts' }, gel('Sell', act(() => sellShares(s, c.i), [5, 0]), 'clear small', !c.r.owned), gel('Buy', () => { const before = runs(c.r); if (buyShares(s, c.i)) { beep([0, 5]); if (!before && runs(c.r)) { say(`You run ${c.name} now! It stops fighting you and pays you every week.`); beep([0, 4, 7, 12, 16], .1); party(); } save(); render(true); } }, 'small', c.r.owned >= 100 || s.cash < slicePrice(c.r) * (1 + FEE))));
    }), el('p', { class: 'hint' }, 'Buy low, sell high. Own more than half of a rival and it works for you.')];
  },
  sales() {
    const list = [...s.selling].reverse();
    const rows = list.map(p => el('div', { class: 'row' }, el('div', {}, el('b', {}, p.title), el('small', {}, `${money(p.earned)} earned · ${count(p.sold)} sold`)), el('span', { class: 'score', style: `--c:${colour(p.score)}` }, p.score.toFixed(1))));
    return [row('This week', `${money((s.recent.at(-1) || 0) + (s.dividend || 0))} in, ${money(costs(s))} out`), ...(rows.length ? rows : [el('p', { class: 'empty' }, 'Nothing in the shops. Make something people want!')])];
  },
  team() {
    const full = staff(s) >= OFFICES[s.office].seats, next = OFFICES[s.office + 1];
    return [...Object.entries(ROLES).map(([id, role]) => row(`${role.name} × ${s.team[id]}`, role.does, gel('−', act(() => letGo(s, id), [0, -4]), 'clear small', !s.team[id]), gel('Hire', act(() => hire(s, id)), 'small', full || s.cash < hireCost(s)))),
      row(`${staff(s)} of ${OFFICES[s.office].seats} desks`, full && next ? 'Full. Move to hire more.' : `Hiring costs ${money(hireCost(s))}, then ${money(wage(s))} a week`),
      next ? row(next.name, `${next.seats} desks · rent ${money(next.rent)} a week`, gel(money(next.price), act(() => move(s), [0, 4, 7, 12]), 'small', s.cash < next.price)) : null].filter(Boolean);
  },
  lab() {
    const locked = Object.entries(PRODUCTS).filter(([id]) => !s.unlocked.includes(id)), have = Math.floor(s.research);
    return [...locked.slice(0, 2).map(([id, p]) => row(p.name, 'New product', gel(`${p.research} pts`, act(() => unlock(s, id), [0, 4, 7]), 'small', have < p.research))),
      ...Object.entries(PERKS).filter(([id, p]) => !s.perks[id] || p.repeat).map(([id, p]) => row(p.name + (s.perks[id] ? ` ${s.perks[id] + 1}` : ''), p.does, gel(`${perkCost(s, id)} pts`, act(() => buyPerk(s, id), [0, 4, 7]), 'small', have < perkCost(s, id))))];
  },
};
function render(force) {
  if (!s) return;
  $('name').textContent = s.name; $('date').textContent = `${MONTHS[Math.floor((s.week % 52) / 52 * 12)]} ${year(s)}`;
  $('cash').textContent = money(s.cash); $('cash').className = s.cash < 0 ? 'bad' : ''; $('fans').textContent = count(s.fans); $('worth').textContent = money(value(s));
  $('place').textContent = `${s.name} ${OFFICES[s.office].name}`; $('points').textContent = Math.floor(s.research);
  $('make').disabled = !!s.project || !s.unlocked.some(id => PRODUCTS[id].cost <= s.cash);
  const goal = GOALS[s.goal], prize = goal && (goal.cash ? money(goal.cash) : goal.research ? goal.research + ' lab points' : 'the big one');
  $('goal').replaceChildren(el('small', {}, goal ? `Goal ${s.goal + 1} · wins ${prize}` + (goal.text.startsWith('Be worth') ? ` · now ${money(value(s))}` : '') : 'All goals done'), el('b', {}, goal ? goal.text : 'You did everything. Now just have fun.'));
  const stamp = JSON.stringify([tab, s.team, s.office, Math.floor(s.research), s.unlocked, s.perks, s.week, money(s.cash)]);
  if (force || (stamp !== drawn && !holding)) {                                   // keep the keyboard focus while the numbers move
    const at = [...$('panel').querySelectorAll('button')].indexOf(document.activeElement);
    $('panel').replaceChildren(...PANELS[tab]()); drawn = stamp; if (at >= 0) $('panel').querySelectorAll('button')[at]?.focus({ preventScroll: true });
  }
}
// Don't swap a button away while a finger is on it
let holding = false;
$('panel').addEventListener('pointerdown', () => { holding = true; });
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => setTimeout(() => { holding = false; }));
function say(text) { $('news').textContent = text; }
function save() { if (s) store.set(SAVE, s); }

// Time
function tick() {
  for (const note of week(s)) {
    if (note.type === 'launch') { bubbles = []; combo = 0; reviewWindow(note.item); }
    if (note.type === 'trend') say(`Everybody wants a ${PRODUCTS[s.trend.hot].name.toLowerCase()} right now.` + (s.trend.cold ? ` Nobody talks about the ${PRODUCTS[s.trend.cold].name.toLowerCase()}.` : ''));
    if (note.type === 'rival') { const who = RIVALS[note.rival].name, what = PRODUCTS[note.id].name.toLowerCase(); say(`${who} launched a ${what}. Reviews: ${note.score.toFixed(1)}.` + (note.hurt ? ' It’s better than yours, so your sales dropped!' : '')); if (note.hurt) beep([0, -3], .12); }
    if (note.type === 'crash') { say('The stock market crashed! Shares are cheap today.'); beep([0, -4, -9], .14); }
    if (note.type === 'boom') { say('The stock market is booming! A good time to sell.'); beep([0, 4, 9], .1); }
    if (note.type === 'over') endWindow(false);
    if (note.type === 'won') endWindow(true, note.raised);
  }
  const earned = s.recent.at(-1); if (earned) floats.push({ x: .5 + (Math.random() - .5) * .4, y: .45, text: '+' + money(earned), life: 1 });
  for (let goal; (goal = checkGoal(s));) { say(`Goal reached: ${goal.text}!`); beep([7, 12, 16], .08); $('goal').classList.remove('hit'); void $('goal').offsetWidth; $('goal').classList.add('hit'); }
  if (s.cash < 0 && !s.over) say(`You’re in debt. The bank closes you at ${money(LOAN_LIMIT)}.`);
  save(); render();
}

// The office
const canvas = $('scene'), ctx = canvas.getContext('2d');
let W = 0, H = 0;
function fit() { const d = Math.min(devicePixelRatio || 1, 2); W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * d; canvas.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
const box = (x, y, w, h, r, fill) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); };
function fade(y0, y1, ...stops) { const g = ctx.createLinearGradient(0, y0, 0, y1); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; }
function room() {
  const floor = H * .4, kind = s?.office || 0;
  box(0, 0, W, floor, 0, [fade(0, floor, '#cfc4b4', '#e6ddd0'), fade(0, floor, '#dbe6f2', '#f5f9fd'), fade(0, floor, '#4f92dd', '#c4e4ff')][kind]);
  box(0, floor, W, H - floor, 0, [fade(floor, H, '#a9a49c', '#cfcbc4'), fade(floor, H, '#b9cfe6', '#eaf3fc'), fade(floor, H, '#dfe6ec', '#ffffff')][kind]);
  if (kind === 0) {
    const w = Math.min(W * .46, 260), x = W * .08; box(x, 16, w, floor - 16, [8, 8, 0, 0], '#8d949d');
    for (let y = 22; y < floor - 10; y += 20) box(x + 6, y, w - 12, 15, 3, fade(y, y + 15, '#fff', '#cfd5db'));
    box(W * .7, 24, 64, 46, 5, '#7a6a55'); box(W * .7 + 4, 28, 56, 38, 3, fade(28, 66, '#4f92dd', '#c4e4ff'));
  } else if (kind === 1) for (let x = 20; x < W - 40; x += 104) { box(x, 16, 84, floor - 34, 6, '#9fb4ca'); box(x + 4, 20, 76, floor - 42, 4, fade(20, floor, '#5d9fe6', '#d8efff')); ctx.globalAlpha = .4; box(x + 8, 23, 68, (floor - 42) * .4, 4, '#fff'); ctx.globalAlpha = 1; }
  else { for (let i = 0, x = 6; x < W; i++, x += 58) { const h = 30 + (i * 37) % 52; box(x, floor - h, 44, h, 6, fade(floor - h, floor, '#3f7fce', '#9ccaf7')); } for (let x = 36; x < W; x += 132) { box(x - 3, floor - 20, 6, 20, 2, '#7a5a3a'); ctx.beginPath(); ctx.arc(x, floor - 30, 17, 0, 7); ctx.fillStyle = fade(floor - 47, floor - 13, '#a5e59a', '#2f9a3c'); ctx.fill(); } }
}
const SHIRTS = { founder: ['#3a3f47', '#0f1114'], designer: ['#ff9a8f', '#d2261d'], engineer: ['#86c0fa', '#1d63c4'], marketer: ['#ffdf7a', '#e39a06'] };
function worker(x, y, z, role, t, busy) {
  const bob = busy && !calm ? Math.sin(t * 7 + x) * 1.6 : 0; ctx.save(); ctx.translate(x, y); ctx.scale(z, z);
  ctx.globalAlpha = .18; ctx.beginPath(); ctx.ellipse(0, 34, 36, 8, 0, 0, 7); ctx.fillStyle = '#123'; ctx.fill(); ctx.globalAlpha = 1;
  box(-14, -14 + bob, 28, 34, 12, fade(-14, 20, ...SHIRTS[role])); ctx.beginPath(); ctx.arc(0, -24 + bob, 12, 0, 7); ctx.fillStyle = fade(-36, -12, '#fff', '#c9d2dc'); ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#8a939e'; ctx.stroke();
  if (role === 'founder') { ctx.strokeStyle = '#15181d'; ctx.lineWidth = 1.800; for (const e of [-4.5, 4.5]) { ctx.beginPath(); ctx.arc(e, -24 + bob, 3.600, 0, 7); ctx.stroke(); } }
  box(-34, 10, 68, 8, 3, fade(10, 18, '#fff', '#b9c0c8')); box(-30, 18, 5, 16, 1, '#8f979f'); box(25, 18, 5, 16, 1, '#8f979f');
  box(8, -12, 25, 21, 3, fade(-12, 9, '#f4f5f7', '#bcc3cb')); box(11, -9, 19, 14, 2, busy ? '#0c2a12' : '#39414b');
  if (busy) { ctx.fillStyle = '#7dff8a'; for (let i = 0; i < 3; i++) ctx.fillRect(13, -7 + i * 4, 5 + (Math.sin(t * 3 + i * 2 + x) + 1) * 5, 1.800); }
  ctx.restore();
}
function spots() {
  const people = ['founder', ...Object.entries(s.team).flatMap(([r, n]) => Array(n).fill(r))], n = people.length, top = H * .36, tall = H - top - 8;
  let best = { size: 0 }; for (let c = 1; c <= n; c++) { const size = Math.min(W / c / 84, tall / Math.ceil(n / c) / 84, 2); if (size > best.size) best = { size, c }; }
  const rows = Math.ceil(n / best.c); return people.map((role, i) => { const r = Math.floor(i / best.c), inRow = r === rows - 1 ? n - r * best.c : best.c; return { role, z: best.size, x: W / 2 + (i % best.c - (inRow - 1) / 2) * 84 * best.size, y: top + tall / 2 + (r - (rows - 1) / 2) * 84 * best.size + 6 }; });
}
function party() { if (calm) return; for (let i = 0; i < 70; i++) confetti.push({ x: W / 2, y: H * .5, vx: (Math.random() - .5) * 420, vy: -Math.random() * 380 - 60, c: pick(['#ee5548', '#f5b32f', '#5dbb3f', '#3f8fe6', '#a98bea']), life: 1.800 }); }
function draw(t, dt) {
  room(); if (!s) return;
  const team = spots(); for (const p of team) worker(p.x, p.y, p.z, p.role, t, !!s.project);
  for (const b of bubbles) {
    b.life -= dt; b.y -= dt * (calm ? 0 : 14); const r = 23 + Math.sin(t * 4 + b.x) * (calm ? 0 : 1.500); ctx.globalAlpha = clamp(b.life * 2, 0, 1);
    const g = ctx.createRadialGradient(b.x - 7, b.y - 9, 2, b.x, b.y, r); g.addColorStop(0, '#fff'); g.addColorStop(.35, b.c[0]); g.addColorStop(1, b.c[1]); ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgb(255 255 255 / .9)'; ctx.lineWidth = 1.500; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '700 19px Verdana, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.sign, b.x, b.y + 1); ctx.globalAlpha = 1;
  }
  bubbles = bubbles.filter(b => b.life > 0);
  ctx.textAlign = 'center'; for (const f of floats) { f.life -= dt * .8; ctx.globalAlpha = clamp(f.life, 0, 1); ctx.font = '700 17px Verdana, sans-serif'; ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.fillStyle = f.c || '#1f7d2c'; const y = f.y * H - (1 - f.life) * 46; ctx.strokeText(f.text, f.x * W, y); ctx.fillText(f.text, f.x * W, y); } ctx.globalAlpha = 1; floats = floats.filter(f => f.life > 0).slice(-12);
  for (const c of confetti) { c.life -= dt; c.vy += 620 * dt; c.x += c.vx * dt; c.y += c.vy * dt; ctx.fillStyle = c.c; ctx.fillRect(c.x, c.y, 7, 7); } confetti = confetti.filter(c => c.life > 0);
}
function popBubble(b) {
  const now = performance.now(); combo = now < comboUntil ? combo + 1 : 1; comboUntil = now + 2200; bubbles = bubbles.filter(x => x !== b); pop(s, combo);
  floats.push({ x: b.x / W, y: b.y / H, text: combo > 1 ? `×${combo}` : 'pop!', life: .8, c: '#0b4fb3' }); beep([Math.min(combo, 16)], .06, 'sine', .14);
}
canvas.addEventListener('pointerdown', e => { const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, b = bubbles.find(b => Math.hypot(b.x - x, b.y - y) < 36); if (b) popBubble(b); });
addEventListener('keydown', e => { if (e.code === 'Space' && !dialog.open && bubbles.length && !e.target.closest('button,input')) { e.preventDefault(); popBubble(bubbles[0]); } });

const SIGNS = [['!', ['#ffb3ab', '#d2261d']], ['?', ['#a9d3ff', '#1d63c4']], ['★', ['#ffe694', '#dd9200']], ['♥', ['#d9c6ff', '#6f46cf']]];
let before = performance.now();
function frame(now) {
  const dt = Math.min((now - before) / 1000, .1); before = now;
  if (s && !dialog.open && !s.over) {
    clock += dt * pace; if (clock >= 1.100) { clock = 0; tick(); }
    if (s.project) { nextBubble -= dt; if (nextBubble <= 0 && bubbles.length < 5 && !dialog.open) { const p = pick(spots()), [sign, c] = pick(SIGNS); const spread = Math.max(70, W * .5 / Math.sqrt(1 + staff(s))), x = clamp(p.x + (Math.random() - .5) * spread, 34, W - 34), y = clamp(p.y - (30 + Math.random() * 45) * p.z, 70, H - 34);
      if (!bubbles.some(b => Math.hypot(b.x - x, b.y - y) < 54)) bubbles.push({ x, y, sign, c, life: 2.800 }); nextBubble = .5 + Math.random() * .7; } }
  }
  const p = s?.project, part = p ? clamp((p.done + (dialog.open ? 0 : speed(s) * clock / 1.100)) / p.work, 0, 1) : 0;
  $('done').style.width = part * 100 + '%'; $('status').textContent = p ? `${p.title} · ${Math.round(part * 100)}%` : 'Nothing in the works';
  $('combo').textContent = `Combo ×${combo}`; $('combo').style.opacity = combo > 2 && now < comboUntil ? 1 : 0;
  draw(now / 1000, dt); requestAnimationFrame(frame);
}

// Buttons
$('make').onclick = makeWindow;
$('speed').onclick = () => { pace = pace === 1 ? 2 : pace === 2 ? 3 : pace === 3 ? 0 : 1; $('speed').firstChild.textContent = pace ? pace + '×' : '❚❚'; };
const soundLook = () => { $('sound').style.opacity = mute ? .45 : 1; $('sound').setAttribute('aria-pressed', !mute); };
$('sound').onclick = () => { mute = !mute; store.set(SAVE + '-mute', mute); soundLook(); beep([0, 7]); };
$('restart').onclick = () => show(false, el('h2', {}, 'Start over?'), el('p', {}, `This closes ${s.name} for good.`), el('div', { class: 'go' }, gel('Keep playing', close, 'clear'), gel('New game', welcome)));
for (const b of document.querySelectorAll('[data-tab]')) b.onclick = () => { tab = b.dataset.tab; for (const o of document.querySelectorAll('[data-tab]')) o.setAttribute('aria-selected', o === b); render(true); };
let offer; addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; $('install').hidden = false; });
$('install').onclick = async () => { await offer?.prompt(); $('install').hidden = true; };
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

new ResizeObserver(fit).observe(canvas); fit(); soundLook();
if (s) { render(true); if (s.over) endWindow(false); else say('Welcome back!'); } else welcome();
requestAnimationFrame(frame);
