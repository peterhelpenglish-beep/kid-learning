import { createTracker } from '../difficulty.js';
import { say, cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import { poolSize } from './letters.js';
import { ROUNDS,randInt,createTapLock,el,createStarBar,chime,showStarBurst,createLifecycle,closingDelay } from './common.js';

// X has no common first-sound picture, so Box asks for the final x sound
const ITEMS=[['🍎','Apple','A'],['⚽','Ball','B'],['🐱','Cat','C'],['🐶','Dog','D'],['🥚','Egg','E'],['🐟','Fish','F'],['🐐','Goat','G'],['🎩','Hat','H'],['🍦','Ice cream','I'],['🧃','Juice','J'],['🪁','Kite','K'],['🦁','Lion','L'],['🌙','Moon','M'],['👃','Nose','N'],['🐙','Octopus','O'],['🐷','Pig','P'],['👸','Queen','Q'],['🌈','Rainbow','R'],['☀️','Sun','S'],['🌳','Tree','T'],['☂️','Umbrella','U'],['🚐','Van','V'],['💧','Water','W'],['📦','Box','X','ends'],['🪀','Yo-yo','Y'],['🦓','Zebra','Z']];
// Letters that can make the same sound are never offered in one round (kite/cat/queen, goat/jam).
const SAME_SOUND=['CKQ','GJ'];
const promptFor=item=>item[3]==='ends'?`Which letter ends this word? ${item[1]}.`:'Which letter begins this word?';
export function makeRound(level,rng){
 const pool=ITEMS.slice(0,poolSize(level)),item=pool[randInt(rng,0,pool.length-1)];
 const options=[item[2]];
 // For an end-sound word the first letter of the word is also a wrong answer in disguise
 const banned=item[3]==='ends'?item[1][0].toUpperCase():'';
 const clash=x=>x===banned||SAME_SOUND.some(group=>group.includes(x)&&options.some(o=>group.includes(o)));
 while(options.length<Math.min(4,2+Math.floor(level/3))){
  const x=pool[randInt(rng,0,pool.length-1)][2];if(!options.includes(x)&&!clash(x))options.push(x)
 }
 return{item,options:options.sort(()=>rng()-.5)};
}
export function play(container,level,onDone,armor='training'){
 const tracker=createTracker(level,1,10),life=createLifecycle(),lock=createTapLock();
 let round=0,stars=0,correct=0,busy=false,slipped=false,misses=0;
 container.innerHTML='';
 const root=el('div','game sound-game'),bar=createStarBar(ROUNDS),stage=el('div','game-stage sound-stage');
 const prompt=el('div','cp-prompt'),item=el('div','sound-object'),choices=el('div','sound-choices'),dino=el('div','sound-dino');
 const repeat=el('button','btn-small sound-repeat','🔊 Hear the word again');
 stage.append(prompt,item,repeat,choices,dino);root.append(bar.bar,stage);container.append(root);
 function startRound(){
  const r=makeRound(tracker.level(),Math.random);let answerTile=null;busy=false;slipped=false;misses=0;choices.innerHTML='';dino.innerHTML=renderRobot(armor,'question');item.textContent=r.item[0];
  const ends=r.item[3]==='ends';prompt.textContent=promptFor(r.item);
  const speak=()=>say(ends?prompt.textContent:r.item[1]);speak();repeat.onclick=speak;
  r.options.forEach(letter=>{
   const b=el('button','letter-tile',letter);b.type='button';b.addEventListener('click',()=>{
    if(busy||!lock())return;
    if(letter===r.item[2]){busy=true;stars++;if(!slipped)correct++;tracker.record(true);b.classList.add('correct');bar.fill(stars);chime();dino.innerHTML=renderRobot(armor,'correct');showStarBurst(stage);const spoken=r.item[1]+(ends?' ends with ':' starts with ')+letter+'. Great listening!';say(spoken);
     round++;life.later(()=>round>=ROUNDS?finish():startRound(),closingDelay(spoken));
    }else{slipped=true;misses++;tracker.record(false);b.classList.add('wrong');say('Try again. '+r.item[1]+'.');if(misses>=2)answerTile.classList.add('hint');life.later(()=>b.classList.remove('wrong'),600)}
   });if(letter===r.item[2])answerTile=b;choices.append(b);
  });
 }
 function finish(){life.stop();say('Super listening, little explorer!');onDone({correct,total:ROUNDS,stars})}
 startRound();
 return{stop(){life.stop();cancelSpeech();return{correct,total:round,stars}}}
}
