# Ease In: development plan

A gym plan for people who don't like feeling lost at the gym. Open it, see today's workout, know exactly what to do, leave.

"Ease In" is a working title.

## What it has to do

- Say what today is: lifting, cardio, yoga or rest. For gym days, list the exercises, weights, sets and reps.
- Show each movement clearly enough that you walk in knowing how to do it.
- Let you skip a day and rearrange the calendar around it.
- Raise weights based on workouts completed, not days passed.
- Work for other people: each person enters their own details and gets their own plan.
- Sync between devices with a code. No accounts.
- Install on iPhone and Chrome, work offline, and send a 5 AM reminder on workout days.

## Stack

| Piece    | Choice                            | Why                                                                                                            |
| -------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| UI       | Preact + TypeScript               | The same components and hooks as React in a few kB. Setup, calendar and live workout screens need a framework. |
| Build    | Vite                              | Fast, and already used in Parcels                                                                              |
| Server   | One Cloudflare Worker             | Serves the app, the sync API and the reminder schedule                                                         |
| Database | Cloudflare D1 (SQLite)            | Sync data and notification subscriptions                                                                       |
| Offline  | Small hand-written service worker | About 40 lines, no library                                                                                     |
| Tests    | Vitest                            | API tests run in the real Workers runtime                                                                      |
| Deploy   | GitHub Actions                    | Every push to `main` is checked, then deployed                                                                 |

Rules: no component library, no CSS framework, system fonts, animations loaded only when opened, and under 60 kB of compressed JavaScript.

It should fit Cloudflare's free plan: 100,000 requests a day, 10 ms of CPU per request and 5 scheduled triggers per account (this uses one).

## The key design decision

The app stores two things: **your profile** and **a log of what happened** (finished a workout, skipped a day, swapped an exercise). Everything else is calculated from those: the calendar, the current phase and every weight.

- **Skipping** just adds a line to the log, and the calendar recalculates.
- **Syncing** combines two logs. Nothing gets overwritten, even if both devices were offline.
- **Reminders** use the same code on the server, so they always match the app.
- **Testing** is easy: given this log, expect this calendar.

## The training plan

General fitness guidance, not medical advice. Setup includes a short health check that says to see a doctor first if anything is flagged.

### Phases

You move up by finishing workouts. If life gets in the way, the plan waits.

| Phase    | Lifting workouts done | Lifting                                        | Cardio                                         |
| -------- | --------------------- | ---------------------------------------------- | ---------------------------------------------- |
| 1. Learn | 0 to 4                | 2 days a week, 2 sets each, about 35 min       | 10 min easy walk or bike after lifting         |
| 2. Build | 5 to 16               | 3 days a week, 2 to 3 sets                     | 15 min after lifting, optional 20 min Saturday |
| 3. Grow  | 17 and up             | 3 days a week, 3 sets, plus arms and shoulders | 15 to 20 min, one day with gentle intervals    |

A typical week with Saturday yoga:

| Phase | Mon  | Tue  | Wed  | Thu  | Fri  | Sat                    | Sun  |
| ----- | ---- | ---- | ---- | ---- | ---- | ---------------------- | ---- |
| 1     | Rest | Lift | Rest | Lift | Rest | Yoga                   | Rest |
| 2, 3  | Lift | Rest | Lift | Rest | Lift | Yoga + optional cardio | Rest |

Basis: the American College of Sports Medicine's 2009 guidance suggests 2 to 3 days a week for beginners. Its 2026 update puts consistency first and suggests about 10 sets per muscle group a week for growth, which phase 3 builds toward.

### Workouts

A and B alternate. Everything is safe without a spotter: machines, cables, dumbbells and floor work, with no barbell bench press or barbell squats. Each exercise has a swap for when a machine is missing or taken.

| Workout A                  | Swap                 | First weight* |
| -------------------------- | -------------------- | ------------- |
| Leg press                  | Goblet squat         | 90 lb         |
| Chest press machine        | Dumbbell bench press | 50 lb         |
| Seated cable row           | One-arm dumbbell row | 60 lb         |
| Dumbbell Romanian deadlift | Seated leg curl      | 20 lb each    |
| Dead bug                   | Reverse crunch       | Bodyweight    |
| Plank                      | Plank on knees       | 20 seconds    |

| Workout B                      | Swap                       | First weight* |
| ------------------------------ | -------------------------- | ------------- |
| Goblet squat                   | Leg press                  | 25 lb         |
| Lat pulldown                   | Assisted pull-up machine   | 70 lb         |
| Seated dumbbell shoulder press | Shoulder press machine     | 15 lb each    |
| Seated leg curl                | Dumbbell Romanian deadlift | 50 lb         |
| Cable crunch                   | Reverse crunch             | 30 lb         |
| Pallof press                   | Side plank                 | 10 lb         |

Phase 3 adds lateral raises, curls and triceps pushdowns.

\* Example for a 200 lb man who is new to lifting. These are deliberately light estimates scaled from body weight, sex, age and experience, not a published standard, and machines vary. The first session is for finding the right number: if 12 reps feels like you could do 5 or more extra, go up a step.

### How weights go up

Reps go up first, then weight:

1. Start at 8 to 12 reps. After each exercise, tap **Easy**, **Good** or **Hard**.
2. Reach 12 reps on every set without tapping Hard, and next time the weight goes up one step: 5 lb per dumbbell or upper-body machine, 10 lb on leg press.
3. Miss 8 reps two workouts in a row, and it drops about 10%.
4. Away for more than 10 days, it drops about 10%. After 3 weeks, about 20%.

### Skipping a day

- The missed workout moves to the next free day, and no workout is lost from the sequence.
- Lifting days always have at least one day between them.
- Later workouts resume on your usual days. Two workouts are never crammed together to catch up.
- Yoga stays on Saturday.

Example: skip Wednesday and that workout moves to Thursday. Friday becomes rest, and the next one is Monday.

### Abs

The core work builds the muscle. How visible it is depends mostly on body fat, so the app will say that honestly instead of promising abs by a date.

## Exercise visuals

1. **Built-in animation.** An original looping figure for each exercise that shows start, finish and tempo, and highlights the working muscles. Works offline.
2. **Real video.** An embedded YouTube demo that loads only when tapped, picked and checked by hand.
3. **Gym confidence notes.** How to find the machine, set the seat, change the weight, what it should feel like, and the common mistake.

Ruled out for now:

- **Free Exercise DB photos.** The text is public domain, but the project says not to assume the photos are.
- **MuscleWiki API.** Great front and side videos with a free tier, but its terms bar adding the API key at edge nodes, which is probably how a Worker would do it. Worth asking them if the YouTube embeds fall short.

## Sync codes

The Parcels approach, slightly stronger because this holds body stats: a 12-character code such as `K7Q4 MX2P 9TRW`. The server stores only a hash of it and limits guesses. Sync is optional, and there is a button to delete everything on the server.

On iPhone, the installed app doesn't share saved data with Safari. Setup will therefore suggest installing first, and offer a code to anyone who started in the browser.

## Reminders

- A schedule runs every 15 minutes and sends to people whose local reminder time has arrived. The default is 5:00 AM, only on workout days.
- The message says what's on: "Workout A today: 6 exercises, about 35 minutes."
- An optional heads-up the night before, since 5 AM is late to find out.
- iPhone needs iOS 16.4 or later, the app on the Home Screen, and a tap on "Turn on reminders".
- Notifications follow the phone's silent and Focus settings. They are not alarms.

## Milestones

- [x] **0. Foundation.** Repo, app shell, Worker, database, install support, offline, tests, automatic deploy.
- [ ] **1. Usable at the gym.** Setup questions, plan engine with tests, Today screen, workout screen with sets and rest timer, calendar with skip, weight progression. Written instructions and video links for every exercise.
- [ ] **2. Visuals.** Animations and embedded videos. Two exercises first to agree on the style, then the rest.
- [ ] **3. Sync.** Codes, automatic sync, delete my data.
- [ ] **4. Reminders.** Notifications, time setting, night-before option.
- [ ] **5. Polish.** Progress charts, accessibility and iPhone pass, custom domain if wanted.

Milestone 1 comes first because it's the part that gets someone through the gym door.

## Open questions

1. Is Monday, Wednesday, Friday right, or do other days suit better?
2. What does the rec center have? Photos of the weight room would help match the swaps.
3. Any injuries or movements to avoid?

## Sources

- [ACSM 2026 resistance training update](https://acsm.org/resistance-training-guidelines-update-2026/)
- [ACSM 2009 progression models](https://pubmed.ncbi.nlm.nih.gov/19204579/)
- [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- [WebKit: web push on iPhone](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
- [Free Exercise DB license note](https://github.com/yuhonas/free-exercise-db#license--attribution)
- [MuscleWiki API terms](https://api.musclewiki.com/api-terms)
