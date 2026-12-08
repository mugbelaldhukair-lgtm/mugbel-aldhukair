let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

/**
 * Unlocks browser AudioContext on the first user gesture so real-time
 * Firestore snapshot listeners can trigger chime sounds reliably.
 */
export async function unlockNotificationAudio(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }
  return ctx.state === 'running';
}

function playToneSequence(
  notes: { freq: number; delaySec: number; durationSec: number; gain: number }[]
): boolean {
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime + 0.02;
    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.freq, now + note.delaySec);

      gainNode.gain.setValueAtTime(0.0001, now + note.delaySec);
      gainNode.gain.exponentialRampToValueAtTime(note.gain, now + note.delaySec + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(
        0.0001,
        now + note.delaySec + note.durationSec
      );

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start(now + note.delaySec);
      osc.stop(now + note.delaySec + note.durationSec + 0.02);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Crisp 3-note ascending chime played for Admin when a new customer Order arrives.
 */
export function playNewOrderSound(): boolean {
  return playToneSequence([
    { freq: 523.25, delaySec: 0, durationSec: 0.18, gain: 0.2 }, // C5
    { freq: 659.25, delaySec: 0.12, durationSec: 0.18, gain: 0.22 }, // E5
    { freq: 783.99, delaySec: 0.24, durationSec: 0.22, gain: 0.24 }, // G5
    { freq: 1046.5, delaySec: 0.36, durationSec: 0.36, gain: 0.22 }, // C6
  ]);
}

/**
 * Distinct 2-note commercial desk chime played for Admin when a new BOQ Quote arrives.
 */
export function playNewQuoteSound(): boolean {
  return playToneSequence([
    { freq: 587.33, delaySec: 0, durationSec: 0.2, gain: 0.2 }, // D5
    { freq: 880.0, delaySec: 0.15, durationSec: 0.34, gain: 0.22 }, // A5
  ]);
}
