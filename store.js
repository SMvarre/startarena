// Storage for the whole app state.
// - No env vars: keeps state in memory (resets when the server restarts or Vercel starts a new instance).
// - With Upstash Redis env vars (added automatically when you connect Upstash from Vercel's Storage tab):
//   state is saved as one JSON document, so it survives restarts and is shared by all instances.
import { seed } from './seed.js';

const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const KEY = 'stratarena:state:v1';

export const storageMode = URL_ && TOKEN ? 'redis' : 'memory';
let mem = null;

async function redis(cmd) {
  const r = await fetch(URL_, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  const j = await r.json();
  if (j.error) throw new Error('Redis: ' + j.error);
  return j.result;
}

export async function load() {
  if (storageMode === 'memory') {
    if (!mem) mem = seed();
    return mem;
  }
  const raw = await redis(['GET', KEY]);
  if (raw) return JSON.parse(raw);
  const s = seed();
  await redis(['SET', KEY, JSON.stringify(s)]);
  return s;
}

export async function save(state) {
  if (storageMode === 'memory') { mem = state; return; }
  await redis(['SET', KEY, JSON.stringify(state)]);
}

export async function reset() {
  const s = seed();
  await save(s);
  return s;
}
