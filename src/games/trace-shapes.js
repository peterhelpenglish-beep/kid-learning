import { createTracker } from '../difficulty.js';
import { say, cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import { ROUNDS,randInt,createTapLock,el,createStarBar,chime,showStarBurst,createLifecycle } from './common.js';

const SHAPES=['circle','square','triangle','star'];
export function makeRound(level,rng){
 const shape=SHAPES[randInt(rng,0,Math.min(3,1+Math.floor(level/3)))];
 const needed=randInt(rng,2,4);
 return{shape,needed,total:needed+randInt(rng,1,3)};
}
export function play(container,level,onDone,armor='training'){
 const tracker=createTracker(level,1,10),life=createLifecycle(),lock=createTapLock();
 let round=0,stars=0,correct=0,busy=false;
 container.innerHTML='';
 const root=el('div','game trace-game'),bar=createStarBar(ROUNDS),stage=el('div','game-stage trace-stage');
 const prompt=el('div','cp-prompt'),instruction=el('p','trace-instruction'),canvas=el('div','trace-canvas'),dino=el('div','trace-dino');dino.innerHTML=renderRobot(armor);
 stage.append(prompt,instruction,canvas,dino);root.append(bar.bar,stage);container.append(root);
 function startRound(){
  const r=makeRound(tracker.level(),Math.random);busy=false;canvas.innerHTML='';
  prompt.textContent='Tap the '+r.shape+'s!';
  instruction.textContent='Tap '+r.needed+' times.';
  const target=el('div','trace-target '+r.shape);
  canvas.append(target);
  let count=0;
  target.addEventListener('click',()=>{
   if(busy||!lock())return;
   count++;instruction.textContent=`${count} of ${r.needed}`;
   target.classList.add('trace-pop');life.later(()=>target.classList.remove('trace-pop'),250);
   say(String(count));
   if(count>=r.needed){busy=true;stars++;correct++;tracker.record(true);bar.fill(stars);chime();showStarBurst(stage);say('You found them all!');
    round++;life.later(()=>round>=ROUNDS?finish():startRound(),900)}
  });
  for(let i=0;i<r.total-r.needed;i++){const dec=el('span','trace-decoration '+SHAPES[randInt(Math.random,0,3)]);canvas.append(dec)}
  life.say('Find '+r.needed+' '+r.shape+'s.');
 }
 function finish(){life.stop();say('Fantastic shape tracing!');onDone({correct,total:ROUNDS,stars})}
 startRound();
 return{stop(){life.stop();cancelSpeech();return{correct,total:round,stars}}}
}
