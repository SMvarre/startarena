// Seed data and shared game rules for StratArena.
// Everything here is sample data for the prototype.

export const LEVELS = [
  ['Rookie', 0], ['Analyst', 500], ['Trader', 1500],
  ['Quant', 4000], ['Market Wizard', 10000], ['Legend', 25000],
];

export const CATEGORIES = [
  'Option selling', 'Directional', 'Intraday equity',
  'Mean reversion', 'Arbitrage', 'Scalping',
];

export const QUEST_DEFS = [
  { id: 'q1', title: 'Low-vol challenge', desc: 'Best Sharpe this season with max drawdown under 6%. Top 10 win the Iron hands badge.', goal: 1, xp: 300, ends: 'Season end' },
  { id: 'q2', title: 'Review three strategies', desc: 'Write a review of at least 40 words on strategies you follow.', goal: 3, xp: 60, ends: 'Sunday' },
  { id: 'q3', title: 'Upvote five strategies', desc: 'Vote for strategies you have watched for at least a week.', goal: 5, xp: 40, ends: 'Sunday' },
  { id: 'q4', title: 'Publish a strategy', desc: 'Submit any strategy for its 14-day forward test.', goal: 1, xp: 150, ends: 'Sunday' },
  { id: 'q5', title: 'Three green weeks', desc: 'Keep one of your strategies positive for three weeks running.', goal: 3, xp: 120, ends: 'Rolling' },
];

export const levelOf = xp => {
  let i = 0;
  LEVELS.forEach((l, k) => { if (xp >= l[1]) i = k; });
  const cur = LEVELS[i], nxt = LEVELS[i + 1];
  return {
    name: cur[0], idx: i, next: nxt ? nxt[0] : null,
    toNext: nxt ? nxt[1] - xp : 0,
    pct: nxt ? (xp - cur[1]) / (nxt[1] - cur[1]) : 1,
  };
};

export const divOf = score =>
  score >= 1400 ? 'Diamond' : score >= 1000 ? 'Platinum' : score >= 850 ? 'Gold' : score >= 650 ? 'Silver' : 'Bronze';

// Arena score: risk-adjusted performance + adoption + consistency.
export const scoreOf = s =>
  Math.round(s.sharpe * 300 + (s.ret / Math.max(s.dd, 1)) * 90 + Math.log10(s.subs + 1) * 80 + s.streak * 12);

function rng(seed) { let s = (seed * 9301 + 49297) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function makeCurve(seed, ret, dd) {
  const n = 60, r = rng(seed), vol = Math.max(dd, 2) * 0.5;
  let v = 0; const w = [0];
  for (let i = 1; i < n; i++) { v += (r() - 0.5) * vol; w.push(v); }
  return w.map((x, i) => +(100 + (ret * i) / (n - 1) + (x - (w[n - 1] * i) / (n - 1))).toFixed(2));
}

const AVC = ['#2f43e0', '#ff5a36', '#0b8f68', '#8a5cf0', '#c9783c', '#d23a7a', '#1d8fd0', '#5a6182'];
const CREATORS = [
  ['c1', 'Ananya Rao', 'theta_queen', 6840], ['c2', 'Kabir Mehta', 'kabir_m', 5210], ['c3', 'Priya Nair', 'condor_priya', 7420],
  ['c4', 'Rohan Das', 'gapgo_rohan', 2960], ['c5', 'Sneha Kulkarni', 'sneha_q', 2380], ['c6', 'Arjun Iyer', 'arjun920', 3310],
  ['c7', 'Fatima Shaikh', 'crude_fs', 1720], ['c8', 'Vikram Joshi', 'vj_pairs', 1460], ['c9', 'Meera Pillai', 'expiry_meera', 1290],
  ['c10', 'Karthik Reddy', 'kr_swing', 640], ['c11', 'Ishaan Gupta', 'ishaan_vix', 880], ['c12', 'Divya Menon', 'orb_divya', 420],
];

// id, name, creator, category, instruments, ret%, maxDD%, sharpe, win%, subs, upvotes, streak, mode, rankDelta, minCap, fee, description
const STRATS = [
  ['s1', 'Theta Harvest BN', 'c1', 'Option selling', 'BANKNIFTY weekly', 14.2, 4.1, 2.8, 71, 1240, 532, 9, 'live', 0, 250000, 0, 'Sells weekly strangles near 16 delta, adjusts when one leg doubles, flat by Thursday close.'],
  ['s2', 'Momentum Pulse 15m', 'c2', 'Directional', 'NIFTY futures', 18.9, 9.8, 2.1, 54, 860, 410, 6, 'live', -1, 150000, 999, '15-minute breakout with volume filter and ATR trailing stop.'],
  ['s3', 'Iron Condor Weekly', 'c3', 'Option selling', 'FINNIFTY weekly', 9.7, 3.2, 2.6, 78, 2010, 688, 12, 'live', 1, 200000, 0, 'Defined-risk condors placed Monday, managed at 50% profit or 2x credit.'],
  ['s4', 'Gap and Go Equity', 'c4', 'Intraday equity', 'NSE F&O stocks', 11.4, 6.5, 1.9, 49, 430, 214, 4, 'paper', 2, 100000, 0, 'Trades opening gaps above 1.5% with first 5-minute candle confirmation.'],
  ['s5', 'Mean Revert Midcap', 'c5', 'Mean reversion', 'NIFTY Midcap 150', 7.9, 5.0, 1.7, 62, 315, 190, 3, 'live', -2, 300000, 499, 'Buys 3-sigma oversold midcaps, exits at the 20-day mean.'],
  ['s6', 'Straddle Sniper 920', 'c6', 'Option selling', 'NIFTY weekly', 12.8, 11.2, 1.5, 66, 1530, 301, 2, 'live', -3, 180000, 0, 'Classic 9:20 short straddle with 25% per-leg stop loss.'],
  ['s7', 'Crude Breakout', 'c7', 'Directional', 'MCX crude oil', 15.1, 12.9, 1.4, 41, 220, 156, 1, 'paper', 1, 120000, 0, 'Trades range breaks after the US inventory report window.'],
  ['s8', 'Pairs Bank Spread', 'c8', 'Arbitrage', 'HDFCBANK / ICICIBANK', 6.2, 2.9, 2.0, 58, 180, 98, 7, 'paper', 4, 400000, 0, 'Cointegration-based pair, enters at 2 z-score, exits at mean.'],
  ['s9', 'Expiry Day Scalper', 'c9', 'Scalping', 'BANKNIFTY expiry', 8.8, 9.1, 1.2, 52, 640, 120, 0, 'live', -4, 100000, 299, 'Scalps ATM premium decay on expiry afternoon with hard time exit.'],
  ['s10', 'Trend Rider Swing', 'c10', 'Directional', 'NIFTY 100 stocks', 5.4, 4.4, 1.3, 47, 95, 64, 2, 'paper', 3, 200000, 0, 'Weekly 20/50 EMA trend filter, holds 1 to 4 weeks.'],
  ['s11', 'VIX Hedge Butterfly', 'c11', 'Option selling', 'NIFTY monthly', 4.9, 2.2, 1.6, 69, 150, 77, 5, 'paper', 6, 150000, 0, 'Broken-wing butterflies sized by India VIX regime.'],
  ['s12', 'ORB 30 Classic', 'c12', 'Intraday equity', 'NIFTY futures', 3.1, 6.0, 0.7, 45, 410, 52, 0, 'live', -1, 100000, 0, '30-minute opening range breakout with fixed 1:2 reward to risk.'],
];

const REVIEWS = [
  { who: 'Nikhil S.', level: 'Trader', text: 'Held up through the policy week. Exit slippage runs a little higher than the paper numbers suggest.', helpful: 14 },
  { who: 'Aarti K.', level: 'Quant', text: 'Clear rules and the creator answers questions quickly. I would like a daily max-loss switch.', helpful: 9 },
];

export function seed() {
  const now = Date.now(), min = 60e3;
  const creators = {};
  CREATORS.forEach(([id, name, handle, karma], i) => { creators[id] = { id, name, handle, karma, color: AVC[i % AVC.length] }; });
  const strategies = STRATS.map((a, i) => {
    const [id, name, cid, cat, inst, ret, dd, sharpe, win, subs, up, streak, mode, delta, minCap, fee, desc] = a;
    const curve = makeCurve(i + 7, ret, dd);
    const s = { id, name, cid, cat, inst, ret, dd, sharpe, win, subs, up, streak, mode, delta, minCap, fee, desc, curve, reviews: REVIEWS };
    s.week = +((curve[59] / curve[54] - 1) * 100).toFixed(1);
    s.score = scoreOf(s);
    s.div = divOf(s.score);
    return s;
  });
  const feed = [
    ['Priya Nair', 'earned the Hot streak badge', 12], ['Kabir Mehta', 'reached Diamond with Momentum Pulse 15m', 40],
    ['Arjun Iyer', 'broke a two-week streak on a −2.1% day', 60], ['Rohan Das', 'entered the arena with Gap and Go Equity', 120],
    ['Sneha Kulkarni', 'got 12 forks on Mean Revert Midcap', 180],
  ].map(([who, what, ago]) => ({ who, what, at: now - ago * min }));
  return { version: 1, seededAt: now, creators, strategies, feed, users: {} };
}
