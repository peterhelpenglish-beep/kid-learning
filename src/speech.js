let muted = false;

export function setMuted(value) {
  muted = Boolean(value);
}

export function isMuted() {
  return muted;
}

let audioCtx = null;

export function getAudioContext() {
  try {
    if (!audioCtx) {
      const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state !== 'running' && typeof audioCtx.resume === 'function') {
      const p = audioCtx.resume();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function unlockSpeech() {
  const synth = globalThis.speechSynthesis;
  const Utter = globalThis.SpeechSynthesisUtterance;
  if (!synth || !Utter) return;
  try {
    const u = new Utter('');
    u.volume = 0;
    synth.speak(u);
  } catch {
    // speech stays optional
  }
}

// Call from a user tap: iOS only allows audio to start inside a gesture.
export function unlockAudio() {
  unlockSpeech();
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(1, 1, 22050);
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    // the resume above is the part that matters
  }
}

export function cancelSpeech() {
  try {
    if (globalThis.speechSynthesis) globalThis.speechSynthesis.cancel();
  } catch {
    // ignore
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
