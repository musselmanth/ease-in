import { useEffect, useState } from 'preact/hooks';
import { DEFAULT_PREFS, type ReminderPrefs } from '../plan/reminders';
import { notifyState, turnOff, turnOn, type NotifyState } from '../notify';
import { setSettings, showToast, useApp } from '../store';
import { api } from '../sync';
import { Sheet } from './parts';

const KINDS: { key: keyof ReminderPrefs; label: string; hint: string; from?: string }[] = [
  { key: 'day', label: 'On the day', hint: "What's planned and how long it takes" },
  { key: 'before', label: 'The night before', hint: 'Time to set out your clothes' },
  { key: 'later', label: "If it's not done yet", hint: 'One nudge, with a button to move it to tomorrow' },
  { key: 'recap', label: 'Your week', hint: 'Sunday at 10 AM, how last week went' },
  {
    key: 'heart',
    label: 'Almost at your heart goal',
    hint: 'Saturday, only when a short walk would finish it',
  },
  { key: 'back', label: 'After time away', hint: 'Two friendly notes, and then quiet' },
];

function Toggle(props: { label: string; hint: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label class="toggle">
      <span>
        {props.label}
        <small>{props.hint}</small>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={props.on}
        onChange={(e) => props.onChange(e.currentTarget.checked)}
      />
    </label>
  );
}

const Time = (props: { label: string; value: string; onChange: (value: string) => void }) => (
  <label class="time">
    <span>{props.label}</span>
    <input
      type="time"
      value={props.value}
      onChange={(e) => e.currentTarget.value && props.onChange(e.currentTarget.value)}
    />
  </label>
);

export function Reminders({ onClose }: { onClose: () => void }) {
  const { settings, account } = useApp();
  const [state, setState] = useState<NotifyState | null>(null);
  const [prefs, setPrefs] = useState<ReminderPrefs>(DEFAULT_PREFS);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    notifyState().then((now) => {
      setState(now);
      if (now === 'on')
        api('me')
          .then((me) => {
            setPrefs(me.prefs);
            // The server let go of this device, such as after a long time away.
            if (!me.push) setState('off');
          })
          .catch((error) => setProblem(error.message));
    });
  }, []);

  const save = async (next: ReminderPrefs) => {
    const before = prefs;
    setPrefs(next);
    setProblem('');
    if (state !== 'on') return;
    try {
      await api('prefs', { prefs: next });
    } catch (error) {
      setPrefs(before);
      setProblem((error as Error).message);
    }
  };
  const start = async () => {
    setBusy(true);
    setProblem('');
    try {
      await turnOn();
      await api('prefs', { prefs });
      setState('on');
      api('push/test').catch(() => {});
    } catch (error) {
      setProblem((error as Error).message);
      setState(await notifyState());
    }
    setBusy(false);
  };

  return (
    <Sheet title="Reminders" onClose={onClose}>
      {state === 'unsupported' && (
        <p>
          This browser can't show notifications. Open Ease In in Chrome, Edge, Firefox or Safari to use them.
        </p>
      )}
      {state === 'install-first' && (
        <>
          <p>On iPhone and iPad, reminders work once Ease In is on your home screen.</p>
          <ol class="points">
            <li>In Safari, tap Share</li>
            <li>Tap "Add to Home Screen"</li>
            <li>Open Ease In from there and come back to this page</li>
          </ol>
        </>
      )}
      {state === 'blocked' && (
        <>
          <p>Notifications are blocked for Ease In, so it can't ask again.</p>
          <p>
            To allow them, press and hold the Ease In icon, tap App info, then Notifications. In a browser,
            tap the icon beside the web address.
          </p>
        </>
      )}
      {state === 'off' && (
        <>
          <p>Get a heads-up on workout days, with what's planned. Nothing on rest days or breaks.</p>
          <Time
            label="Remind me at"
            value={prefs.day.time}
            onChange={(time) => save({ ...prefs, day: { on: true, time } })}
          />
          <p class="muted">
            To know what to remind you about, a copy of your plan is saved online.
            {!account?.kept && ' Turning reminders off deletes it.'}
          </p>
        </>
      )}
      {problem && (
        <p class="problem" role="alert">
          {problem}
        </p>
      )}
      {state === 'off' && (
        <div class="actions">
          <button class="button" disabled={busy} onClick={start}>
            {busy ? 'One moment' : 'Turn on reminders'}
          </button>
        </div>
      )}
      {state === 'on' && (
        <>
          <p>You'll never get more than one of these at a time, and they stop when a workout is done.</p>
          <div class="toggles">
            {KINDS.map(({ key, label, hint }) => {
              const value = prefs[key];
              return (
                <div key={key}>
                  <Toggle
                    label={label}
                    hint={hint}
                    on={value.on}
                    onChange={(on) => save({ ...prefs, [key]: { ...value, on } })}
                  />
                  {value.on && 'time' in value && (
                    <Time
                      label={key === 'day' && prefs.day.weekend ? 'Weekdays' : 'Time'}
                      value={value.time}
                      onChange={(time) => save({ ...prefs, [key]: { ...value, time } })}
                    />
                  )}
                  {key === 'day' &&
                    value.on &&
                    (prefs.day.weekend ? (
                      <>
                        <Time
                          label="Weekends"
                          value={prefs.day.weekend}
                          onChange={(weekend) => save({ ...prefs, day: { ...prefs.day, weekend } })}
                        />
                        <button
                          class="text"
                          onClick={() => save({ ...prefs, day: { on: true, time: prefs.day.time } })}
                        >
                          Same time every day
                        </button>
                      </>
                    ) : (
                      <button
                        class="text"
                        onClick={() => save({ ...prefs, day: { ...prefs.day, weekend: '09:00' } })}
                      >
                        Different time on weekends
                      </button>
                    ))}
                </div>
              );
            })}
            <Toggle
              label="When a rest is over"
              hint="Only if you've switched to another app"
              on={!settings.quietRest}
              onChange={(on) => setSettings({ ...settings, quietRest: !on })}
            />
          </div>
          <div class="row">
            <button
              class="text"
              onClick={() =>
                api('push/test')
                  .then(() => showToast('Sent', 'It should show up in a few seconds.'))
                  .catch((error) => setProblem(error.message))
              }
            >
              Send a test
            </button>
            <button
              class="text danger"
              onClick={async () => {
                try {
                  await turnOff();
                  setState('off');
                } catch (error) {
                  setProblem((error as Error).message);
                }
              }}
            >
              Turn all off
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}
