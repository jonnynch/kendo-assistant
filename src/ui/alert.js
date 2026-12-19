// Target-reached cues that need no permission: vibration and a short beep where the browser allows
// them. Both are best effort; the visual state change is the guaranteed notification.

let audio = null;

/** Call from a click handler (a user gesture) so the beep is allowed later. */
export function primeAudio() {
  try {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    audio = audio || new AC();
    if (audio.state === 'suspended') audio.resume();
  } catch { /* audio is optional */ }
}

export function notifyTargetReached() {
  try { if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate([250, 120, 250, 120, 500]); } catch { /* optional */ }
  try {
    if (!audio || audio.state !== 'running') return;
    for (let i = 0; i < 3; i++) {
      const osc = audio.createOscillator(), gain = audio.createGain();
      const t = audio.currentTime + i * 0.35;
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    }
  } catch { /* optional */ }
}
