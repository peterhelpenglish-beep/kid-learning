import { createTracker } from '../difficulty.js';
import { say, cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import { ROUNDS,randInt,createTapLock,el,createStarBar,chime,showStarBurst,createLifecycle } from './common.js';

const WORDS=[
 {word:'CAT',tiles:['C','A','T']},{word:'DOG',tiles:['D','O','G']},{word:'SUN',tiles:['S','U','N']},
 {word:'PIG',tiles:['P','I','G']},{word:'HAT',tiles:['H','A','T']},{word:'BUS',tiles:['B','U','S']},
 {word:'CUP',tiles:['C','U','P']},{word:'BED',tiles:['B','E','D']},{word:'FOX',tiles:['F','O','X']}
];
export function makeRound(level,rng){
 const w=WORDS[randInt(rng,0,Math.min(WORDS.length-1,2+level))];
 return{word:w.word,tiles:w.tiles.map((letter,index)=>({letter,index})).sort(()=>rng()-.5)};
}
export function play(container,level,onDone,armor='training'){
 const tracker=createTracker(level,1,10),life=createLifecycle(),lock=createTapLock();
 let round=0,stars=0,correct=0,busy=false,selected=[];
 container.innerHTML='';
 const root=el('div','game word-game'),bar=createStarBar(ROUNDS),stage=el('div','game-stage word-stage');
 const prompt=el('div','cp-prompt','Build the little word!'),picture=el('div','word-picture'),slots=el('div','word-slots'),tiles=el('div','word-tiles'),dino=el('div','word-dino');dino.innerHTML=renderRobot(armor);
 const check=el('button','btn-small word-check','Check my word');
 stage.append(prompt,picture,slots,tiles,check,dino);root.append(bar.bar,stage);container.append(root);
 let current=null;
 function startRound(){
  current=makeRound(tracker.level(),Math.random);selected=[];busy=false;
  slots.innerHTML='';tiles.innerHTML='';picture.textContent=({CAT:'🐱',DOG:'🐶',SUN:'☀️',PIG:'🐷',HAT:'🎩',BUS:'🚌',CUP:'☕',BED:'🛏️',FOX:'🦊'})[current.word];
  prompt.textContent='Put the letters in order.';
  for(let i=0;i<current.word.length;i++){const s=el('div','word-slot','_');s.dataset.index=String(i);slots.append(s)}
  current.tiles.forEach((t)=>{
   const b=el('button','word-tile',t.letter);b.type='button';b.dataset.letter=t.letter;
   b.addEventListener('click',()=>{
    if(busy||b.disabled||!lock())return;
    const slot=[...slots.children].find(x=>x.textContent==='_');if(!slot)return;
    slot.textContent=t.letter;slot.classList.add('filled');b.disabled=true;selected.push({letter:t.letter,button:b,slot});
    say(t.letter);
   });tiles.append(b);
  });
  check.onclick=()=>{
   if(busy||selected.length!==current.word.length)return;
   const guess=selected.map(x=>x.letter).join('');
   busy=true;
   if(guess===current.word){stars++;correct++;tracker.record(true);selected.forEach(x=>x.slot.classList.add('correct'));bar.fill(stars);chime();showStarBurst(stage);say('You spelled '+current.word+'. Great job!');
    round++;life.later(()=>round>=ROUNDS?finish():startRound(),1100);
   }else{tracker.record(false);say('Almost! Let’s try once more.');life.later(()=>{selected.forEach(x=>{x.slot.textContent='_';x.slot.classList.remove('filled');x.button.disabled=false});selected=[];busy=false},900)}
  };
  life.say('Build the word '+current.word+'.');
 }
 function finish(){life.stop();say('You built so many words!');onDone({correct,total:ROUNDS,stars})}
 startRound();
 return{stop(){life.stop();cancelSpeech();return{correct,total:round,stars}}}
}
