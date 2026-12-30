let muted = false;
const PREF_KEY = 'dino.audio.v1';
let audioSettings = { music: true, sfx: true, voice: true };

function loadAudioSettings() {
  try {
    const saved = globalThis.localStorage && JSON.parse(globalThis.localStorage.getItem(PREF_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      audioSettings = { music:saved.music!==false, sfx:saved.sfx!==false, voice:saved.voice!==false };
    }
  } catch { /* device storage is optional */ }
}
loadAudioSettings();

export function getAudioSettings() { return { ...audioSettings }; }
export function setAudioSettings(patch = {}) {
  audioSettings = {
    music: patch.music === undefined ? audioSettings.music : Boolean(patch.music),
    sfx: patch.sfx === undefined ? audioSettings.sfx : Boolean(patch.sfx),
    voice: patch.voice === undefined ? audioSettings.voice : Boolean(patch.voice),
  };
  try { globalThis.localStorage && globalThis.localStorage.setItem(PREF_KEY, JSON.stringify(audioSettings)); } catch { /* no-op */ }
  if (!audioSettings.music) stopMusic();
  if (!audioSettings.voice) stopGreeting();
  return getAudioSettings();
}
export function setMuted(value) { muted = Boolean(value); if (muted) stopGreeting(); }
export function isMuted() { return muted || !audioSettings.sfx; }

const SFX = {
  tap: { src:'assets/audio/kenney-click2.wav', volume:.16 },
  hover: { src:'assets/audio/kenney-rollover1.wav', volume:.1 },
  wrong: { src:'assets/audio/kenney-rollover1.wav', volume:.14 },
  success: { src:'assets/audio/kenney-pizzicato-jingle.ogg', volume:.24 },
  levelup: { src:'assets/audio/kenney-hit-jingle.ogg', volume:.24 },
};
const audioPlayers = new Map();

// Returns false when the sound cannot play; onFail runs if a started playback is rejected or errors.
export function playSfx(name, onFail) {
  if (!audioSettings.sfx || muted) return false;
  const descriptor = SFX[name];
  const AudioCtor = globalThis.Audio;
  if (!descriptor || typeof AudioCtor !== 'function') return false;
  try {
    let template = audioPlayers.get(name);
    if (!template) {
      template = new AudioCtor(descriptor.src);
      template.preload = 'auto';
      audioPlayers.set(name, template);
    }
    if (descriptor.src.endsWith('.ogg') && typeof template.canPlayType === 'function'
      && !template.canPlayType('audio/ogg; codecs=vorbis')) return false;
    const player = typeof template.cloneNode === 'function' ? template.cloneNode(true) : new AudioCtor(descriptor.src);
    let failed = false;
    const fail = () => { if (!failed) { failed = true; if (onFail) onFail(); } };
    player.volume = descriptor.volume;
    if (typeof player.addEventListener === 'function') player.addEventListener('error', fail);
    const result = player.play();
    if (result && typeof result.catch === 'function') result.catch(fail);
    return true;
  } catch {
    return false;
  }
}

let audioCtx = null;
let musicTimer = null;
let musicActive = false;
let musicBar = 0;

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
  } catch { return null; }
}

function unlockSpeech() {
  const synth = globalThis.speechSynthesis, Utter = globalThis.SpeechSynthesisUtterance;
  if (!synth || !Utter) return;
  try { const u = new Utter(''); u.volume = 0; synth.speak(u); } catch { /* optional */ }
}

export function unlockAudio() {
  unlockSpeech();
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(1, 1, 22050);
    src.connect(ctx.destination);
    src.start(0);
  } catch { /* resume above is sufficient */ }
}

function playTone(ctx, frequency, start, duration, volume, type = 'sine', detune = 0) {
  try {
    const oscillator = ctx.createOscillator(), envelope = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.detune.setValueAtTime(detune, start);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(Math.max(.0002, volume), start + Math.min(.18, duration * .22));
    envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
    oscillator.connect(envelope); envelope.connect(ctx.destination);
    oscillator.start(start); oscillator.stop(start + duration + .04);
  } catch { /* unsupported audio node */ }
}

const CHORDS = [
  [261.63,329.63,392.00], [196.00,246.94,293.66],
  [220.00,261.63,329.63], [174.61,220.00,261.63],
];
const MELODY = [
  [523.25,659.25,783.99,659.25,587.33,659.25,523.25,392.00],
  [392.00,493.88,587.33,659.25,587.33,493.88,392.00,329.63],
  [440.00,523.25,659.25,783.99,659.25,587.33,523.25,440.00],
  [349.23,440.00,523.25,587.33,523.25,440.00,392.00,349.23],
];

function scheduleMusicBar() {
  if (!musicActive || !audioSettings.music) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const beat = 60 / 92, barDuration = beat * 4, start = ctx.currentTime + .08;
  const chord = CHORDS[musicBar % CHORDS.length], melody = MELODY[musicBar % MELODY.length];
  chord.forEach((frequency,index) => {
    playTone(ctx,frequency,start,barDuration*.94,index===0?.009:.0065,'sine');
    if(index===0)playTone(ctx,frequency/2,start,barDuration*.82,.006,'triangle');
  });
  melody.forEach((frequency,index) => {
    const at=start+index*(beat/2),duration=beat*.42;
    playTone(ctx,frequency,at,duration,index%2===0?.014:.010,'sine');
    if(index===0||index===4)playTone(ctx,frequency*2,at,duration*.62,.0028,'sine');
  });
  musicBar=(musicBar+1)%CHORDS.length;
  musicTimer=globalThis.setTimeout(scheduleMusicBar,Math.max(100,barDuration*1000-90));
}
export function startMusic() {
  if(!audioSettings.music||musicActive)return;
  if(!getAudioContext())return;
  musicActive=true;scheduleMusicBar();
}
export function stopMusic() {
  musicActive=false;
  if(musicTimer!==null)globalThis.clearTimeout(musicTimer);
  musicTimer=null;
}

const GREETING_SRC = 'assets/voice/dino-greeting-cassidy.mp3';
let greetingAudio = null;
let greeted = false;
let greetingActive = false;
let lineAfterGreeting = null;

function stopGreeting() {
  if (!greetingActive) return;
  greetingActive = false;
  lineAfterGreeting = null;
  try { greetingAudio.pause(); } catch { /* no-op */ }
}

function endGreeting() {
  if (!greetingActive) return;
  greetingActive = false;
  const line = lineAfterGreeting;
  lineAfterGreeting = null;
  if (line !== null) say(line);
}

// Recorded greeting, once per app launch; call it only from a user gesture.
export function playGreeting() {
  if (greeted || muted || !audioSettings.voice || typeof globalThis.Audio !== 'function') return;
  greeted = true;
  greetingActive = true;
  try {
    greetingAudio = new globalThis.Audio(GREETING_SRC);
    greetingAudio.addEventListener('ended', endGreeting);
    greetingAudio.addEventListener('error', endGreeting);
    const result = greetingAudio.play();
    if (result && typeof result.catch === 'function') result.catch(endGreeting);
  } catch { endGreeting(); }
}
export function cancelSpeech() {
  stopGreeting();
  try { if(globalThis.speechSynthesis)globalThis.speechSynthesis.cancel(); } catch { /* no-op */ }
}

function chooseEnglishVoice(synth) {
  let voices=[];
  try { voices=synth.getVoices?synth.getVoices():[]; } catch { return null; }
  const english=voices.filter(voice=>/^en(-|$)/i.test(voice.lang||''));
  if(!english.length)return null;
  const preferred=['samantha','ava','aria','jenny','google us english','karen','serena','zira'];
  for(const name of preferred){const voice=english.find(candidate=>(candidate.name||'').toLowerCase().includes(name));if(voice)return voice;}
  return english.find(voice=>!voice.localService)||english.find(voice=>/^en-us$/i.test(voice.lang))||english[0];
}
export function say(text) {
  const synth=globalThis.speechSynthesis,Utter=globalThis.SpeechSynthesisUtterance;
  if(!audioSettings.voice||muted)return;
  if(greetingActive) {
    // The opening prompt waits for the greeting; anything later means the child is already playing.
    if(lineAfterGreeting===null){lineAfterGreeting=text;return;}
    stopGreeting();
  }
  if(!synth||!Utter)return;
  try {
    synth.cancel();
    const utterance=new Utter(String(text));
    utterance.lang='en-US';utterance.rate=.88;utterance.pitch=1.08;utterance.volume=.9;
    const voice=chooseEnglishVoice(synth);if(voice)utterance.voice=voice;
    synth.speak(utterance);
  } catch { /* optional speech */ }
}
