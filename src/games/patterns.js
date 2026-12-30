import { createTracker } from '../difficulty.js';
import { say, cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import { ROUNDS,randInt,createTapLock,el,createStarBar,chime,showStarBurst,createLifecycle } from './common.js';

const PATTERNS=[
 ['🍃','🌼','🍃','🌼','🍃','🌼'],
 ['🔴','🔵','🔵','🔴','🔵','🔵'],
 ['⭐','⭐','🌙','⭐','⭐','🌙'],
 ['🍎','🍌','🍇','🍎','🍌','🍇'],
 ['🦕','🦖','🦕','🦖','🦕','🦖'],
 ['🐚','🪨','🌊','🐚','🪨','🌊'],
];
export function makeRound(level,rng){
 const p=PATTERNS[randInt(rng,0,Math.min(PATTERNS.length-1,2+Math.floor(level/3)))];
 const seq=p.slice(0,4+Math.min(1,Math.floor(level/4)));
 return{sequence:seq,next:p[seq.length],options:[p[seq.length],p[(seq.length+1)%p.length],p[(seq.length+2)%p.length]].sort(()=>rng()-.5)};
}
export function play(container,level,onDone,armor='training'){
 const tracker=createTracker(level,1,10),life=createLifecycle(),lock=createTapLock();
 let round=0,stars=0,correct=0,busy=false;
 container.innerHTML='';
 const root=el('div','game pattern-game'),bar=createStarBar(ROUNDS),stage=el('div','game-stage pattern-stage');
 const prompt=el('div','cp-prompt','What comes next?'),sequence=el('div','pattern-sequence'),choices=el('div','pattern-choices'),dino=el('div','pattern-dino');dino.innerHTML=renderRobot(armor);
 stage.append(prompt,sequence,choices,dino);root.append(bar.bar,stage);container.append(root);
 function startRound(){
  const r=makeRound(tracker.level(),Math.random);busy=false;sequence.innerHTML='';choices.innerHTML='';
  r.sequence.forEach(s=>sequence.append(el('span','pattern-token',s)));
  sequence.append(el('span','pattern-token pattern-missing','?'));
  say('Look at the pattern. What comes next?');
  r.options.forEach(s=>{
   const b=el('button','pattern-choice',s);b.type='button';b.addEventListener('click',()=>{
    if(busy||!lock())return;
    if(s===r.next){busy=true;stars++;correct++;tracker.record(true);b.classList.add('correct');sequence.querySelector('.pattern-missing').textContent=s;bar.fill(stars);chime();showStarBurst(stage);say('Yes! You found the pattern!');
     round++;life.later(()=>round>=ROUNDS?finish():startRound(),1050);
    }else{tracker.record(false);b.classList.add('wrong');say('Watch the pattern again.');life.later(()=>b.classList.remove('wrong'),550)}
   });choices.append(b);
  });
 }
 function finish(){life.stop();say('You are a pattern explorer!');onDone({correct,total:ROUNDS,stars})}
 startRound();
 return{stop(){life.stop();cancelSpeech();return{correct,total:round,stars}}}
}
