# StratArena prototype

A gamified marketplace where outside users contribute stock-market strategies. Strategies earn karma, climb a seasonal leaderboard, and creators level up through quests and badges.

- `index.html`: the frontend (single page, no build step)
- `lib/app.js`: the backend API (Express)
- `lib/store.js`: storage (in-memory by default, Upstash Redis if connected)
- `lib/seed.js`: sample data and game rules (levels, divisions, quests, scoring)
- `api/index.js`: Vercel entry point; `vercel.json` sends every `/api/*` request to it
- `local.js`: runs the site on your laptop

## Run locally

```bash
npm install
npm run dev
# open http://localhost:3000
```

## Deploy on Vercel

Push this folder to the GitHub repo connected to Vercel. Vercel redeploys on every push.
Project settings: Framework Preset **Other**, no build command, root directory `./`.

Check it worked: open `https://<your-app>.vercel.app/api/health`. You should see `{"ok":true,...}`.

## Make data permanent (optional, free)

Without a database, data lives in memory: votes and submissions reset whenever Vercel starts a fresh instance.
To keep them:

1. Vercel dashboard → your project → **Storage** → **Create** / **Browse Marketplace** → **Upstash** (Redis) → create a free database and connect it to this project.
2. Redeploy. `/api/health` should now show `"storage":"redis"`.

The code reads `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN` or `KV_REST_API_URL`/`KV_REST_API_TOKEN`, whichever Vercel adds.

## Environment variables (all optional)

| Name | What it does |
| --- | --- |
| `ADMIN_KEY` | Enables `POST /api/admin/reset` (send header `X-Admin-Key`) to restore the sample data |
| `CORS_ORIGIN` | Only if the frontend is hosted on a different domain, e.g. `https://my-frontend.vercel.app` |

## API

Every request sends `X-User-Id` (a random id the browser keeps in localStorage) until real login exists.
Errors return `{ "error": "message" }`.

| Method | Path | Returns |
| --- | --- | --- |
| GET | `/api/health` | `{ ok, storage, strategies, users }` |
| GET | `/api/leaderboard?period=season\|week\|rising\|voted&category=All&q=` | `{ season, items[] }` |
| GET | `/api/creators` | creators ranked by karma |
| GET | `/api/strategies/:id` | strategy + karma breakdown + reviews |
| POST | `/api/strategies/:id/vote` | toggles vote → `{ upvotes, voted, creatorKarma, message }` |
| POST | `/api/strategies` | submit for forward test → `201 { id, status, qualifiesInDays, message }` |
| GET | `/api/me` | current user: XP, level, badges, own strategies |
| GET | `/api/quests` | quests with this user's progress |
| GET | `/api/feed` | latest arena activity |
| POST | `/api/admin/reset` | resets to sample data (needs `ADMIN_KEY`) |

Server-side rules already enforced: input validation, paid listings only from Trader level (1,500 XP), max 10 strategies in qualifying per user, re-voting can't farm quests.

## Not built yet

Real login (replace `X-User-Id`), a relational database (Postgres) instead of one JSON document, the forward-test engine that turns qualifying strategies into ranked ones, reviews and forks, broker integration.
