import { useState } from 'preact/hooks';
import { addDays, formatDay } from '../plan/dates';
import { placeOf, placeOn } from '../plan/progress';
import type { Day, Place } from '../plan/types';
import { record, useApp } from '../store';
import { Choice, Segments, Sheet } from './parts';
import { PLACE_LABEL } from './profile-form';

/** Shows where today's workout is set up for, and switches it for a day or a whole trip. */
export function PlacePicker() {
  const { state, today } = useApp();
  const [open, setOpen] = useState(false);
  const usual = placeOf(state.profile!);
  const now = placeOn(state, today);
  const until = state.places.findLast((p) => p.from <= today && today <= p.until)?.until;
  return (
    <>
      <button class={`place ${now.place !== usual ? 'away' : ''}`} onClick={() => setOpen(true)}>
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" />
        </svg>
        <span>
          {PLACE_LABEL[now.place]}
          {now.place !== usual &&
            until &&
            (until === today ? ' today' : ` until ${formatDay(until, { month: 'short', day: 'numeric' })}`)}
        </span>
        <b>Change</b>
      </button>
      {open && <PlaceSheet usual={usual} now={now.place} today={today} onClose={() => setOpen(false)} />}
    </>
  );
}

function PlaceSheet(props: { usual: Place; now: Place; today: Day; onClose: () => void }) {
  const { usual, now, today } = props;
  const [place, setPlace] = useState<Place>(now);
  const [span, setSpan] = useState<'today' | 'trip'>('today');
  const [last, setLast] = useState(addDays(today, 6));
  const save = (to: Place, until: Day) => {
    record({ type: 'place', day: today, place: to, until });
    props.onClose();
  };
  return (
    <Sheet title="Where are you working out?" onClose={props.onClose}>
      <p>
        You'll get exercises for the same muscles that you can do there. Your usual workouts come back after,
        with your weights where you left them.
      </p>
      <Choice
        legend="What's there?"
        value={place}
        onChange={setPlace}
        options={[
          { value: 'gym', label: PLACE_LABEL.gym, hint: 'Machines, cables and dumbbells' },
          { value: 'dumbbells', label: PLACE_LABEL.dumbbells, hint: 'A hotel gym, a small gym or home' },
          { value: 'none', label: PLACE_LABEL.none, hint: 'A hotel room, a park or your living room' },
        ]}
      />
      {place !== usual && (
        <>
          <Segments
            legend="For how long?"
            value={span}
            onChange={setSpan}
            options={[
              { value: 'today', label: 'Just today' },
              { value: 'trip', label: 'A few days' },
            ]}
          />
          {span === 'trip' && (
            <label class="field">
              Last day there
              <input type="date" value={last} min={today} onInput={(e) => setLast(e.currentTarget.value)} />
            </label>
          )}
        </>
      )}
      <div class="actions">
        <button
          class="button"
          disabled={span === 'trip' && !(last >= today)}
          onClick={() =>
            // Going back to the usual place ends a trip, so it has to cover the rest of it.
            place === usual ? save(place, '9999-12-31') : save(place, span === 'today' ? today : last)
          }
        >
          {place === usual ? `Use ${PLACE_LABEL[usual].toLowerCase()}` : 'Change my workout'}
        </button>
      </div>
    </Sheet>
  );
}
