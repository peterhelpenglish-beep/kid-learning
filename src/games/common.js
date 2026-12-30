import { isMuted, say, getAudioContext, playSfx } from '../speech.js';

export const ROUNDS = 6;
export const TAP_LOCK_MS = 300;

const WORDS = [
  'zero','one','two','three','four','five','six','seven','eight','nine','ten',
  'eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty',
];
export function numberWord(n) { return WORDS[n] || String(n); }
export function randInt(rng,min,max) { return min+Math.floor(rng()*(max-min+1)); }

export function createTapLock(ms=TAP_LOCK_MS) {
 let until=0;
 return ()=>{
  const now=Date.now();
  if(now<until)return false;
  until=now+ms;
  playSfx('tap');
  return true;
 };
}
export function el(tag,className,text) {
 const node=document.createElement(tag);
 if(className)node.className=className;
 if(text!==undefined)node.textContent=text;
 return node;
}
export function createStarBar(total) {
 const bar=el('div','star-bar');bar.setAttribute('aria-hidden','true');
 const pips=[];
 for(let i=0;i<total;i++){const pip=el('span','star-pip','★');pips.push(pip);bar.append(pip);}
 return {bar,fill(count){pips.forEach((pip,i)=>pip.classList.toggle('on',i<count));}};
}

// Kenney CC0 jingle first; the quiet synthesized two-note chime covers browsers that cannot play it.
function synthChime() {
 if(isMuted())return;
 try {
  const ctx=getAudioContext();if(!ctx)return;
  const t0=ctx.currentTime;
  [523.25,783.99].forEach((freq,i)=>{
   const osc=ctx.createOscillator(),gain=ctx.createGain(),start=t0+i*.16;
   osc.type='sine';osc.frequency.value=freq;
   gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(.035,start+.03);
   gain.gain.exponentialRampToValueAtTime(.0001,start+.4);
   osc.connect(gain).connect(ctx.destination);osc.start(start);osc.stop(start+.45);
  });
 }catch{return;}
}
export function chime() {
 if(isMuted())return;
 if(playSfx('success',synthChime))return;
 synthChime();
}

export function createLifecycle(speak=say) {
 let finished=false;const timers=new Set();
 return {
  get finished(){return finished;},
  later(fn,ms){const id=setTimeout(()=>{timers.delete(id);if(!finished)fn();},ms);timers.add(id);return id;},
  say(text){if(!finished)speak(text);},
  stop(){finished=true;timers.forEach(id=>clearTimeout(id));timers.clear();}
 };
}
export function showStarBurst(parent) {
 const star=el('div','star-burst','★');parent.append(star);setTimeout(()=>star.remove(),1100);
}
// Time to let a closing sentence finish before the next round starts.
export function closingDelay(text) {
 return Math.max(1200,60*String(text).length+400);
}
