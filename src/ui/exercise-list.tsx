import { useState } from 'preact/hooks';
import { EXERCISES } from '../plan/exercises';
import { FACTS, fits, MUSCLES, type MuscleGroup } from '../plan/program';
import { placeOn } from '../plan/progress';
import { useApp } from '../store';
import { GearIcon, Segments } from './parts';

type Filter = MuscleGroup | 'all';

/** Search and filter every exercise. Used for browsing, building and adding one mid-workout. */
export function ExerciseList(props: { onPick: (id: string) => void; picked?: string[]; here?: boolean }) {
  const { state, today } = useApp();
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const { place } = placeOn(state, today);
  const words = search.toLowerCase().trim();
  const list = Object.values(EXERCISES)
    .filter((e) => !props.here || (fits(e.id, place) && !state.missing.has(e.id)))
    .filter(
      (e) => filter === 'all' || FACTS[e.id]!.main.includes(filter) || !!FACTS[e.id]!.helps?.includes(filter),
    )
    .filter((e) => `${e.name} ${e.muscles}`.toLowerCase().includes(words))
    // What trains the muscle directly comes first.
    .sort(
      (a, b) =>
        (filter === 'all' ? 0 : +FACTS[b.id]!.main.includes(filter) - +FACTS[a.id]!.main.includes(filter)) ||
        a.name.localeCompare(b.name),
    );
  return (
    <>
      <label class="field">
        <span class="hidden">Search exercises</span>
        <input
          type="search"
          placeholder="Search by name or muscle"
          value={search}
          onInput={(e) => setSearch(e.currentTarget.value)}
        />
      </label>
      <div class="chips">
        <Segments
          legend="Muscle"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all' as Filter, label: 'All' },
            ...Object.entries(MUSCLES).map(([value, label]) => ({ value: value as Filter, label })),
          ]}
        />
      </div>
      {!list.length && <p class="muted">Nothing matches. Try a shorter word, or a different muscle.</p>}
      <ul class="targets">
        {list.map((e) => (
          <li key={e.id}>
            <button onClick={() => props.onPick(e.id)}>
              <GearIcon gear={e.gear} />
              <span>
                {e.name}
                <small>{e.muscles}</small>
              </span>
              {props.picked?.includes(e.id) && <strong class="picked">Added</strong>}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
