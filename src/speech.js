let muted = false;

export function setMuted(value) {
  muted = Boolean(value);
}

export function isMuted() {
  return muted;
}

export function unlockAudio() {
  const synth = globalThis.speechSynthesis;
  const Utter = globalThis.SpeechSynthesisUtterance;
  if (!synth || !Utter) return;
  try {
    const u = new Utter('');
    u.volume = 0;
    synth.speak(u);
  } catch {
    return;
  }
}

export function say(text) {
  const synth = globalThis.speechSynthesis;
  const Utter = globalThis.SpeechSynthesisUtterance;
  if (muted || !synth || !Utter) return;
  try {
    synth.cancel();
    const u = new Utter(String(text));
    u.lang = 'en-US';
    u.rate = 0.85;
    const voice = (synth.getVoices ? synth.getVoices() : []).find((v) => v.lang === 'en-US');
    if (voice) u.voice = voice;
    synth.speak(u);
  } catch {
    return;
  }
}
