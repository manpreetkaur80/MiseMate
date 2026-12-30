let audio;
/** Call from a click: browsers only allow sound after the user interacts. */
export function unlockSound() {
  try { audio ??= new AudioContext(); audio.resume(); } catch { /* no sound on this device */ }
}

export function chime() {
  if (!audio) return;
  [660, 880, 1320].forEach((frequency, i) => {
    const start = audio.currentTime + i * 0.13;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.25, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.35);
  });
}
