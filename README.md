# Ease In

A gym plan that starts small and grows with the workouts you actually do. See [PLAN.md](PLAN.md) for the design and milestones.

## Develop

Needs Node 22 or later.

```sh
npm install
npm run dev      # app on http://localhost:5173, API on 8787
npm run check    # types, build and tests
npm run preview  # production build with offline support, on http://localhost:8787
```

- `src/` is the app, `worker/` is the API, and `migrations/` is the database.
- `npm run icons` rebuilds the PNG icons from the SVGs.

## Deploy

Pushing to `main` runs the checks and deploys to Cloudflare. The first deploy creates the database.

One-time setup:

1. In Cloudflare, go to **My Profile > API Tokens > Create Token** and use the **Edit Cloudflare Workers** template. Add the permission **Account > D1 > Edit**, and limit it to your account.
2. In this repo, go to **Settings > Secrets and variables > Actions** and add:
   - `CLOUDFLARE_API_TOKEN`: the token
   - `CLOUDFLARE_ACCOUNT_ID`: shown on the Workers & Pages overview
3. Go to **Actions > Check and deploy > Run workflow**.
