import { useEffect, useState } from 'preact/hooks';
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser';
import { renderSVG } from 'uqr';
import { eraseEverything, latest, setAccount, showToast, useApp } from '../store';
import { adopt, api, ApiError, createAccount, deviceName, sync } from '../sync';
import { Mark } from './brand';
import { Sheet } from './parts';

/** What someone sees when the phone's own screen is closed or can't be used. */
const explain = (error: unknown) => {
  if (error instanceof ApiError) return error.message;
  const name = (error as Error).name;
  if (name === 'NotAllowedError' || name === 'AbortError')
    return 'That was closed before it finished. Nothing changed.';
  if (name === 'InvalidStateError') return 'This device can already sign in.';
  console.error(error);
  return "Your phone couldn't do that. Try adding a device with a code instead.";
};

/** Runs something that can fail, showing progress and any problem in plain words. */
function useTask() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setProblem('');
    try {
      await task();
    } catch (error) {
      setProblem(explain(error));
    }
    setBusy(false);
  };
  const Problem = () =>
    problem ? (
      <p class="problem" role="alert">
        {problem}
      </p>
    ) : null;
  return { busy, run, Problem };
}

async function addPasskey() {
  const optionsJSON = await api('passkey/options');
  const response = await startRegistration({ optionsJSON });
  return api('passkey', { response });
}

/** Creates the saved plan and the sign-in together, and leaves nothing behind if the sign-in is canceled. */
async function savePlan() {
  const isNew = !latest().account;
  if (isNew) await createAccount();
  try {
    await addPasskey();
  } catch (error) {
    if (isNew) {
      await api('delete').catch(() => {});
      setAccount(null);
    }
    throw error;
  }
  keep();
}

/** There's now a way back to this plan from somewhere else. */
const keep = () => {
  const { account } = latest();
  if (account) setAccount({ ...account, kept: true });
};

async function signIn(combine: boolean) {
  const optionsJSON = await api('login/options');
  const response = await startAuthentication({ optionsJSON });
  // A plan saved only for this device's reminders would be left behind, so close it first.
  if (latest().account) await api('leave').catch(() => {});
  await api('login', { response, device: deviceName() });
  await adopt(combine);
}

interface Me {
  passkeys: number;
  devices: { name: string; seen: number; here: boolean }[];
}

const ago = (ms: number) => {
  const minutes = Math.round((Date.now() - ms) / 60_000);
  if (minutes < 2) return 'just now';
  if (minutes < 60) return `${minutes} minutes ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours === 1 ? 'an hour ago' : `${hours} hours ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
};

/** Saving a plan, using it on other devices, and undoing all of that. */
export function SavedPlan({ onClose }: { onClose: () => void }) {
  const { account } = useApp();
  const [me, setMe] = useState<Me | null>(null);
  const [view, setView] = useState<'main' | 'add' | 'sign-in'>('main');
  const { busy, run, Problem } = useTask();
  useEffect(() => {
    if (account && !me)
      api<Me>('me')
        .then(setMe)
        .catch(() => {});
  }, [account]);
  const canSignIn = browserSupportsWebAuthn();
  const close = (title: string, text?: string) => {
    onClose();
    showToast(title, text);
  };

  if (view === 'add') return <AddDevice onClose={onClose} />;
  if (view === 'sign-in') return <SignIn onClose={onClose} />;
  if (!account?.kept)
    return (
      <Sheet title="Save your plan" onClose={onClose}>
        <p>
          Keep your plan and every workout safe, and use them on any of your devices. If you get a new phone,
          it's all still there.
        </p>
        <ul class="points">
          <li>Sign in with your fingerprint, face or screen lock</li>
          <li>No password to make up, and no email needed</li>
          <li>Delete it any time</li>
        </ul>
        <Problem />
        <div class="actions stack">
          {canSignIn ? (
            <button
              class="button"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await savePlan();
                  close('Your plan is saved', 'It updates by itself from now on.');
                })
              }
            >
              {busy ? 'One moment' : 'Save my plan'}
            </button>
          ) : (
            <button
              class="button"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  if (!latest().account) await createAccount();
                  setView('add');
                })
              }
            >
              Add another device
            </button>
          )}
          <button class="button quiet" onClick={() => setView('sign-in')}>
            I already saved one
          </button>
        </div>
      </Sheet>
    );

  return (
    <Sheet title="Your plan is saved" onClose={onClose}>
      <p>
        {account.pending.length
          ? "A few things haven't been saved yet. They will be as soon as you have a signal."
          : `Last saved ${ago(account.savedAt)}. It happens by itself.`}
      </p>
      <Problem />
      <div class="actions stack">
        <button class="button" onClick={() => setView('add')}>
          Add another device
        </button>
        {canSignIn && me && !me.passkeys && (
          <button
            class="button quiet"
            disabled={busy}
            onClick={() =>
              run(async () => {
                setMe(await addPasskey());
              })
            }
          >
            Add fingerprint or face sign-in
          </button>
        )}
      </div>
      {me && (
        <>
          <h3>Devices</h3>
          <ul class="results">
            {me.devices.map((d, i) => (
              <li key={i}>
                <span>{d.name}</span>
                <span class="muted">{d.here ? 'This one' : ago(d.seen)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <div class="row">
        <button
          class="text"
          disabled={busy}
          onClick={() => {
            const last = me && !me.passkeys && me.devices.length < 2;
            if (
              !confirm(
                last
                  ? "Stop saving? The saved copy is deleted, because there's no other way back to it. Your plan stays on this device."
                  : 'Sign out here? Your plan stays on this device, but it stops updating with your others.',
              )
            )
              return;
            run(async () => {
              await sync().catch(() => {});
              await api('leave');
              setAccount(null);
              close('Signed out', 'Your plan is still on this device.');
            });
          }}
        >
          Sign out here
        </button>
        <button
          class="text danger"
          disabled={busy}
          onClick={() => {
            if (!confirm('Delete the saved copy and sign out every device? Each one keeps what it has now.'))
              return;
            run(async () => {
              await api('delete');
              setAccount(null);
              close('Saved copy deleted', 'Your plan is still on this device.');
            });
          }}
        >
          Delete saved copy
        </button>
      </div>
    </Sheet>
  );
}

/** A one-time code for the other device's camera. */
function AddDevice({ onClose }: { onClose: () => void }) {
  const [link, setLink] = useState('');
  const { run, Problem } = useTask();
  useEffect(() => {
    run(async () => {
      await sync();
      setLink((await api<{ link: string }>('link')).link);
      keep();
    });
  }, []);
  return (
    <Sheet title="Add another device" onClose={onClose}>
      <p>Open the camera on your other device and point it at this. Then tap the link that shows up.</p>
      <Problem />
      <div
        class="qr"
        role="img"
        aria-label="Code to scan with your other device"
        // Made here from our own link, with nothing typed by anyone.
        dangerouslySetInnerHTML={{ __html: link && renderSVG(link, { border: 2 }) }}
      />
      <p class="muted">
        It works once, for 10 minutes. Only share it with yourself, because it opens your whole plan.
      </p>
      {link && (
        <button
          class="button quiet"
          onClick={async () => {
            try {
              if (navigator.share) await navigator.share({ url: link });
              else {
                await navigator.clipboard.writeText(link);
                showToast('Link copied');
              }
            } catch {
              // They closed the share menu.
            }
          }}
        >
          Send myself a link instead
        </button>
      )}
    </Sheet>
  );
}

/** Whether to bring along what's already on this device. Only asked when there is something. */
function Combine({ value, onChange }: { value: boolean; onChange: (value: boolean) => void }) {
  const { state } = useApp();
  const count = state.done.length + state.active.length;
  if (!count) return null;
  return (
    <label class="check">
      <input type="checkbox" checked={value} onChange={() => onChange(!value)} />
      <span>
        Bring along the {count === 1 ? 'workout' : `${count} workouts and activities`} on this device
        <small>Your saved plan replaces the one here either way.</small>
      </span>
    </label>
  );
}

export function SignIn({ onClose }: { onClose: () => void }) {
  const [combine, setCombine] = useState(true);
  const { busy, run, Problem } = useTask();
  return (
    <Sheet title="Get your saved plan" onClose={onClose}>
      {browserSupportsWebAuthn() && (
        <>
          <p>Use the same fingerprint, face or screen lock you saved it with.</p>
          <Combine value={combine} onChange={setCombine} />
          <Problem />
          <div class="actions">
            <button
              class="button"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await signIn(combine);
                  onClose();
                  location.hash = '#/';
                  showToast('Welcome back', 'Your plan is ready.', true);
                })
              }
            >
              {busy ? 'One moment' : 'Sign in'}
            </button>
          </div>
        </>
      )}
      <h3>Switching between Android and iPhone?</h3>
      <p>
        On the device that has your plan, open Settings, then Save across devices, then Add another device.
        Scan the code with this one.
      </p>
    </Sheet>
  );
}

/** Where a scanned code lands. */
export function JoinScreen({ link }: { link: string }) {
  const { state } = useApp();
  const [combine, setCombine] = useState(true);
  const { busy, run, Problem } = useTask();
  return (
    <main class="join">
      <Mark class="rising" />
      <h1>Add your plan to this device?</h1>
      <p>Your plan and workouts will be here too, and stay up to date on both.</p>
      <Combine value={combine} onChange={setCombine} />
      <Problem />
      <div class="actions stack">
        <button
          class="button"
          disabled={busy}
          onClick={() =>
            run(async () => {
              if (latest().account) await api('leave').catch(() => {});
              await api('join', { link, device: deviceName() });
              await adopt(combine);
              location.replace('#/');
              showToast('This device is ready', 'Your plan updates by itself from now on.', true);
            })
          }
        >
          {busy ? 'One moment' : 'Add it here'}
        </button>
        <a class="button quiet" href="#/">
          {state.profile ? 'Keep what I have' : 'Not now'}
        </a>
      </div>
    </main>
  );
}

export async function eraseAll(): Promise<void> {
  if (latest().account) await api('delete').catch(() => {});
  eraseEverything();
}
