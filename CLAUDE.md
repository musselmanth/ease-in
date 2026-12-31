# Ease In

A gym plan app for people who don't know what they're doing at the gym. Preact, Vite and one Cloudflare Worker. See `PROGRESS.md` for what to do next.

When asked to keep improving the app, or with nothing else asked, follow the improvement loop in `PROGRESS.md`.

## Rules

- `npm run check` (types, build, tests) and `npx prettier --check .` must pass before every push. Pushing to `main` deploys.
- Everything shown is worked out from the event log in `src/store.ts`. Saved logs from earlier versions must keep working, so never rename event types or exercise IDs.
- `src/plan/` is pure logic with no browser code. Test it there.
- Every exercise needs instructions in `src/plan/exercises.ts` and an animation in `src/figures/`. Look at each one at the start, middle and end before calling it done.
- The flat drawing in `src/figures/` is the source for the 3D figure too: `src/figures/3d/read.ts` turns it into joints and equipment, and `tune.ts` adds what a side view can't show. Check 3D with `scripts/figures3d.py`. The flat one still shows on phones without 3D, so keep both looking right.
- 3D code loads only when a figure is shown. Nothing outside `src/figures/3d/` may import `three`.
- No component library, CSS framework or web fonts. Keep the main script under 60 kB compressed.
- Yellow in the design always means "where you are" or "what to hold or set".
- Write like a calm, friendly trainer: short plain words, no jargon, no hype, no guilt. Explain any gym term the first time.
- Training choices should trace back to `RESEARCH.md`, or be listed there as judgment.
