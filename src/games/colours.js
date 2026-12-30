import { createTracker } from '../difficulty.js';
import { say, cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import {
  ROUNDS, randInt, createTapLock, el, createStarBar, chime, showStarBurst, createLifecycle,
} from './common.js';

const COLOURS=[
 {name:'red',hex:'#ef756c',emoji:'🔴'},{name:'blue',hex:'#66b9e9',emoji:'🔵'},
 {name:'yellow',hex:'#f7cc57',emoji:'🟡'},{name:'green',hex:'#70bd76',emoji:'🟢'},
 {name:'purple',hex:'#ac8bda',emoji:'🟣'},{name:'orange',hex:'#f39b51',emoji:'🟠'}
];
export function makeRound(level,rng){
 const max=Math.min(COLOURS.length,2+Math.floor(level/2));
 const choices=COLOURS.slice(0,max);
 const target=choices[randInt(rng,0,choices.length-1)];
 return{target,choices,pieces:Array.from({length:7+Math.min(5,level)},(_,id)=>{const c=choices[randInt(rng,0,choices.length-1)];return{id,...c}})};
}
export function play(container,level,onDone,armor='training'){
 const tracker=createTracker(level,1,10),life=createLifecycle(),lock=createTapLock();
 let round=0,stars=0,correct=0,busy=false;
 container.innerHTML='';
 const root=el('div','game colour-game'),bar=createStarBar(ROUNDS),stage=el('div','game-stage colour-stage');
 const prompt=el('div','cp-prompt'),swatches=el('div','colour-swatches'),field=el('div','colour-field'),dino=el('div','colour-dino');dino.innerHTML=renderRobot(armor);
 stage.append(prompt,swatches,field,dino);root.append(bar.bar,stage);container.append(root);
 function startRound(){
  const data=makeRound(tracker.level(),Math.random);busy=false;field.innerHTML='';swatches.innerHTML='';
  prompt.textContent=`Find the ${data.target.name} things!`;say(`Find the ${data.target.name} things!`);
  data.choices.forEach(c=>{const s=el('span','colour-swatch');s.style.background=c.hex;s.setAttribute('aria-label',c.name);swatches.append(s)});
  data.pieces.forEach(p=>{
    const b=el('button','colour-piece',p.emoji);b.type='button';b.style.background=p.hex;b.setAttribute('aria-label',p.name);
    b.addEventListener('click',()=>{
      if(busy||b.disabled||!lock())return;
      if(p.name===data.target.name){b.disabled=true;b.classList.add('found');stars++;correct++;tracker.record(true);chime();showStarBurst(stage);bar.fill(Math.min(stars,ROUNDS));say('Yes! That is '+p.name+'.');
      }else{tracker.record(false);b.classList.add('wrong');say('Look for '+data.target.name+'.');life.later(()=>b.classList.remove('wrong'),450)}
      const count=data.pieces.filter(x=>x.name===data.target.name).length;
      const found=[...field.querySelectorAll('.colour-piece')].filter(x=>x.disabled).length;
      if(found>=count && !busy){busy=true;round++;life.later(()=>round>=ROUNDS?finish():startRound(),900)}
    });
    field.append(b);
  });
 }
 function finish(){life.stop();say('You found all the colours!');onDone({correct:Math.min(correct,ROUNDS),total:ROUNDS,stars:Math.min(stars,ROUNDS)})}
 startRound();
 return{stop(){life.stop();cancelSpeech();return{correct:Math.min(correct,ROUNDS),total:round,stars:Math.min(stars,ROUNDS)}}}
}
