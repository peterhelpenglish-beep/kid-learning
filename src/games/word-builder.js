import { createTracker } from '../difficulty.js';
import { say, cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import { ROUNDS,randInt,createTapLock,el,createStarBar,chime,showStarBurst,createLifecycle,closingDelay } from './common.js';

export const HINT_AFTER=2;
// Three-letter CVC words, each shown with a picture and spoken aloud.
const OBJECTS=[
 {word:'CAT',icon:'🐱'},{word:'DOG',icon:'🐶'},{word:'SUN',icon:'☀️'},{word:'HAT',icon:'🎩'},
 {word:'BUS',icon:'🚌'},{word:'PEN',icon:'🖊️'},{word:'CUP',icon:'☕'},{word:'PIG',icon:'🐷'},
 {word:'BED',icon:'🛏️'},{word:'MAP',icon:'🗺️'},{word:'FOX',icon:'🦊'},{word:'BAT',icon:'🦇'}
].map(o=>({...o,tiles:[...o.word]}));
export function makeRound(level,rng){
 const cap=Math.min(OBJECTS.length,6+Math.floor(level/2));
 const item=OBJECTS[randInt(rng,0,cap-1)];
 const shuffled=item.tiles.map((letter,i)=>({letter,id:i})).sort(()=>rng()-.5);
 return{item,shuffled};
}
export function play(container,level,onDone,armor='training'){
 const tracker=createTracker(level,1,10),life=createLifecycle(),lock=createTapLock();
 let round=0,stars=0,correct=0,busy=false,filled=0,misses=0,slipped=false;
 container.innerHTML='';
 const root=el('div','game word-game'),bar=createStarBar(ROUNDS),stage=el('div','game-stage word-stage');
 const prompt=el('div','cp-prompt','Build the little word!'),picture=el('div','word-picture'),slots=el('div','word-slots'),tiles=el('div','word-tiles'),dino=el('div','word-dino');
 stage.append(prompt,picture,slots,tiles,dino);root.append(bar.bar,stage);container.append(root);
 let current=null,buttons=[];
 function startRound(){
  current=makeRound(tracker.level(),Math.random);busy=false;filled=0;misses=0;slipped=false;dino.innerHTML=renderRobot(armor,'puzzle');
  slots.innerHTML='';tiles.innerHTML='';buttons=[];picture.textContent=current.item.icon;
  prompt.textContent='Put the letters in order.';
  for(let i=0;i<current.item.word.length;i++){const s=el('div','word-slot','_');s.dataset.index=String(i);slots.append(s)}
  current.shuffled.forEach((t)=>{
   const b=el('button','word-tile',t.letter);b.type='button';b.dataset.tile=String(t.id);
   b.addEventListener('click',()=>{
    if(busy||b.disabled||!lock())return;
    const expected=current.item.word[filled];
    if(t.letter!==expected){
     slipped=true;misses++;tracker.record(false);say('Try another letter.');
     if(misses>=HINT_AFTER)hint();
     return;
    }
    const slot=slots.children[filled];slot.textContent=t.letter;slot.classList.add('filled');b.disabled=true;b.classList.remove('hint');
    filled++;misses=0;say(t.letter);
    if(filled===current.item.word.length)solved();
   });tiles.append(b);buttons.push({button:b,letter:t.letter});
  });
  life.say('Build the word '+current.item.word+'.');
 }
 function hint(){
  const expected=current.item.word[filled];
  const next=buttons.find(x=>!x.button.disabled&&x.letter===expected);
  if(next)next.button.classList.add('hint');
 }
 function solved(){
  busy=true;stars++;if(!slipped)correct++;tracker.record(true);
  [...slots.children].forEach(s=>s.classList.add('correct'));bar.fill(stars);chime();dino.innerHTML=renderRobot(armor,'correct');showStarBurst(stage);
  const spoken='You spelled '+current.item.word+'. Great job!';say(spoken);
  round++;life.later(()=>round>=ROUNDS?finish():startRound(),closingDelay(spoken));
 }
 function finish(){life.stop();say('You built so many words!');onDone({correct,total:ROUNDS,stars})}
 startRound();
 return{stop(){life.stop();cancelSpeech();return{correct,total:round,stars}}}
}
