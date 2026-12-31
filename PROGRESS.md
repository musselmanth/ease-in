# Progress: pick up here

The goal for this version: an app that works like a personal trainer for someone who knows nothing about working out. It should fit any gym or home, cover every muscle and the heart, bend with real schedules, and never overwhelm.

**To continue:** read this file, then `CLAUDE.md`, `RESEARCH.md` and `PLAN.md`. Do the first unchecked step. Every push to `main` deploys to Cloudflare, so only push work that passes `npm run check`.

## Steps

- [x] **1. Research.** `RESEARCH.md`
- [ ] **2. Training engine.** Workouts A, B and C built from movement slots. Full gym, dumbbells or no equipment. 30, 45 or 60 minutes. One focus area. Planned variety. Favorites. Lighter day. Muscle coverage tests.
- [ ] **3. Cardio, stretching and classes.** Any activity on any weekday, logging extras, weekly heart minutes, interval progression, guided timers for intervals and stretching.
- [ ] **4. Animations and instructions** for every new exercise and stretch.
- [ ] **5. Screens.** Setup, Today, workout, finish summary, Progress tab, Settings.
- [ ] **6. Review and polish.** Simulate months for different people, small screens, dark mode, screen readers, offline, old saved data.
- [ ] Later: sync codes, 5 AM reminders, hand-picked videos.

## Design decisions

- Workouts are lists of slots (such as "squat" or "row"). Each slot has a pool of exercises, filtered by place, missing equipment and favorites.
- The rotation is A, B, A, B for the first four workouts, then A, B, C.
- Time decides how many slots fit: main lifts first, then core, then smaller exercises, then third sets.
- Old saved data must keep working. Never rename an exercise ID or event type.

## Notes

Nothing in progress.
