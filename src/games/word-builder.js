import { createTracker } from '../difficulty.js';
import { say, cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import { ROUNDS,randInt,createTapLock,el,createStarBar,chime,showStarBurst,createLifecycle } from './common.js';

const OBJECTS=[
 {word:'APPLE',icon:'🍎',tiles:['A','P','P','L','E']},{word:'BALL',icon:'⚽',tiles:['B','A','L','L']},
 {word:'FISH',icon:'🐟',tiles:['F','I','S','H']},{word:'MOON',icon:'🌙',tiles:['M','O','O','N']},
 {word:'STAR',icon:'⭐',tiles:['S','T','A','R']},{word:'TREE',icon:'🌳',tiles:['T','R','E','E']},
 {word:'CAKE',icon:'🍰',tiles:['C','A','K','E']},{word:'BIRD',icon:'🐦',tiles:['B','I','R','D']}
];
export function makeRound(level,rng){
 const cap=Math.min(OBJECTS.length,3+Math.floor(level/2));
 const item=OBJECTS[randInt(rng,0,cap-1)];
 const shuffled=item.tiles.map((letter,i)=>({letter,id:i})).sort(()=>rng()-.5);
 return{item,shuffled};
}
export function play(container,level,onDone,armor='training'){
 const tracker=createTracker(level,1,10),life=createLifecycle(),lock=createTapLock();
 let round=0,stars=0,correct=0,busy=false,selected=[];
 container.innerHTML='';
 const root=el('div','game word-game'),bar=createStarBar(ROUNDS),stage=el('div','game-stage word-stage');
 const prompt=el('div','cp-prompt','Build the little word!'),picture=el('div','word-picture'),slots=el('div','word-slots'),tiles=el('div','word-tiles'),dino=el('div','word-dino');
 const reset=el('button','btn-small word-reset','↶ Clear letters');
 const check=el('button','btn-small word-check','Check my word');
 stage.append(prompt,picture,slots,tiles,reset,check,dino);root.append(bar.bar,stage);container.append(root);
 let current=null;
 function startRound(){
  current=makeRound(tracker.level(),Math.random);selected=[];busy=false;dino.innerHTML=renderRobot(armor,'puzzle');
  slots.innerHTML='';tiles.innerHTML='';picture.textContent=current.item.icon;
  prompt.textContent='Put the letters in order.';
  for(let i=0;i<current.item.word.length;i++){const s=el('div','word-slot','_');s.dataset.index=String(i);slots.append(s)}
  current.shuffled.forEach((t)=>{
   const b=el('button','word-tile',t.letter);b.type='button';b.dataset.tile=String(t.id);
   b.addEventListener('click',()=>{
    if(busy||b.disabled||selected.length>=current.item.word.length||!lock())return;
    const slot=slots.children[selected.length];slot.textContent=t.letter;slot.classList.add('filled');b.disabled=true;selected.push({letter:t.letter,button:b,slot});
    say(t.letter);
   });tiles.append(b);
  });
  reset.onclick=()=>{
   if(busy)return;
   selected.forEach(x=>{x.slot.textContent='_';x.slot.classList.remove('filled');x.button.disabled=false});
   selected=[];say('Let’s start again.');
  };
  check.onclick=()=>{
   if(busy||selected.length!==current.item.word.length)return;
   const guess=selected.map(x=>x.letter).join('');
   busy=true;
   if(guess===current.item.word){stars++;correct++;tracker.record(true);selected.forEach(x=>x.slot.classList.add('correct'));bar.fill(stars);chime();dino.innerHTML=renderRobot(armor,'correct');showStarBurst(stage);say('You spelled '+current.item.word+'. Great job!');
    round++;life.later(()=>round>=ROUNDS?finish():startRound(),1000);
   }else{tracker.record(false);say('Almost! Try a different order.');life.later(()=>{selected.forEach(x=>{x.slot.textContent='_';x.slot.classList.remove('filled');x.button.disabled=false});selected=[];busy=false},850)}
  };
  life.say('Build the word '+current.item.word+'.');
 }
 function finish(){life.stop();say('You built so many words!');onDone({correct,total:ROUNDS,stars})}
 startRound();
 return{stop(){life.stop();cancelSpeech();return{correct,total:round,stars}}}
}
