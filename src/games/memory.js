import { createTracker } from '../difficulty.js';
import { say, cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import { ROUNDS,randInt,createTapLock,el,createStarBar,chime,showStarBurst,createLifecycle,closingDelay } from './common.js';

const ICONS=['🍃','🪨','🌼','🍄','🦋','🐞','🐚','⭐','🥚','🦕'];

export function makeCards(level,rng) {
 const pairs=Math.min(6,2+Math.floor((level-1)/2));
 const chosen=[];
 while(chosen.length<pairs){const index=randInt(rng,0,ICONS.length-1);if(!chosen.includes(index))chosen.push(index);}
 const cards=chosen.flatMap((icon,pair)=>[{icon,pair},{icon,pair}]);
 for(let i=cards.length-1;i>0;i--){const j=randInt(rng,0,i);[cards[i],cards[j]]=[cards[j],cards[i]];}
 return cards.map((card,id)=>({id,...card}));
}

export function play(container,level,onDone,armor='training') {
 const tracker=createTracker(level,1,10),life=createLifecycle(),lock=createTapLock(360);
 let round=0,stars=0,correct=0,slipped=false,firstTap=null,busy=false,pairsFound=0,pairsInBoard=0,cards=[];
 container.innerHTML='';
 const root=el('div','game memory-game'),bar=createStarBar(ROUNDS),stage=el('div','game-stage memory-stage');
 const prompt=el('div','cp-prompt','Find the matching pairs!');
 const status=el('p','memory-status','Look carefully. Remember the pictures!');
 const board=el('div','memory-board'),dino=el('div','memory-dino');
 stage.append(prompt,status,board,dino);root.append(bar.bar,stage);container.append(root);

 function startRound() {
  cards=makeCards(tracker.level(),Math.random);firstTap=null;busy=false;slipped=false;pairsFound=0;pairsInBoard=cards.length/2;
  dino.innerHTML=renderRobot(armor,'puzzle');
  board.innerHTML='';board.dataset.pairs=String(pairsInBoard);
  status.textContent=`Find ${pairsInBoard} matching pairs.`;
  cards.forEach(card=>{
   const btn=el('button','memory-card','?');btn.type='button';btn.dataset.pair=String(card.pair);btn.dataset.id=String(card.id);
   btn.setAttribute('aria-label','Hidden picture card');btn.addEventListener('click',()=>reveal(btn,card));board.append(btn);
  });
  life.say('Look carefully. Find all the matching pairs.');
 }

 function reveal(btn,card) {
  if(life.finished||busy||btn.classList.contains('matched')||btn.classList.contains('revealed')||!lock())return;
  btn.classList.add('revealed');btn.textContent=card.icon;
  if(!firstTap){firstTap={btn,card};return;}
  busy=true;
  if(firstTap.card.pair===card.pair){
   firstTap.btn.classList.add('matched');btn.classList.add('matched');pairsFound++;firstTap=null;
   status.textContent=pairsFound===pairsInBoard?'You found every pair! ✨':`Great match! ${pairsFound} of ${pairsInBoard} pairs.`;
   say('A match! Well done!');
   if(pairsFound===pairsInBoard){
    tracker.record(true);stars++;if(!slipped)correct++;round++;bar.fill(stars);chime();showStarBurst(stage);dino.innerHTML=renderRobot(armor,'correct');
    life.later(()=>round>=ROUNDS?finish():startRound(),closingDelay('A match! Well done!'));
   } else {
    life.later(()=>{busy=false;},350);
   }
  } else {
   slipped=true;tracker.record(false);status.textContent='Not a match. Let’s remember where they are!';
   say('Not a match. Try another pair!');
   const previous=firstTap.btn;firstTap=null;
   life.later(()=>{
    previous.classList.remove('revealed');previous.textContent='?';
    btn.classList.remove('revealed');btn.textContent='?';busy=false;
   },850);
  }
 }
 function finish(){life.stop();say('Wonderful memory, little explorer!');onDone({correct,total:ROUNDS,stars});}
 startRound();
 return{stop(){life.stop();cancelSpeech();return{correct,total:round,stars};}};
}
