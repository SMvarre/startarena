// StratArena API (Express). Runs as one Vercel serverless function (api/index.js)
// and locally through local.js.
import express from 'express';
import { load, save, reset, storageMode } from './store.js';
import { CATEGORIES, QUEST_DEFS, levelOf, divOf } from './seed.js';

const app = express();
app.use(express.json({ limit: '20kb' }));
app.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

// Only needed if the frontend is hosted on a different domain than the API.
app.use((req, res, next) => {
  const origin = process.env.CORS_ORIGIN;
  if (origin) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Access-Control-Allow-Headers', 'Content-Type, X-User-Id, X-Admin-Key');
    res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
  }
  next();
});

/* ---------- helpers ---------- */
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const route = fn => (req, res) => fn(req, res).catch(e => {
  if (!e.status) console.error(e);
  res.status(e.status || 500).json({ error: e.status ? e.message : 'Server error' });
});

// No login yet: each browser sends a random id it keeps in localStorage.
function uidOf(req) {
  const id = String(req.get('X-User-Id') || '');
  if (!/^[A-Za-z0-9_-]{8,40}$/.test(id)) throw new HttpError(400, 'Missing or invalid X-User-Id header');
  return id;
}
function userOf(state, uid) {
  if (!state.users[uid]) {
    state.users[uid] = {
      id: uid, name: 'Guest ' + uid.slice(-4).toUpperCase(), xp: 0, karma: 0, streak: 0,
      badges: [], votes: [], quests: {}, strategies: [], createdAt: Date.now(),
    };
  }
  return state.users[uid];
}
const creatorView = (state, cid) => {
  const c = state.creators[cid];
  return { ...c, level: levelOf(c.karma).name };
};
const strategyView = (state, s, user) => {
  const { reviews, ...rest } = s;
  return { ...rest, creator: creatorView(state, s.cid), voted: !!user && user.votes.includes(s.id) };
};
function addFeed(state, who, what) {
  state.feed.unshift({ who, what, at: Date.now() });
  state.feed = state.feed.slice(0, 30);
}
function bumpQuest(user, id, n) {
  const q = QUEST_DEFS.find(x => x.id === id);
  if (!q) return null;
  const cur = user.quests[id] || 0;
  if (cur >= q.goal) return null;
  user.quests[id] = Math.min(q.goal, cur + n);
  if (user.quests[id] === q.goal) {
    user.xp += q.xp; user.karma += q.xp;
    return `Quest complete: ${q.title}. +${q.xp} XP`;
  }
  return null;
}
const agoText = at => {
  const m = Math.max(0, Math.round((Date.now() - at) / 60e3));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h` : `${Math.round(h / 24)} d`;
};
function seasonOf(state) {
  const now = new Date();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 18, 29)); // month end, 23:59 IST
  return {
    n: 4,
    label: 'Season 4 · ' + now.toLocaleString('en-IN', { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }),
    daysLeft: Math.max(0, Math.ceil((end - now) / 864e5)),
    strategies: state.strategies.length,
  };
}

/* ---------- routes ---------- */
app.get('/api/health', route(async (req, res) => {
  const state = await load();
  res.json({ ok: true, storage: storageMode, strategies: state.strategies.length, users: Object.keys(state.users).length });
}));

app.get('/api/leaderboard', route(async (req, res) => {
  const state = await load();
  const user = req.get('X-User-Id') ? userOf(state, uidOf(req)) : null;
  const period = String(req.query.period || 'season');
  const cat = String(req.query.category || 'All');
  const term = String(req.query.q || '').toLowerCase().slice(0, 60);
  const key = { season: s => s.score, week: s => s.week, rising: s => s.delta, voted: s => s.up }[period];
  if (!key) throw new HttpError(400, 'period must be season, week, rising or voted');
  const items = state.strategies
    .filter(s => (cat === 'All' || s.cat === cat) &&
      (!term || `${s.name} ${state.creators[s.cid].name} ${s.inst}`.toLowerCase().includes(term)))
    .sort((a, b) => key(b) - key(a))
    .map((s, i) => ({ ...strategyView(state, s, user), rank: i + 1 }));
  res.json({ season: seasonOf(state), items });
}));

app.get('/api/creators', route(async (req, res) => {
  const state = await load();
  const out = Object.values(state.creators).map(c => {
    const mine = state.strategies.filter(s => s.cid === c.id);
    return {
      ...c, level: levelOf(c.karma).name,
      division: divOf(Math.max(...mine.map(s => s.score))),
      strategies: mine.length, subscribers: mine.reduce((t, s) => t + s.subs, 0),
    };
  }).sort((a, b) => b.karma - a.karma);
  res.json(out);
}));

app.get('/api/strategies/:id', route(async (req, res) => {
  const state = await load();
  const user = req.get('X-User-Id') ? userOf(state, uidOf(req)) : null;
  const s = state.strategies.find(x => x.id === req.params.id);
  if (!s) throw new HttpError(404, 'Strategy not found');
  const karmaBreakdown = {
    Performance: Math.round(s.sharpe * 120 + s.ret * 8), Community: s.up * 2,
    Adoption: Math.round(s.subs * 0.6), Consistency: s.streak * 25,
  };
  res.json({ ...strategyView(state, s, user), karmaBreakdown, reviews: s.reviews });
}));

app.post('/api/strategies/:id/vote', route(async (req, res) => {
  const state = await load();
  const user = userOf(state, uidOf(req));
  const s = state.strategies.find(x => x.id === req.params.id);
  if (!s) throw new HttpError(404, 'Strategy not found');
  const c = state.creators[s.cid];
  let message = null;
  if (user.votes.includes(s.id)) {
    user.votes = user.votes.filter(v => v !== s.id); s.up--; c.karma -= 2;
  } else {
    user.votes.push(s.id); s.up++; c.karma += 2;
    user.votedEver = user.votedEver || [];
    if (!user.votedEver.includes(s.id)) { // un-vote + re-vote can't farm the quest or the feed
      user.votedEver.push(s.id);
      message = bumpQuest(user, 'q3', 1);
      addFeed(state, user.name, `upvoted ${s.name}`);
    }
  }
  await save(state);
  res.json({ upvotes: s.up, voted: user.votes.includes(s.id), creatorKarma: c.karma, message });
}));

app.post('/api/strategies', route(async (req, res) => {
  const state = await load();
  const user = userOf(state, uidOf(req));
  const b = req.body || {};
  const str = (v, max) => String(v ?? '').trim().slice(0, max);
  const num = v => Number(v);
  const name = str(b.name, 60), description = str(b.description, 600), instruments = str(b.instruments, 80);
  const category = str(b.category, 40), exchange = str(b.exchange, 20), mode = str(b.mode, 10);
  const maxDD = num(b.maxDD), minCapital = num(b.minCapital), fee = num(b.fee);
  if (name.length < 3) throw new HttpError(400, 'Name needs at least 3 characters');
  if (!CATEGORIES.includes(category)) throw new HttpError(400, 'Unknown category');
  if (description.length < 30) throw new HttpError(400, 'Describe the entry, exit and risk rules in at least 30 characters');
  if (!(maxDD >= 1 && maxDD <= 60)) throw new HttpError(400, 'Max drawdown must be between 1% and 60%');
  if (!(minCapital >= 10000)) throw new HttpError(400, 'Minimum capital must be at least ₹10,000');
  if (!['paper', 'live'].includes(mode)) throw new HttpError(400, 'Mode must be paper or live');
  if (!(fee >= 0 && fee <= 100000)) throw new HttpError(400, 'Fee must be between ₹0 and ₹1,00,000');
  if (fee > 0 && levelOf(user.xp).idx < 2) throw new HttpError(403, 'Paid listings unlock at Trader level (1,500 XP)');
  if (user.strategies.length >= 10) throw new HttpError(429, 'You already have 10 strategies in qualifying');
  const id = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  user.strategies.push({ id, name, category, exchange, instruments, description, maxDD, minCapital, mode, fee, status: 'qualifying', createdAt: Date.now() });
  const message = bumpQuest(user, 'q4', 1);
  addFeed(state, user.name, `submitted ${name} for forward test`);
  await save(state);
  res.status(201).json({ id, status: 'qualifying', qualifiesInDays: 14, message });
}));

app.get('/api/me', route(async (req, res) => {
  const state = await load();
  const uid = uidOf(req);
  const isNew = !state.users[uid];
  const user = userOf(state, uid);
  if (isNew) await save(state);
  const { votes, votedEver, quests, ...pub } = user;
  res.json({
    ...pub,
    level: levelOf(user.xp),
    division: 'Unranked', // becomes a real division once one of the user's strategies qualifies
    strategies: user.strategies.map(s => ({ ...s, day: Math.min(14, Math.floor((Date.now() - s.createdAt) / 864e5)) })),
  });
}));

app.get('/api/quests', route(async (req, res) => {
  const state = await load();
  const user = userOf(state, uidOf(req));
  res.json(QUEST_DEFS.map(q => ({ ...q, progress: user.quests[q.id] || 0 })));
}));

app.get('/api/feed', route(async (req, res) => {
  const state = await load();
  res.json(state.feed.slice(0, 8).map(f => ({ who: f.who, what: f.what, ago: agoText(f.at) })));
}));

// Wipe everything back to the sample data. Needs ADMIN_KEY set in Vercel env vars.
app.post('/api/admin/reset', route(async (req, res) => {
  if (!process.env.ADMIN_KEY || req.get('X-Admin-Key') !== process.env.ADMIN_KEY) throw new HttpError(401, 'Not allowed');
  await reset();
  res.json({ ok: true });
}));

app.use('/api', (req, res) => res.status(404).json({ error: 'No route ' + req.method + ' ' + req.originalUrl }));

export default app;
