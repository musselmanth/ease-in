# Walkthroughs

Quick browser checks that use the app like a person would, on a phone-size screen. They print any page errors and save screenshots to `/tmp/u_*.png`, with contact sheets in `/tmp/m*.png`.

They need Python with Playwright and Pillow, and the app running:

```sh
npm run build && npx wrangler dev --port 8799 --persist-to /tmp/walk
python3 scripts/walk/first_week.py
```

| Script              | What it does                                                                      |
| ------------------- | --------------------------------------------------------------------------------- |
| `first_week.py`     | Setup, three workouts, a personal best, badges, kilograms                         |
| `touch.py`          | Training somewhere else, typing numbers, swiping months                           |
| `library.py`        | Ready-made and custom workouts, circuits, adding an exercise                      |
| `pair.py`           | Going back and forth, and fixing a finished workout                               |
| `offline.py`        | Every screen with no signal, 320 px wide, dark                                    |
| `old_data.py`       | A log and workout saved by an early version                                       |
| `share.py`          | The picture of a finished workout                                                 |
| `beginner.py`       | From the first tap to the first set, in the dark theme                            |
| `accessibility.py`  | An automatic accessibility check of every screen in both themes                   |
| `coming_back.py`    | Opening the app after a month away                                                |
| `tour.py`           | The whole tour on two screen sizes, checking nothing is covered                   |
| `large_text.py`     | Every screen at twice the usual text size                                         |
| `devices.py`        | Saving, signing in, merging, scanning a code and deleting                         |
| `reminders.py`      | Reminder settings, showing a push, and moving a workout from it                   |
| `sideways.py`       | A whole exercise with the phone held sideways                                     |
| `basic_gym.py`      | A gym with no cables, and swapping exercises                                      |
| `mistakes.py`       | Fixing numbers and moving a workout to the right day                              |
| `stretches.py`      | Stretching, from preview to both sides                                            |
| `no_lifting.py`     | Someone who only walks and does circuits                                          |
| `twice_a_day.py`    | Two workouts in one day, then a new plan style                                    |
| `hurts.py`          | Pain before and partway through an exercise                                       |
| `keyboard.py`       | An exercise with only the keyboard, and where focus lands                         |
| `own_workout.py`    | Building, opening, editing and deleting a workout                                 |
| `skipper.py`        | Someone who skips more than they go                                               |
| `five_years.py`     | Speed with five years of workouts on a slow phone                                 |
| `home_dumbbells.py` | Months at home with dumbbells up to 25 lb                                         |
| `quiet.py`          | A nudge that arrives before, during and after a workout                           |
| `full_phone.py`     | Running out of storage mid-workout, then making room                              |
| `update.py`         | A new version arriving mid-workout                                                |
| `two_tabs.py`       | The app open twice, and a sync reply that gets lost                               |
| `wrong_clock.py`    | Workouts logged with the wrong date                                               |
| `restore.py`        | Restoring a cut-off, damaged or older copy                                        |
| `travel.py`         | A reminder after a flight, and a switch to kilograms on another phone mid-workout |
| `sick.py`           | Starting, extending and ending a break, then an easier first day                  |
| `balance.py`        | A 70-year-old does the balance practice                                           |
| `long_break.py`     | The first two workouts back after five months                                     |
| `three_d.py`        | 3D figures: loading, turning, dark mode and phones without 3D                     |
| `phone.py`          | Shared helpers                                                                    |
