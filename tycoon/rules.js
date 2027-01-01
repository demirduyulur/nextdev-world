// Company Tycoon: the rules. No drawing in here, so they can be tested on their own.
const AXES = ['Design', 'Power', 'Ease'];
const PRODUCTS = {
  pc:      { name: 'Home computer', ideal: [3, 3, 4], market: 9,   margin: 220, cost: 9000,   work: 60,  skill: 10, research: 0,   hint: 'For families who have never owned one.' },
  player:  { name: 'Music player',  ideal: [5, 1, 4], market: 40,  margin: 90,  cost: 25000,  work: 160, skill: 18, research: 30,  hint: 'People wear it. Nobody reads the manual.' },
  console: { name: 'Game console',  ideal: [2, 6, 2], market: 55,  margin: 150, cost: 50000,  work: 260, skill: 30, research: 80,  hint: 'Players count every frame.' },
  laptop:  { name: 'Laptop',        ideal: [4, 4, 2], market: 60,  margin: 340, cost: 150000, work: 420, skill: 45, research: 180, hint: 'Thin, fast, and seen in every meeting.' },
  phone:   { name: 'Phone',         ideal: [4, 2, 4], market: 220, margin: 290, cost: 600000, work: 640, skill: 75, research: 400, hint: 'The one thing everybody carries.' },
};
const PRICES = {
  budget:  { name: 'Budget',  margin: .55, units: 1.55, stretch: 0 },
  fair:    { name: 'Fair',    margin: 1,   units: 1,    stretch: 0 },
  premium: { name: 'Premium', margin: 1.9, units: .75,  stretch: 1 },
};
const OFFICES = [
  { name: 'Garage', seats: 2,  price: 0,       rent: 50 },
  { name: 'Office', seats: 8,  price: 120000,  rent: 1500 },
  { name: 'Campus', seats: 20, price: 2500000, rent: 20000 },
];
const ROLES = {
  designer: { name: 'Designer', does: 'Faster work, more skill, more research' },
  engineer: { name: 'Engineer', does: 'Much more skill, a bit of speed' },
  marketer: { name: 'Marketer', does: 'Sells 6% more of everything' },
};
const PERKS = {
  tools:    { name: 'Better tools',   does: 'Projects finish 25% faster', research: 25 },
  training: { name: 'Training',       does: 'The team gets 25% more skilled', research: 40, repeat: 1.9 },
  support:  { name: 'Happy support',  does: 'You win twice as many fans', research: 60 },
  brand:    { name: 'Famous brand',   does: 'Everything sells 30% better', research: 150 },
};
const GOAL = 100000000, START_YEAR = 1984, LOAN_LIMIT = -20000, FAN_PULL = 120;

// Small goals, one after another. Each one pays out at once.
const GOALS = [
  { text: 'Launch your first product', done: s => s.history.length >= 1, cash: 5000 },
  { text: 'Get a review of 7 or more', done: s => s.best >= 7, cash: 8000 },
  { text: 'Win 500 fans', done: s => s.fans >= 500, research: 10 },
  { text: 'Hire your first person', done: s => staff(s) >= 1, cash: 5000 },
  { text: 'Unlock a new product', done: s => s.unlocked.length >= 2, cash: 15000 },
  { text: 'Have $150,000 in the bank', done: s => s.cash >= 150000, research: 20 },
  { text: 'Move into a real office', done: s => s.office >= 1, cash: 30000 },
  { text: 'Get a review of 8.5 or more', done: s => s.best >= 8.5, research: 30 },
  { text: 'Win 10,000 fans', done: s => s.fans >= 10000, cash: 80000 },
  { text: 'Build a team of 8', done: s => staff(s) >= 8, research: 50 },
  { text: 'Be worth $5 million', done: s => value(s) >= 5000000, cash: 300000 },
  { text: 'Launch a phone', done: s => s.history.some(p => p.product === 'phone'), cash: 1000000 },
  { text: 'Get a review of 9.5 or more', done: s => s.best >= 9.5, research: 100 },
  { text: 'Win 100,000 fans', done: s => s.fans >= 100000, cash: 2000000 },
  { text: 'Move to the campus', done: s => s.office >= 2, cash: 1000000 },
  { text: 'Be worth $100 million and go public', done: s => s.won, cash: 0 },
];
const sum = list => list.reduce((a, b) => a + b, 0);
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
const pick = list => list[Math.floor(Math.random() * list.length)];

function newGame(name) {
  const ideals = {};
  for (const [id, product] of Object.entries(PRODUCTS)) {          // every game has slightly different tastes
    const taste = [...product.ideal], from = pick([0, 1, 2].filter(i => taste[i] > 1)), to = pick([0, 1, 2].filter(i => i !== from));
    if (Math.random() < .6) { taste[from]--; taste[to]++; }
    ideals[id] = taste;
  }
  return { name, week: 0, cash: 30000, fans: 0, research: 0, office: 0, team: { designer: 0, engineer: 0, marketer: 0 },
    perks: {}, unlocked: ['pc'], ideals, project: null, selling: [], history: [], recent: [], trend: { hot: 'pc', cold: null }, learned: {}, best: 0, goal: 0, won: false, over: false };
}
const staff = s => sum(Object.values(s.team));
const year = s => START_YEAR + Math.floor(s.week / 52);
const wage = s => [300, 700, 1800][s.office];
const hireCost = s => wage(s) * 5;
const costs = s => OFFICES[s.office].rent + staff(s) * wage(s);
const skill = s => (10 + 5 * s.team.designer + 8 * s.team.engineer) * 1.25 ** (s.perks.training || 0);
const speed = s => (6 + 3.5 * s.team.designer + 2 * s.team.engineer) * (s.perks.tools ? 1.25 : 1);
const income = s => s.recent.length ? sum(s.recent) / s.recent.length : 0;
const value = s => Math.max(0, Math.round(s.cash + income(s) * 40 + s.fans * 3));
const perkCost = (s, id) => Math.round(PERKS[id].research * (PERKS[id].repeat || 1) ** (s.perks[id] || 0));
const needed = (s, id) => PRODUCTS[id].skill * (1 + .05 * s.week / 52);

function start(s, { product, points, price, title }) {
  const cost = PRODUCTS[product].cost;
  if (s.project || s.cash < cost || sum(points) !== 10 || !s.unlocked.includes(product)) return false;
  s.cash -= cost;
  s.project = { product, points, price, title, done: 0, work: PRODUCTS[product].work };
  return true;
}
function launch(s) {
  const { product, points, price, title } = s.project, ideal = s.ideals[product], spec = PRODUCTS[product];
  const miss = sum(points.map((p, i) => Math.abs(p - ideal[i]))) / 20;
  const match = (1 - miss) ** 2.5, ready = clamp(skill(s) / needed(s, product), .3, 1);
  const score = clamp(10 * (.6 * match + .4 * ready) * (.96 + Math.random() * .08), 1, 10);
  const last = [...s.history].reverse().find(p => p.product === product);
  const tired = last && s.week - last.week < 30;
  const asked = score - PRICES[price].stretch * 1.5;               // a premium price raises the bar
  let units = spec.market * (asked / 7) ** 3 * (1 + Math.sqrt(s.fans) / FAN_PULL) * PRICES[price].units * (1 + .06 * s.team.marketer);
  if (s.perks.brand) units *= 1.3;
  if (s.trend.hot === product) units *= 1.5;
  if (s.trend.cold === product) units *= .65;
  if (tired) units *= .6;
  const gaps = points.map((p, i) => ideal[i] - p), worst = gaps.indexOf(Math.max(...gaps));
  const tip = ready < .8 ? 'Your team needs more skill for this.' : Math.max(...gaps) > 0 ? `People wanted more ${AXES[worst].toLowerCase()}.` : 'You got the balance exactly right.';
  const item = { title, product, price, score: Math.round(score * 10) / 10, units: Math.max(1, units), sold: 0, earned: 0, week: s.week, tip, tired };
  s.best = Math.max(s.best || 0, item.score);
  s.learned[product] = { points: [...points], score: item.score, tip };
  s.selling.push(item); s.history.push(item); s.project = null;
  return item;
}
// One week passes. Returns what happened, for the screen to show.
function week(s) {
  const news = [];
  if (s.over) return news;
  s.week++;
  let earned = 0;
  for (const item of s.selling) {
    const units = Math.round(item.units), money = Math.round(units * PRODUCTS[item.product].margin * PRICES[item.price].margin);
    item.sold += units; item.earned += money; earned += money;
    s.fans += Math.round(units * clamp((item.score - 4) / 6, 0, 1) * (s.perks.support ? 2 : 1));
    item.units *= .94;
  }
  s.selling = s.selling.filter(item => s.week - item.week < 52 && item.units >= .5);
  s.cash += earned - costs(s);
  s.recent.push(earned); if (s.recent.length > 12) s.recent.shift();
  s.research += .6 + .5 * s.team.designer + .3 * s.team.engineer;
  if (s.project) {
    s.project.done += speed(s);
    if (s.project.done >= s.project.work) news.push({ type: 'launch', item: launch(s) });
  }
  if (s.week % 40 === 0) {
    const open = Object.keys(PRODUCTS).filter(id => s.unlocked.includes(id));
    s.trend.hot = pick(open); s.trend.cold = open.length > 1 ? pick(open.filter(id => id !== s.trend.hot)) : null;
    news.push({ type: 'trend' });
  }
  if (!s.won && value(s) >= GOAL) { s.won = true; news.push({ type: 'won' }); }
  if (s.cash < LOAN_LIMIT) { s.over = true; news.push({ type: 'over' }); }
  return news;
}
function hire(s, role) {
  if (staff(s) >= OFFICES[s.office].seats || s.cash < hireCost(s)) return false;
  s.cash -= hireCost(s); s.team[role]++; return true;
}
function letGo(s, role) { if (!s.team[role]) return false; s.team[role]--; return true; }
function move(s) {
  const next = OFFICES[s.office + 1];
  if (!next || s.cash < next.price) return false;
  s.cash -= next.price; s.office++; return true;
}
function unlock(s, id) {
  if (s.unlocked.includes(id) || s.research < PRODUCTS[id].research) return false;
  s.research -= PRODUCTS[id].research; s.unlocked.push(id); return true;
}
function buyPerk(s, id) {
  if ((s.perks[id] && !PERKS[id].repeat) || s.research < perkCost(s, id)) return false;
  s.research -= perkCost(s, id); s.perks[id] = (s.perks[id] || 0) + 1; return true;
}
// Pays out the current goal if it is reached. Call again until it returns nothing.
function checkGoal(s) {
  const goal = GOALS[s.goal];
  if (!goal || !goal.done(s)) return null;
  s.goal++; s.cash += goal.cash || 0; s.research += goal.research || 0;
  return goal;
}
// Popping a bubble moves the project forward. A combo makes each pop worth more, up to double.
function pop(s, combo) {
  if (!s.project) return 0;
  const gain = s.project.work * .012 * (1 + Math.min(combo, 10) / 10);
  s.project.done = Math.min(s.project.work - .01, s.project.done + gain);
  return gain;
}
