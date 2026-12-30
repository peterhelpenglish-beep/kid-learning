import { createTracker } from '../difficulty.js';
import { say,cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import { ROUNDS,randInt,createTapLock,el,createStarBar,chime,showStarBurst,createLifecycle,closingDelay } from './common.js';

const PATTERNS=[
 ['🍃','🌼','🍃','🌼','🍃','🌼'],
 ['🔴','🔵','🔵','🔴','🔵','🔵'],
 ['⭐','⭐','🌙','⭐','⭐','🌙'],
 ['🍎','🍌','🍇','🍎','🍌','🍇'],
 ['🦕','🦖','🦕','🦖','🦕','🦖'],
 ['🐚','🪨','🌊','🐚','🪨','🌊'],
];
const SYMBOLS=[...new Set(PATTERNS.flat())];

export function makeRound(level,rng) {
 const p=PATTERNS[randInt(rng,0,Math.min(PATTERNS.length-1,2+Math.floor(level/3)))];
 const sequence=p.slice(0,4+Math.min(1,Math.floor(level/4))),next=p[sequence.length];
 const distractors=SYMBOLS.filter(symbol=>symbol!==next);
 const options=[next];
 while(options.length<3) {
  const choice=distractors[randInt(rng,0,distractors.length-1)];
  if(!options.includes(choice))options.push(choice);
 }
 for(let i=options.length-1;i>0;i--){const j=randInt(rng,0,i);[options[i],options[j]]=[options[j],options[i]];}
 return{sequence,next,options};
}

export function play(container,level,onDone,armor='training') {
 const tracker=createTracker(level,1,10),life=createLifecycle(),lock=createTapLock();
 let round=0,stars=0,correct=0,busy=false,slipped=false,dino=null;
 container.innerHTML='';
 const root=el('div','game pattern-game'),bar=createStarBar(ROUNDS),stage=el('div','game-stage pattern-stage');
 const prompt=el('div','cp-prompt','What comes next?'),sequence=el('div','pattern-sequence'),choices=el('div','pattern-choices');
 dino=el('div','pattern-dino');
 stage.append(prompt,sequence,choices,dino);root.append(bar.bar,stage);container.append(root);
 function startRound() {
  const r=makeRound(tracker.level(),Math.random);busy=false;slipped=false;dino.innerHTML=renderRobot(armor,'puzzle');sequence.innerHTML='';choices.innerHTML='';
  r.sequence.forEach(symbol=>sequence.append(el('span','pattern-token',symbol)));
  sequence.append(el('span','pattern-token pattern-missing','?'));
  say('Look at the pattern. What comes next?');
  r.options.forEach(symbol=>{
   const b=el('button','pattern-choice',symbol);b.type='button';
   b.addEventListener('click',()=>{
    if(busy||!lock())return;
    if(symbol===r.next) {
     busy=true;tracker.record(true);stars++;if(!slipped)correct++;round++;
     b.classList.add('correct');sequence.querySelector('.pattern-missing').textContent=symbol;
     bar.fill(stars);chime();showStarBurst(stage);say('Yes! You found the pattern!');
     dino.innerHTML=renderRobot(armor,'correct');
     life.later(()=>round>=ROUNDS?finish():startRound(),closingDelay('Yes! You found the pattern!'));
    } else {
     slipped=true;tracker.record(false);b.classList.add('wrong');say('Watch the pattern again.');
     life.later(()=>b.classList.remove('wrong'),550);
    }
   });
   choices.append(b);
  });
 }
 function finish(){life.stop();say('You are a pattern explorer!');onDone({correct,total:ROUNDS,stars});}
 startRound();
 return{stop(){life.stop();cancelSpeech();return{correct,total:round,stars};}};
}
