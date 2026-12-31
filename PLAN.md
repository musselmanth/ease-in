# Ease In: development plan

> This is the original plan. `PROGRESS.md` has what's built and what's next.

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

| Piece   | Choice                            | Why                                                                                                            |
| ------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| UI      | Preact + TypeScript               | The same components and hooks as React in a few kB. Setup, calendar and live workout screens need a framework. |
| Build   | Vite                              | Fast, and already used in Parcels                                                                              |
| Server  | One Cloudflare Worker             | Serves the app and the sync API                                                                                |
| Storage | Durable Objects, one per person   | As in Radgammon. Each holds one person's log and sets its own reminder alarm. Needs no database setup          |
| Offline | Small hand-written service worker | About 40 lines, no library                                                                                     |
| Tests   | Vitest                            | API tests run in the real Workers runtime                                                                      |
| Deploy  | Cloudflare, connected to GitHub   | As in Radgammon. Every push to `main` is built, tested and deployed                                            |

Rules: no component library, no CSS framework, system fonts, animations loaded only when opened, and under 60 kB of compressed JavaScript.

It should fit Cloudflare's free plan: 100,000 requests a day and 10 ms of CPU per request.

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
| 1. Learn | 0 to 4                | 2 days a week, 2 sets each, about 40 min       | 10 min easy walk or bike after lifting         |
| 2. Build | 5 to 16               | 3 days a week, 2 to 3 sets                     | 15 min after lifting, optional 20 min Saturday |
| 3. Grow  | 17 and up             | 3 days a week, 3 sets, plus arms and shoulders | 15 to 20 min, one day with gentle intervals    |

Each person sets what every weekday is for: lifting, yoga, cardio or rest. The default is lifting on Sunday, Tuesday and Thursday. Phase 1 uses the two lifting days that are spread out most evenly:

| Phase | Sun  | Mon  | Tue  | Wed  | Thu  | Fri  | Sat                    |
| ----- | ---- | ---- | ---- | ---- | ---- | ---- | ---------------------- |
| 1     | Lift | Rest | Rest | Rest | Lift | Rest | Yoga                   |
| 2, 3  | Lift | Rest | Lift | Rest | Lift | Rest | Yoga + optional cardio |

Basis: the American College of Sports Medicine's 2009 guidance suggests 2 to 3 days a week for beginners. Its 2026 update puts consistency first and suggests about 10 sets per muscle group a week for growth, which phase 3 builds toward.

### Workouts

A and B alternate. Everything is safe without a spotter: machines, cables, dumbbells and floor work, with no barbell bench press or barbell squats. Every exercise has one or two alternatives that work the same muscles. Swap for one day when a machine is taken, or mark it as not at your gym and the plan always uses an alternative.

| Workout A                  | Alternatives                          | First weight\* |
| -------------------------- | ------------------------------------- | -------------- |
| Leg press                  | Goblet squat, dumbbell step-up        | 90 lb          |
| Chest press machine        | Dumbbell bench press, incline push-up | 50 lb          |
| Seated cable row           | One-arm dumbbell row, row machine     | 60 lb          |
| Dumbbell Romanian deadlift | Seated leg curl, glute bridge         | 20 lb each     |
| Dead bug                   | Reverse crunch, bird dog              | Bodyweight     |
| Plank                      | Plank on knees, side plank            | 20 seconds     |

| Workout B                      | Alternatives                                | First weight\* |
| ------------------------------ | ------------------------------------------- | -------------- |
| Goblet squat                   | Leg press, dumbbell step-up                 | 25 lb          |
| Lat pulldown                   | Straight-arm pulldown, one-arm dumbbell row | 70 lb          |
| Seated dumbbell shoulder press | Shoulder press machine, half-kneeling press | 15 lb each     |
| Seated leg curl                | Dumbbell Romanian deadlift, glute bridge    | 50 lb          |
| Cable crunch                   | Ab crunch machine, reverse crunch           | 30 lb          |
| Pallof press                   | Side plank, bird dog                        | 10 lb          |

Phase 3 adds lateral raises, curls and triceps pushdowns.

\* Example for a 200 lb man who is new to lifting. These are deliberately light estimates scaled from body weight, sex, age and experience, not a published standard, and machines vary. The first session is for finding the right number, so the weight can be changed on the spot.

### How weights go up

Reps go up first, then weight:

1. Start by aiming for 10 reps. After each exercise, tap **Easy**, **Good** or **Hard**.
2. Hit the target without tapping Hard, and next time it's one rep more.
3. Reach 12 reps on every set, and the weight goes up one step (5 lb for most things, 10 lb on leg press, 2.5 lb on lateral raises) and the target returns to 10. Tapping Easy moves up a step sooner.
4. Drop below 8 reps two workouts in a row, and the weight drops about 10%.
5. Away for more than 10 days, it drops about 10%. After 3 weeks, about 20%.

### When plans change

One **Change plans** button on any day, so none of this clutters setup:

- **Short on time:** 4 main exercises, 2 sets each, about 25 minutes. It counts as a full workout.
- **Move to another day:** only offers days that keep the order and a rest day.
- **Skip:** the plan finds the next good day (rules below).
- **This week is different:** change the days for one week only.
- **Take a break:** pick the first day back. Nothing counts as missed.

People whose weeks are never the same can choose "It changes every week" and how often to lift. There are no fixed days then: the next workout is ready on any open day until the week's goal is met. A past workout that wasn't tracked can be added from the calendar.

Rules for skipped workouts:

- The missed workout moves to the next free day, and no workout is lost from the sequence.
- Lifting days always have at least one day between them.
- Later workouts resume on your usual days. Two workouts are never crammed together to catch up.
- Yoga days stay put. A workout moves past them.
- A past workout that was never logged counts as missed and moves the same way.

Example: skip Tuesday and that workout moves to Wednesday. Thursday becomes rest, and the next one is Sunday.

### Abs

The core work builds the muscle. How visible it is depends mostly on body fat, so the app will say that honestly instead of promising abs by a date.

## Exercise visuals

1. **Built-in animation.** An original looping figure for each exercise that shows start, finish and tempo, and highlights the working muscles. Works offline.
2. **Real video.** An embedded YouTube demo that loads only when tapped. Someone watches each one before it's final.
3. **Gym confidence notes.** How to find the machine, set the seat, change the weight, what it should feel like, and the common mistake.

Ruled out for now:

- **Free Exercise DB photos.** The text is public domain, but the project says not to assume the photos are.
- **MuscleWiki API.** Great front and side videos with a free tier, but its terms bar adding the API key at edge nodes, which is probably how a Worker would do it. Worth asking them if the YouTube embeds fall short.

## Sync codes

The Parcels approach, slightly stronger because this holds body stats: a 12-character code such as `K7Q4 MX2P 9TRW`. The server stores only a hash of it and limits guesses. Sync is optional, and there is a button to delete everything on the server.

On iPhone, the installed app doesn't share saved data with Safari. Setup will therefore suggest installing first, and offer a code to anyone who started in the browser.

## Reminders

- Each person's storage sets its own alarm for their next workout morning. The default is 5:00 AM local time.
- The message says what's on: "Workout A today: 6 exercises, about 40 minutes."
- An optional heads-up the night before, since 5 AM is late to find out.
- iPhone needs iOS 16.4 or later, the app on the Home Screen, and a tap on "Turn on reminders".
- Notifications follow the phone's silent and Focus settings. They are not alarms.

## Milestones

- [x] **0. Foundation.** Repo, app shell, Worker, storage, install support, offline, tests, automatic deploy.
- [x] **1. Usable at the gym.** Setup questions, plan engine with tests, Today screen, workout screen with sets and rest timer, calendar with skip, weight progression. Written instructions and a YouTube search link for every exercise. Until milestone 3, data lives only on the device.
- [ ] **2. Visuals.** Animations and embedded videos. All 32 animations are done, and leg press and Romanian deadlift have videos. Still to do: pick videos for the other 30.
- [ ] **3. Sync.** Codes, automatic sync, delete my data.
- [ ] **4. Reminders.** Notifications, time setting, night-before option.
- [ ] **5. Polish.** Progress charts, accessibility and iPhone pass, custom domain if wanted.

Milestone 1 comes first because it's the part that gets someone through the gym door.

## Sources

- [ACSM 2026 resistance training update](https://acsm.org/resistance-training-guidelines-update-2026/)
- [ACSM 2009 progression models](https://pubmed.ncbi.nlm.nih.gov/19204579/)
- [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- [WebKit: web push on iPhone](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
- [Free Exercise DB license note](https://github.com/yuhonas/free-exercise-db#license--attribution)
- [MuscleWiki API terms](https://api.musclewiki.com/api-terms)
