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

- `src/` is the app and `worker/` is the API and storage.
- `npm run icons` rebuilds the PNG icons from the SVGs.

## Deploy

Cloudflare builds and deploys every push to `main`. One-time setup, in the Cloudflare dashboard under **Workers & Pages**: create an application, import this repository, and set:

- **Project name:** `ease-in`
- **Build command:** `npm run check`
- **Deploy command:** `npx wrangler deploy`

No secrets or database setup needed. GitHub Actions also runs the checks on pushes and pull requests.
