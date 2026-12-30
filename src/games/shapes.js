import { createTracker } from '../difficulty.js';
import { say, cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import {
  ROUNDS, randInt, createTapLock, el, createStarBar, chime, showStarBurst, createLifecycle,
} from './common.js';

const GROUPS = [
  { shape: 'circle', icon: '🔴', label: 'Circles' },
  { shape: 'square', icon: '🟦', label: 'Squares' },
  { shape: 'triangle', icon: '🔺', label: 'Triangles' },
  { shape: 'star', icon: '⭐', label: 'Stars' },
];

export function makeRound(level, rng) {
  const groupCount = Math.min(4, 2 + Math.floor((level - 1) / 3));
  const groups = GROUPS.slice(0, groupCount);
  const target = groups[randInt(rng,0,groups.length-1)];
  return { groups, target, pieces: Array.from({length: 6 + Math.min(6,level)}, (_,i) => {
    const g = groups[randInt(rng,0,groups.length-1)];
    return {id:i,shape:g.shape,icon:g.icon};
  }) };
}

export function play(container, level, onDone, armor='training') {
  const tracker=createTracker(level,1,10), life=createLifecycle(), lock=createTapLock();
  let round=0,stars=0,correct=0,busy=false;
  container.innerHTML='';
  const root=el('div','game shape-game'),bar=createStarBar(ROUNDS),stage=el('div','game-stage shape-stage');
  const prompt=el('div','cp-prompt'),choices=el('div','shape-choices'),field=el('div','shape-field');
  const dino=el('div','shape-dino');dino.innerHTML=renderRobot(armor);
  stage.append(prompt,choices,field,dino);root.append(bar.bar,stage);container.append(root);
  function startRound(){
    const data=makeRound(tracker.level(),Math.random);busy=false;field.innerHTML='';choices.innerHTML='';
    prompt.textContent=`Find all the ${data.target.label.toLowerCase()}!`;
    say(`Can you find the ${data.target.label.toLowerCase()}?`);
    data.groups.forEach(g=>{const c=el('div','shape-choice',g.icon);c.title=g.label;c.setAttribute('aria-label',g.label);choices.append(c);});
    data.pieces.forEach(p=>{
      const b=el('button',`shape-piece ${p.shape}`,p.icon);b.type='button';b.setAttribute('aria-label',p.shape);
      b.addEventListener('click',()=>{if(busy||!lock())return;
        if(p.shape===data.target.shape){b.disabled=true;b.classList.add('found');stars++;correct++;tracker.record(true);chime();showStarBurst(stage);bar.fill(Math.min(stars,ROUNDS));say('You found one!');}
        else {tracker.record(false);b.classList.add('wrong');say('Try another shape.');life.later(()=>b.classList.remove('wrong'),500);}
        const left=[...field.querySelectorAll('.shape-piece')].filter(x=>!x.disabled);
        if(left.length===data.pieces.filter(x=>x.shape===data.target.shape).length && stars>round){busy=true;round++;life.later(()=>round>=ROUNDS?finish():startRound(),850);}
      });
      field.append(b);
    });
  }
  function finish(){life.stop();say('Great shape detective work!');onDone({correct:Math.min(correct,ROUNDS),total:ROUNDS,stars:Math.min(stars,ROUNDS)});}
  startRound();
  return {stop(){life.stop();cancelSpeech();return{correct:Math.min(correct,ROUNDS),total:round,stars:Math.min(stars,ROUNDS)}}};
}
