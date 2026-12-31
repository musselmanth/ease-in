# Progress: pick up here

The goal: an app that works like a personal trainer and is easy for anyone managing a workout routine. It fits any gym or home, covers every muscle and the heart, bends with real schedules, feels great to use, and never overwhelms.

**To continue:** read this file, then `CLAUDE.md`, `RESEARCH.md` and `PLAN.md`. Do the first unchecked step. Pushing to `main` deploys, so only push work that passes `npm run check`. Save unfinished work to the `trainer` branch.

## Done

- [x] **1. Research.** `RESEARCH.md`
- [x] **2. Training engine.** Workouts A, B and C from slots, three places, 30, 45 or 60 minutes, focus, planned variety, favorites, lighter day, head start for experienced people.
- [x] **3. Cardio, stretching and classes.** Activities on any day, heart minutes, interval progression, guided timers.
- [x] **4. Animations** for all 53 exercises and 8 stretches.
- [x] **5. Screens and brand.** Welcome, four-step setup, main button always in thumb reach, Progress, workout editor, home screen prompt.

## Now: the feel-good project

Principles: celebrate what people did, never shame what they didn't. Reward rest as much as work. Weekly streaks only, and planned breaks never cost one. Keep each moment under two seconds, and never block the next tap. Respect reduced motion.

- [x] **F1. In the moment.** Set checkmarks pop, buzz and a short word of praise. Exercise-done moment. Personal best callouts.
- [x] **F2. The finish.** Full-screen celebration with the brand bars, numbers counting up, bests and what is next.
- [x] **F3. Milestones.** A small collection of badges for showing up, strength, heart and balance, with an unlock moment and a shelf in Progress.
- [x] **F4. The long view.** Weekly streak with kind rules, total weight lifted in fun comparisons, a weekly recap.
- [x] **F5. Little things.** Heart goal reached, plan built, streak kept on Today, smooth transitions between screens.

## Now: more ways to train

Three rotating full-body workouts suit someone training 2 or 3 days a week. A full app also needs:

- [x] **R. What people want from workout apps.** See "What people say about other apps" in `RESEARCH.md`. Built from it: last time's numbers, notes for each exercise, extra rest, kilograms, saved copies, no account, no feed or leaderboards.
- [ ] **T1. Plan styles.** Full body (2 or 3 days), upper/lower (4 days), push/pull/legs (up to 6 days). Results are about the same at equal weekly sets, so people choose what they like.
- [ ] **T2. Workout library.** Ready-made workouts to do any day (core, arms, glutes, circuits, travel), and build your own.
- [ ] **T3. Barbells.** Squat, bench, deadlift, row and overhead press, with animations, a plate guide and how to stay safe alone.
- [ ] **6. Review and polish.** Simulate months for different people, small screens, dark mode, screen readers, offline, old saved data.
- [ ] Later: sync codes, 5 AM reminders, hand-picked videos.

## Design decisions

- Workouts are lists of slots (such as "squat" or "row"). Each slot has a pool of exercises, filtered by place, missing equipment and favorites.
- The rotation is A, B, A, B for the first four workouts, then C joins and it runs C, A, B.
- Time decides how many slots fit: the four main lifts, core, two small exercises, then third sets, then the rest.
- Old saved data must keep working. Never rename an exercise ID, slot ID or event type.
