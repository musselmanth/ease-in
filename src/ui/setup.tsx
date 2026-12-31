import { useState } from 'preact/hooks';
import { localDay } from '../plan/dates';
import { latest, record, setSettings, setTour, showToast } from '../store';
import {
  AboutFields,
  aboutProblem,
  emptyDraft,
  FocusFields,
  MinutesFields,
  PlaceFields,
  StyleFields,
  toProfile,
  WeekFields,
  weekProblem,
} from './profile-form';

const HEALTH = [
  'A doctor has told me I have a heart condition or high blood pressure',
  "I get chest pain, or feel faint or dizzy when I'm active",
  'I have an injury or joint problem that exercise could make worse',
  'I am pregnant, recently had surgery, or was told to limit exercise',
];
const LAST = 3;

export function SetupScreen() {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState(emptyDraft);
  const [problem, setProblem] = useState<string | null>(null);
  const [flags, setFlags] = useState<number[]>([]);
  const [cleared, setCleared] = useState(false);
  const fields = { draft, onChange: setDraft };

  const go = (to: number, issue: string | null = null) => {
    setProblem(issue);
    if (issue) return;
    setStep(to);
    scrollTo(0, 0);
  };
  const submit = (event: Event) => {
    event.preventDefault();
    if (step === 0) go(1, aboutProblem(draft));
    else if (step === 1) go(2);
    else if (step === 2) go(3, weekProblem(draft));
    else if (flags.length && !cleared) setProblem('Check the box above once a doctor has said it is OK.');
    else {
      record({ type: 'profile', day: localDay(), profile: toProfile(draft) });
      setSettings({ ...latest().settings, askedName: true });
      location.hash = '#/';
      scrollTo(0, 0);
      showToast('Your plan is ready', 'Here is a quick look around.', true);
      setTour(0);
    }
  };

  return (
    <main class="setup">
      <progress value={step + 1} max={LAST + 1} aria-label={`Step ${step + 1} of ${LAST + 1}`} />
      <form onSubmit={submit} noValidate>
        {step === 0 && (
          <>
            <h1>First, a little about you</h1>
            <p>This sets your starting weights. You can change anything later.</p>
            <AboutFields {...fields} />
          </>
        )}
        {step === 1 && (
          <>
            <h1>Your workouts</h1>
            <PlaceFields {...fields} />
            <MinutesFields {...fields} />
            <FocusFields {...fields} />
          </>
        )}
        {step === 2 && (
          <>
            <h1>Your week</h1>
            {draft.experience !== 'new' && <StyleFields {...fields} />}
            <WeekFields {...fields} />
            {draft.experience === 'new' && (
              <p class="muted">
                You'll lift twice a week for the first four workouts, so your body can get used to it.
              </p>
            )}
          </>
        )}
        {step === LAST && (
          <>
            <h1>A quick health check</h1>
            <p>Check anything that applies. Your answers aren't saved.</p>
            <div class="checks">
              {HEALTH.map((text, i) => (
                <label key={text}>
                  <input
                    type="checkbox"
                    checked={flags.includes(i)}
                    onChange={() =>
                      setFlags(flags.includes(i) ? flags.filter((f) => f !== i) : [...flags, i])
                    }
                  />
                  <span>{text}</span>
                </label>
              ))}
            </div>
            {flags.length > 0 && (
              <div class="notice">
                <p>Talk to a doctor before you start. Show them the exercises if it helps.</p>
                <label class="check">
                  <input type="checkbox" checked={cleared} onChange={() => setCleared(!cleared)} />
                  <span>A doctor has said this kind of exercise is OK for me</span>
                </label>
              </div>
            )}
            <p class="muted">
              This is general fitness guidance, not medical advice. Stop and get help if you have chest pain,
              faintness or trouble breathing.
            </p>
          </>
        )}
        {problem && (
          <p class="problem" role="alert">
            {problem}
          </p>
        )}
        {/* New buttons for each step, so focus moves up to the new heading (see focus.ts). */}
        <div class="actions dock" key={step}>
          <button class="button">{step === LAST ? 'Make my plan' : 'Continue'}</button>
          <button
            type="button"
            class="button quiet"
            onClick={() => (step > 0 ? go(step - 1) : (location.hash = '#/'))}
          >
            Back
          </button>
        </div>
      </form>
    </main>
  );
}
