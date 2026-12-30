import { createTracker } from '../difficulty.js';
import { say, cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import {
 ROUNDS,randInt,createTapLock,el,createStarBar,chime,showStarBurst,createLifecycle,closingDelay,
} from './common.js';

const LETTERS=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const WORDS={A:'Apple',B:'Ball',C:'Cat',D:'Dog',E:'Egg',F:'Fish',G:'Goat',H:'Hat',I:'Ice',J:'Jam',K:'Kite',L:'Lion',M:'Moon',N:'Nest',O:'Orange',P:'Pig',Q:'Queen',R:'Rain',S:'Sun',T:'Tree',U:'Umbrella',V:'Van',W:'Water',X:'Xylophone',Y:'Yellow',Z:'Zebra'};
const POOL_SIZE=[4,6,8,10,13,16,19,22,24,26];
export const poolSize=level=>POOL_SIZE[Math.min(10,Math.max(1,level))-1];
const MIRRORS='BDPQ';
export function makeRound(level,rng){
 const count=Math.min(6,2+Math.floor(level/2)),pool=LETTERS.slice(0,poolSize(level));
 const target=pool[randInt(rng,0,pool.length-1)];
 const options=[target];
 // b/d/p/q look alike, so keep them apart until level 9
 const clash=x=>level<9&&MIRRORS.includes(x)&&options.some(o=>MIRRORS.includes(o));
 while(options.length<count){const x=pool[randInt(rng,0,pool.length-1)];if(!options.includes(x)&&!clash(x))options.push(x)}
 let answer=target,shown=target,list=options;
 if(level>=6&&rng()<.4){
  const toSmall=rng()<.5;
  answer=toSmall?target.toLowerCase():target;shown=toSmall?target:target.toLowerCase();
  list=options.map(x=>toSmall?x.toLowerCase():x);
 }
 return{target:answer,shown,word:WORDS[target],options:list.sort(()=>rng()-.5)};
}
export function play(container,level,onDone,armor='training'){
 const tracker=createTracker(level,1,10),life=createLifecycle(),lock=createTapLock();
 let round=0,stars=0,correct=0,busy=false,slipped=false,misses=0;
 container.innerHTML='';
 const root=el('div','game letter-game'),bar=createStarBar(ROUNDS),stage=el('div','game-stage letter-stage');
 const prompt=el('div','cp-prompt'),example=el('div','letter-example'),choices=el('div','letter-choices'),dino=el('div','letter-dino');
 stage.append(prompt,example,choices,dino);root.append(bar.bar,stage);container.append(root);
 function startRound(){
  const r=makeRound(tracker.level(),Math.random);let answerTile=null;busy=false;slipped=false;misses=0;choices.innerHTML='';dino.innerHTML=renderRobot(armor,'question');
  const ask=r.shown===r.target?'Find the letter '+r.target+'!':'Find the '+(r.target===r.target.toLowerCase()?'small':'capital')+' letter for '+r.shown+'!';
  prompt.textContent=ask;
  example.innerHTML='';example.append(el('div','letter-big',r.shown),el('div','letter-word',r.word));
  say(ask+' '+r.word+'.');
  r.options.forEach(letter=>{
   const b=el('button','letter-tile',letter);b.type='button';b.addEventListener('click',()=>{
    if(busy||!lock())return;
    if(letter===r.target){busy=true;stars++;if(!slipped)correct++;tracker.record(true);b.classList.add('correct');bar.fill(stars);chime();dino.innerHTML=renderRobot(armor,'correct');showStarBurst(stage);const spoken='That is '+r.target+'. '+r.word+'!';say(spoken);
     round++;life.later(()=>round>=ROUNDS?finish():startRound(),closingDelay(spoken));
    }else{slipped=true;misses++;tracker.record(false);b.classList.add('wrong');say('Try again. '+ask);if(misses>=2)answerTile.classList.add('hint');life.later(()=>b.classList.remove('wrong'),500)}
   });if(letter===r.target)answerTile=b;choices.append(b);
  });
 }
 function finish(){life.stop();say('Amazing letter explorer!');onDone({correct,total:ROUNDS,stars})}
 startRound();
 return{stop(){life.stop();cancelSpeech();return{correct,total:round,stars}}}
}
