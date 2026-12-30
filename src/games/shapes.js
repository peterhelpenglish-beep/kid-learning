import { createTracker } from '../difficulty.js';
import { say,cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import { ROUNDS,randInt,createTapLock,el,createStarBar,chime,showStarBurst,createLifecycle,closingDelay } from './common.js';

const GROUPS=[
 {shape:'circle',icon:'🔴',label:'Circles'},
 {shape:'square',icon:'🟦',label:'Squares'},
 {shape:'triangle',icon:'🔺',label:'Triangles'},
 {shape:'star',icon:'⭐',label:'Stars'},
];
export function makeRound(level,rng) {
 const groupCount=Math.min(4,2+Math.floor((level-1)/3));
 const groups=GROUPS.slice(0,groupCount);
 const target=groups[randInt(rng,0,groups.length-1)];
 const total=6+Math.min(6,level);
 const pieces=Array.from({length:total},(_,id)=>{
  const g=groups[randInt(rng,0,groups.length-1)];
  return{id,shape:g.shape,icon:g.icon};
 });
 pieces[0]={id:0,shape:target.shape,icon:target.icon};
 if(pieces.every(p=>p.shape===target.shape)){const other=groups.find(g=>g.shape!==target.shape);pieces[1]={id:1,shape:other.shape,icon:other.icon};}
 const targetCount=pieces.filter(p=>p.shape===target.shape).length;
 return{groups,target,pieces,targetCount};
}
export function play(container,level,onDone,armor='training') {
 const tracker=createTracker(level,1,10),life=createLifecycle(),lock=createTapLock();
 let round=0,stars=0,correct=0,busy=false,slipped=false,remaining=0,dino=null;
 container.innerHTML='';
 const root=el('div','game shape-game'),bar=createStarBar(ROUNDS),stage=el('div','game-stage shape-stage');
 const prompt=el('div','cp-prompt'),choices=el('div','shape-choices'),field=el('div','shape-field');
 dino=el('div','shape-dino');
 stage.append(prompt,choices,field,dino);root.append(bar.bar,stage);container.append(root);
 function startRound() {
  const data=makeRound(tracker.level(),Math.random);busy=false;slipped=false;remaining=data.targetCount;
  dino.innerHTML=renderRobot(armor,'question');
  field.innerHTML='';choices.innerHTML='';
  prompt.textContent=`Find all the ${data.target.label.toLowerCase()}!`;
  say(`Can you find all the ${data.target.label.toLowerCase()}?`);
  data.groups.forEach(g=>{const c=el('div','shape-choice',g.icon);c.title=g.label;c.setAttribute('aria-label',g.label);choices.append(c);});
  data.pieces.forEach(p=>{
   const b=el('button',`shape-piece ${p.shape}`,p.icon);b.type='button';b.setAttribute('aria-label',p.shape);
   b.addEventListener('click',()=>{
    if(busy||b.disabled||!lock())return;
    if(p.shape===data.target.shape){
     b.disabled=true;b.classList.add('found');remaining--;
     const spoken=remaining===0?'You found them all!':'You found one!';say(spoken);
     if(remaining===0){
      busy=true;tracker.record(true);stars++;if(!slipped)correct++;round++;bar.fill(stars);chime();showStarBurst(stage);
      dino.innerHTML=renderRobot(armor,'correct');
      life.later(()=>round>=ROUNDS?finish():startRound(),closingDelay(spoken));
     }
    } else {
     slipped=true;tracker.record(false);b.classList.add('wrong');say('Try another shape.');
     life.later(()=>b.classList.remove('wrong'),500);
    }
   });
   field.append(b);
  });
 }
 function finish(){life.stop();say('Great shape detective work!');onDone({correct,total:ROUNDS,stars});}
 startRound();
 return{stop(){life.stop();cancelSpeech();return{correct,total:round,stars};}};
}
