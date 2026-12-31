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
- [x] **T1. Plan styles.** Full body (2 or 3 days), upper/lower (4 days), push/pull/legs (up to 6 days). Results are about the same at equal weekly sets, so people choose what they like.
- [x] **T2. Workout library.** Ready-made workouts to do any day (core, arms, glutes, circuits, travel), and build your own.
- [x] **T4. Training somewhere else.** A switch on Today for a hotel, home or no equipment, for a day or a trip.
- [x] **T5. Touch.** Swipe months and exercises, drag sheets down, hold or type numbers, tap a day to open it.
- [x] **T3. Barbells.** Squat, bench, deadlift, row and overhead press, with animations, a plate guide and how to stay safe alone.
- [x] **6. Review and polish.** Simulate months for different people, small screens, dark mode, screen readers, offline, old saved data. - [x] **7. Save across devices.** Passkeys (fingerprint, face or screen lock) and a one-time code to scan. No passwords, email or codes to remember. Optional.
- [x] **8. Reminders.** On the day, the night before, a nudge if it's not done, weekly recap, heart goal, after time away, and when a rest ends. Workouts can be moved from the notification.

Next is the improvement loop below.

## The improvement loop

When every step above is done, keep going without being asked. One round at a time:

1. **Use it as someone.** Walk through a real week on a 390 px phone screen as one of these people, and change who each round: a nervous beginner, a busy parent with 30 minutes, a regular lifter on push/pull/legs, a traveler with no equipment, a 65-year-old, someone back after a month off.
2. **Write down** what was slow, confusing, ugly, dull or missing. Count the taps for common jobs.
3. **Pick the one to three changes that help the most people.** Prefer removing or simplifying over adding. If it needs a new setting, look for a good default first.
4. **Build, check, look, push.** Run the checks and the walkthroughs in `scripts/walk`, look at the changed screens in light and dark, then push.
5. **Log the round** below in one line, and move anything not done to Ideas.

Stop a round if checks fail and can't be fixed, and never push half-finished work to `main`. Ask the owner first about anything that costs money, collects data, or removes a feature.

### Rounds

- **Round 1** (Dec 31, 2026): simulated a year for five people. Added long-range badges, badges that don't need weights, a next step for exercises at their top number, and hid plan styles from beginners during setup. Fixed a crash after flying west.
- **Round 2** (Dec 31): a busy parent with 30 minutes. Added going back and forth between two exercises, and fixing the numbers in a finished workout.
- **Round 3** (Dec 31): a 65-year-old with very large text. Every screen now fits at twice the usual text size, and the badge shelf leads with the closest badge.
- **Round 4** (Dec 31): someone who likes telling a friend. A finished workout can be shared as a picture made on the phone.

- **Round 5** (Dec 31): someone with no fixed days. Reminders come every other day instead of daily.
- **Round 6** (Dec 31): a nervous first-timer, seven taps from opening the app to the first set. New exercises now show the animation at the top.

- **Round 7** (Dec 31): someone using a screen reader. An accessibility check of 25 screens in both themes found two small things, now fixed. Finishing a set is announced out loud.

- **Round 8** (Dec 31): someone back after a month. Missed days are quiet instead of crossed out, the heart goal follows recent weeks, and the short version is one tap away.

- **Round 9** (Dec 31): something breaks. A calm screen with a way to save a copy replaces the blank page.
- **Round 10** (Dec 31): a regular lifter. "One more set" adds a bonus set that never counts against progress.

- **Round 11** (Dec 31): the owner wasn't sure what the Workouts tab was for. It's now the Library, for extras, with a link from rest days. Added a tour that points at the real app (replay in Settings) and "i" buttons with short explanations in `src/ui/info.tsx`.

- **Round 12** (Dec 31): a runner who does yoga. The timer shows the whole session at a glance, and an old timer asks to be finished instead of claiming to run.
- **Round 13** (Dec 31): someone a year in. Repeats in an exercise's history fold together, long lists are shorter, and last week's recap leaves by Wednesday.
- **Round 14** (Dec 31): a push/pull/legs lifter using kilograms, on a trip. Without equipment, push and pull days mix in legs instead of four kinds of push-up, and the calendar says when a day is somewhere else.
- **Round 15** (Dec 31): a computer, a tablet and a sideways phone. The tabs move to the side on wide screens, and the tour leaves room for what it's pointing at.
- **Round 16** (Dec 31): someone who's up early on weekdays only. Weekends can have their own reminder time.
- **Round 17** (Dec 31): a workout with the phone sideways. The exercise scrolls on the left, and the button and rest timer stay put on the right.
- **Round 18** (Dec 31): a small, basic gym. Equipment is grouped, so "no cables" is one tap. Anything marked missing goes last when swapping, and picking it unmarks it.
- **Round 19** (Dec 31): someone who logs things wrong. A workout can move to the day it really happened, active days show on the calendar, and a weight that doubles asks to be checked.
- **Round 20** (Dec 31): the owner found that stretches started counting right away. Each new stretch now shows what to do and waits for Start, then the other side follows after a few seconds to switch.
- **Round 21** (Dec 31): someone who only walks and does circuits. Circuits show the first move and wait for Start, the progress bar fits the screen, and Progress drops the lifting parts. Setup, the routine, the summary and the timer load when needed, which took 2 kB off the main script.
- **Round 22** (Dec 31): someone in their late 60s who only uses machines. With dumbbells off, the plan now picks a machine before a push-up.
- **Round 23** (Dec 31): someone who trains twice in a day, then changes plan style. Today says what else was done, and extra workouts read properly in the calendar.
- **Round 24** (Dec 31): someone whose shoulder hurts mid-exercise. "Does something hurt?" explains normal soreness and real pain, keeps the sets already done, and can pick a different exercise from then on.
- **Round 25** (Dec 31): someone using a screen reader or only a keyboard. Focus used to drop to the top of the page when a button was replaced. Now it moves to the new heading or question (`src/ui/focus.ts`).
- **Round 26** (Dec 31): a simulated year for 17 people (`scripts/year.ts`). Light dumbbells bounced between two weights because the next one is such a big jump, so the plan now adds reps first. A very low set drops the weight right away. Missed goals fell from about 45% to 27%. Upper/lower plans get a chest exercise sooner.
- **Round 27** (Dec 31): someone who builds their own workouts. Theirs come first in the Library, Edit is inside the workout, and Close stays in reach on every long sheet.
- **Round 28** (Dec 31): someone who skips more than they go. After two weeks of making less than half, Today offers to change the days, early in the week only.
- **Round 29** (Dec 31): someone with five years of workouts. Progress froze for 3.5 seconds on a slow phone, and now takes 0.3. Badges and streaks are counted in one pass.
- **Round 30** (Dec 31): someone with an hour to train. Calves got 2 sets a week and glutes 14, so hour-long workouts now fit a third small exercise before extra leg sets.
- **Round 31** (Dec 31): someone whose first language isn't English. Checked every word shown for rare ones. Instructions now say butt, backs of your thighs and so on, and the muscle names are explained.
- **Round 32** (Dec 31): someone who wants to see a real person do it. Compared all 68 drawings with their steps, then added 27 short trainer videos from PureGym, matched by title and channel, with the button right under the drawing.
- **Round 33** (Dec 31): someone training at home with a few dumbbells. They can say their heaviest one, and the plan adds reps instead of asking for weights they don't have. The workout screen loads separately, just after Today.
- **Round 34** (Dec 31): videos for curls and planks, 33 in all.
- **Round 35** (Dec 31): a nudge arriving mid-workout. The app leaves a note for the service worker while a workout is open, so nothing interrupts it or offers to move it.
- **Round 36** (Dec 31): someone at the gym at 5 AM, in dark mode. Every main screen reads well. The finish screen's next steps fit on one line, and cable curls have a video.
- **Round 37** (Dec 31): 3D trial only. A lat pulldown, which shows the back and biceps, opening from behind.
- **Round 38** (Dec 31): a phone with no storage left. The warning hid itself after a workout and the next thing logged dropped that workout. Unsaved data is now kept, tried again with every save, and warned about on every screen.
- **Round 39** (Dec 31): things that go wrong. An update no longer reloads the app mid-workout, over the finish screen, or while something is unsaved. Two tabs, a wrong clock and a lost sync reply were already fine, and now have walkthroughs.
- **Round 40** (Dec 31): someone restoring a copy. Restoring says how many workouts here aren't in the copy before replacing them, and a damaged copy keeps every entry that can still be used (`src/plan/mend.ts`).
- **Round 41** (Dec 31): someone sent a link by a friend. Links show a picture in chats, installing on Android shows real screens, and holding the app's icon offers Add activity, Calendar and Library. `scripts/pictures.py` makes the pictures. On phones 360 pixels wide, Start workout and Change plans now sit side by side.
- **Round 42** (Dec 31): someone who travels, and someone with two phones. Reminders move to the new time zone after the first one, without opening the app, and never repeat on the same day when flying west. Only a device that gets reminders sets the time zone, so a laptop at home can't. A workout under way changes units when another phone switches between pounds and kilograms.
- **Round 43** (Dec 31): someone whose thumb slipped. Anything deleted from the calendar can be undone for a few seconds, and fixing a workout can add a forgotten set or change how hard it felt.
- **Round 44** (Dec 31): someone who gets the flu. A break can be set in two taps without knowing when it ends, changed while it's under way, and the first workout back offers a lighter version.
- **Round 45** (Dec 31): a 70-year-old. Added a 4-minute guided balance practice with four new animations. It's in the library for everyone, and suggested from 65 on.
- **Round 46** (Dec 31): someone back after seven months. Fixed the second and third workouts after a break, which went straight back to the old weights. Longer breaks now start lighter, and the first three workouts stay at two sets.
- **Round 47** (Dec 31): the owner said to go 3D. All 72 exercises, stretches and balance moves are now 3D figures you can turn, with the flat drawings as a fallback. The body matches the sex in the profile.
- **Round 48** (Dec 31): the owner asked for plain, muscular figures. One plain mannequin for everyone, with no face, hair, clothes or skin tone. Then three passes over all 72, from the front and behind: weights and machine arms no longer cover the face, hamstring lifts are seen from behind, planks have flat forearms, hands reach the wall, counter and foot they should, and nothing pokes through the body.
- **Round 49** (Dec 31): the owner spotted a twisted leg and a wrong-looking backside on the plank. A straight leg's knee direction was a guess, and it was backward in six moves. Joints now have human limits built in (`person.ts`), `pose.test.ts` checks every move against them, and hands, elbows and feet rest on the floor instead of floating or sinking. The figure is now a soft blue. `JOINTS=1 LOW=1 python3 scripts/figures3d.py x.png` prints joint angles past the limit and how high each part is.
- **Round 50** (Dec 31): the owner spotted arms going through the body, wrong hands, and an arm that kept snapping in the bird dog. The snapping came from rules that switched on all at once, and they now blend. Hands were rebuilt: fingers and thumbs close around bars, flat hands lie flat, and resting hands sit on the hip, knee, thigh or chest. `room.ts` keeps hands and forearms out of the body. All 78 moves were looked at again. The worst were the overhead triceps extension (elbows down, not up), back squat (fists above the bar), table row (hands not on the edge), door frame chest stretch (arm in the wrong place), hip thrust (bar inside the hips) and calf raises (bent knees). `pose.test.ts` now checks smooth movement and hands in the body, on both sides. `JUMPS=2.8`, `OVERLAPS=1.8` and `HANDS=1` in `scripts/figures3d.py` measure the same things and show hands up close.
- **Round 51** (Dec 31): the owner tapped a day on Today and found no exercises in the calendar. Every coming workout now lists its exercises, sets, reps and weights there. `previewWorkout` supposes the workouts before it go to plan, and the screen says it's a guess. The workout's name and a button under the list open the page for changing its exercises, which was only in Settings before.
- **Round 52** (Dec 31): the owner thought the plan was three fixed workouts, because A, B and C sounded like it. Workouts are now named for what they work, and the letters are only IDs in the log. Lists show what's new and which weights went up or down (`differences`). The calendar marks days when exercises change (`Turn`), and the old "Your workouts" page is "Your plan", with a timeline of what changes and when. A pick can last until the next change (`until` on `prefer`) or for good. Core exercises and some curls now rotate through three choices instead of two.
- **Round 53** (Dec 31): an optional first name, for a hello on Today and on the finish screen. People with a plan already are asked once. It stays out of notifications, since those show on a locked screen.
- **Round 54** (Dec 31): the owner asked whether 66 exercises is enough, then said yes to filling the gaps. Ten more: inner and outer thigh machines, assisted pull-up and dip, farmer's carry, cable twist, and four with resistance bands. Two new ideas in the plan: weight that helps (`load.help`, less is harder) and reps that are steps (`walk`). Bands are a checkbox under "Where you work out" for people without a full gym. Only bands and dumbbells people say they have are ever planned.
- **Round 55** (Dec 31): the owner asked why stretches couldn't be paused like workouts. They could, but leaving only offered to stop. Leave now has "Pause and come back later" for every guided timer, Today says it's paused, and starting another routine no longer replaces it. A stretch cut short starts over. Buzzes are longer, strongest at the end of a stretch, silent when you skip, and Settings has a button to try one.

### 3D figures

Live since round 47. A public domain (CC0) MakeHuman body, made plain and muscular by `scripts/body.py`, posed by joint solving and drawn with three.js. It adds about 156 kB of code and 170 kB of body data, compressed, loaded the first time a figure is shown and kept for offline use. Slow phones get a less sharp picture, then the flat drawings. Fit3D's recorded gym movements can't be used: its license bans commercial use and sharing. Not checked on a real phone yet.

### Ideas

- Once there's a domain, make `og:image` in `index.html` a full address. Some chat apps ignore a short one.
- Passkeys are tied to the web address. If the app ever gets its own domain, move before many people save plans.
- Videos for the rest of the exercises. PureGym's channel (`youtube.com/@PureGymVideo`) has 5 to 60 second clips for most of them. Match the equipment and position too, not only the name. Its side plank, dead bug (short one) and one-leg calf raise don't match ours.
- Body weight and measurements over time, off unless wanted
- Two people sharing one phone (each would need their own plan)

## How saving works

- The log only grows, so merging two devices means keeping every event from both (`Account.sync` in `worker/account.ts`). Restoring a copy starts a new generation, and every device then takes the server's log whole.
- Each device gets a random secret in a cookie that scripts can't read. The server keeps only its hash.
- The account ID is stored inside the passkey, so signing in needs no user name and no central list of people.
- Notification keys are made by the `Keys` object on first use. There are no secrets to set up.
- An account made only for reminders is deleted when reminders are turned off.
- `src/plan/reminders.ts` decides what to say. The server runs it with the same plan code as the app, right before sending.

## Waiting on the owner

- **Name and branding.** The owner doesn't love "Ease In" and wants a new name, new branding and a domain before finalizing. They want something short and fun, where the domain is part of the name if possible and doesn't cost much. Turned down so far: Slow Build, As You See Fit (too long), Mostly Fit and other .fit phrases, Lifting Day. On Dec 31 they paused this and will pick a name themselves, so don't suggest any more. Don't change the name, mark or colors until they choose. Improvement rounds can carry on with everything else.

## Design decisions

- Workouts are lists of slots (such as "squat" or "row"). Each slot has a pool of exercises, filtered by place, missing equipment and favorites.
- The rotation is A, B, A, B for the first four workouts, then C joins and it runs C, A, B.
- Time decides how many slots fit: the four main lifts, core, two small exercises, then third sets, then the rest.
- Old saved data must keep working. Never rename an exercise ID, slot ID or event type.
