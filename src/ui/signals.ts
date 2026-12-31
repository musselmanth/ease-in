import { useEffect } from 'preact/hooks';
import { latest } from '../store';

let audio: AudioContext | undefined;

/** Browsers only allow sound after a tap, so call this from a button. */
export function unlockSound() {
  if (!latest().settings.sound) return;
  try {
    audio ??= new AudioContext();
    audio.resume();
  } catch {
    // No sound here. The vibration and the screen still show it.
  }
}

/** Long enough to feel through a mat or a pocket. */
const BUZZ = { soft: [450], strong: [350, 150, 350, 150, 350] };

/** Buzzes, and beeps if sound is on. */
export function signal(kind: 'soft' | 'strong' = 'soft') {
  navigator.vibrate?.(BUZZ[kind]);
  if (!latest().settings.sound || !audio) return;
  const beep = (at: number) => {
    const tone = audio!.createOscillator();
    const volume = audio!.createGain();
    tone.frequency.value = kind === 'strong' ? 880 : 660;
    volume.gain.setValueAtTime(0.2, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.3);
    tone.connect(volume).connect(audio!.destination);
    tone.start(at);
    tone.stop(at + 0.3);
  };
  beep(audio.currentTime);
  if (kind === 'strong') beep(audio.currentTime + 0.35);
}

/** Keeps the screen on, where the browser supports it. */
export function useWakeLock(on = true) {
  useEffect(() => {
    if (!on) return;
    let lock: WakeLockSentinel | undefined;
    let closed = false;
    const request = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        lock = await navigator.wakeLock?.request('screen');
        if (closed) lock?.release();
      } catch {
        // Low battery or unsupported. Everything still works.
      }
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      closed = true;
      document.removeEventListener('visibilitychange', request);
      lock?.release();
    };
  }, [on]);
}
