import { createTracker } from '../difficulty.js';
import { say, cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import {
 ROUNDS,randInt,createTapLock,el,createStarBar,chime,showStarBurst,createLifecycle,
} from './common.js';

const LETTERS=['A','B','C','D','E','F','G','H','I','J'];
const WORDS={A:'Apple',B:'Ball',C:'Cat',D:'Dog',E:'Egg',F:'Fish',G:'Goat',H:'Hat',I:'Ice',J:'Jam'};
export function makeRound(level,rng){
 const count=Math.min(6,2+Math.floor(level/2)),pool=LETTERS.slice(0,Math.max(3,count+1));
 const target=pool[randInt(rng,0,pool.length-1)];
 const options=[target];
 while(options.length<count){const x=pool[randInt(rng,0,pool.length-1)];if(!options.includes(x))options.push(x)}
 return{target,word:WORDS[target],options:options.sort(()=>rng()-.5)};
}
export function play(container,level,onDone,armor='training'){
 const tracker=createTracker(level,1,10),life=createLifecycle(),lock=createTapLock();
 let round=0,stars=0,correct=0,busy=false,slipped=false;
 container.innerHTML='';
 const root=el('div','game letter-game'),bar=createStarBar(ROUNDS),stage=el('div','game-stage letter-stage');
 const prompt=el('div','cp-prompt'),example=el('div','letter-example'),choices=el('div','letter-choices'),dino=el('div','letter-dino');
 stage.append(prompt,example,choices,dino);root.append(bar.bar,stage);container.append(root);
 function startRound(){
  const r=makeRound(tracker.level(),Math.random);busy=false;slipped=false;choices.innerHTML='';dino.innerHTML=renderRobot(armor,'question');
  prompt.textContent='Find the letter '+r.target+'!';
  example.innerHTML='';example.append(el('div','letter-big',r.target),el('div','letter-word',r.word));
  say('Find the letter '+r.target+'. '+r.word+'.');
  r.options.forEach(letter=>{
   const b=el('button','letter-tile',letter);b.type='button';b.addEventListener('click',()=>{
    if(busy||!lock())return;
    if(letter===r.target){busy=true;stars++;if(!slipped)correct++;tracker.record(true);b.classList.add('correct');bar.fill(stars);chime();dino.innerHTML=renderRobot(armor,'correct');showStarBurst(stage);say('That is '+r.target+'. '+r.word+'!');
     round++;life.later(()=>round>=ROUNDS?finish():startRound(),1000);
    }else{slipped=true;tracker.record(false);b.classList.add('wrong');say('Try again. Find '+r.target+'.');life.later(()=>b.classList.remove('wrong'),500)}
   });choices.append(b);
  });
 }
 function finish(){life.stop();say('Amazing letter explorer!');onDone({correct,total:ROUNDS,stars})}
 startRound();
 return{stop(){life.stop();cancelSpeech();return{correct,total:round,stars}}}
}
