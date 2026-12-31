// Shares the one 3D stage between every figure in the app. The newest figure gets it, and the rest show the
// flat drawing until it's their turn again.
import { latest } from '../../store';
import type { Scene } from '../scene';
import { Stage, type Sex } from './stage';

interface Guest {
  host: HTMLElement;
  onTurn: (showing: boolean) => void;
}
const guests: Guest[] = [];
let stage: Stage | null = null;

/** Someone who looks a bit like the person using the app, or a mix of both if they didn't say. */
const sexFor = (id: string): Sex => {
  const sex = latest().state.profile?.sex;
  return sex === 'male' || sex === 'female' ? sex : id.length % 2 ? 'female' : 'male';
};

function pass() {
  const top = guests.at(-1);
  if (top && stage) top.host.appendChild(stage.canvas);
  for (const guest of guests) guest.onTurn(guest === top);
}

/* Phones that can't keep up get a less sharp picture first, and then the flat drawings. */
const SLOW = 60;
let frames = 0;
let slow = 0;
let last = 0;
function watch(now: number) {
  const gap = now - last;
  last = now;
  // Long gaps are pauses, not slow drawing.
  if (gap > 400 || gap <= 0) return;
  frames++;
  if (gap > SLOW) slow++;
  if (frames < 45) return;
  if (slow > 30 && stage) {
    if (stage.sharpness > 1) stage.sharpness = 1;
    else gaveUp = true;
  }
  frames = slow = 0;
}
let gaveUp = false;

export interface Showing {
  draw: (p: number, effort: number, turn: number) => void;
  close: () => void;
}

/** Fails when the phone has no 3D, or when the body can't be loaded. */
export async function show(
  id: string,
  scene: Scene,
  host: HTMLElement,
  onTurn: Guest['onTurn'],
): Promise<Showing> {
  if (gaveUp) throw new Error('Too slow for 3D');
  try {
    stage ??= new Stage();
  } catch (error) {
    // No 3D on this phone, so don't keep asking.
    gaveUp = true;
    throw error;
  }
  const sex = sexFor(id);
  await stage.load(sex);
  const guest: Guest = { host, onTurn };
  return {
    draw(p, effort, turn) {
      if (!guests.includes(guest)) {
        guests.push(guest);
        pass();
      }
      if (guests.at(-1) !== guest) return;
      watch(performance.now());
      if (gaveUp) return onTurn(false);
      stage!.draw(id, scene, sex, p, effort, turn);
    },
    close() {
      const at = guests.indexOf(guest);
      if (at < 0) return;
      guests.splice(at, 1);
      if (guests.length) pass();
      else stage?.canvas.remove();
    },
  };
}
