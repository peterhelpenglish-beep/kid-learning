import { createTracker } from '../difficulty.js';
import { say,cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import { ROUNDS,randInt,createTapLock,el,createStarBar,chime,showStarBurst,createLifecycle,closingDelay } from './common.js';

const SHAPES=['circle','square','triangle','star'];
const VERTICES={
 square:[[20,20],[80,20],[80,80],[20,80]],
 triangle:[[50,15],[85,80],[15,80]],
 star:[[50,10],[61,39],[92,39],[67,58],[77,88],[50,70],[23,88],[33,58],[8,39],[39,39]],
};
function distance(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1]);}
export function makePath(shape,samples=32) {
 if(shape==='circle')return Array.from({length:samples},(_,i)=>{
  const angle=-Math.PI/2+(i/samples)*Math.PI*2;return[50+34*Math.cos(angle),50+34*Math.sin(angle)];
 });
 const vertices=VERTICES[shape]||VERTICES.square;
 const edges=vertices.map((start,index)=>{
  const end=vertices[(index+1)%vertices.length],length=distance(start,end);
  return{start,end,length};
 });
 const perimeter=edges.reduce((sum,edge)=>sum+edge.length,0);
 const points=[];
 for(let i=0;i<samples;i++){
  let remaining=(i/samples)*perimeter,edge=edges[edges.length-1];
  for(const candidate of edges){
   if(remaining<=candidate.length){edge=candidate;break;}
   remaining-=candidate.length;
  }
  const t=edge.length?remaining/edge.length:0;
  points.push([
   edge.start[0]+(edge.end[0]-edge.start[0])*t,
   edge.start[1]+(edge.end[1]-edge.start[1])*t,
  ]);
 }
 return points;
}
export function getTraceProgress(path,progress,x,y,tolerance=13) {
 let best=-1,bestDistance=tolerance;
 const limit=Math.min(path.length-1,progress+7);
 for(let i=progress;i<=limit;i++){
  const d=distance(path[i],[x,y]);
  if(d<bestDistance){best=i;bestDistance=d;}
 }
 return best>=progress?best+1:progress;
}
// Pressing near the glowing dot (path[progress]) starts or resumes; returns the progress to continue from, or -1.
export function pressProgress(path,progress,x,y,radius=16) {
 const target=path[Math.min(progress,path.length-1)];
 return distance(target,[x,y])>radius?-1:Math.max(progress,1);
}
export function makeRound(level,rng) {
 const max=Math.min(4,1+Math.floor(level/3));
 const shape=SHAPES[randInt(rng,0,max-1)];
 return{shape,path:makePath(shape,36)};
}

export function play(container,level,onDone,armor='training') {
 const tracker=createTracker(level,1,10),life=createLifecycle(),lock=createTapLock();
 let round=0,stars=0,correct=0,busy=false,tracing=false,progress=0,pointerId=null,current=null;
 container.innerHTML='';
 const root=el('div','game trace-game'),bar=createStarBar(ROUNDS),stage=el('div','game-stage trace-stage');
 const prompt=el('div','cp-prompt'),instruction=el('p','trace-instruction');
 const canvas=el('div','trace-canvas'),dino=el('div','trace-dino');
 stage.append(prompt,instruction,canvas,dino);root.append(bar.bar,stage);container.append(root);

 function updateDot(point) {
  const dot=canvas.querySelector('.trace-dot');
  if(dot){dot.style.left=`${point[0]}%`;dot.style.top=`${point[1]}%`;}
 }
 function toPoint(event) {
  const rect=canvas.getBoundingClientRect();
  if(!rect.width||!rect.height)return[0,0];
  return[(event.clientX-rect.left)/rect.width*100,(event.clientY-rect.top)/rect.height*100];
 }
 function completeTrace() {
  if(busy)return;
  busy=true;tracing=false;pointerId=null;
  tracker.record(true);stars++;correct++;round++;bar.fill(stars);chime();showStarBurst(stage);
  instruction.textContent='Beautiful tracing! ⭐';
  const spoken='You traced the '+current.shape+'! Great job!';say(spoken);
  dino.innerHTML=renderRobot(armor,'correct');
  life.later(()=>round>=ROUNDS?finish():startRound(),closingDelay(spoken));
 }
 function startRound() {
  current=makeRound(tracker.level(),Math.random);busy=false;tracing=false;progress=0;pointerId=null;
  canvas.innerHTML='';dino.innerHTML=renderRobot(armor,'puzzle');
  prompt.textContent='Trace the dotted '+current.shape+'!';
  instruction.textContent='Start at the glowing dot and follow the path.';
  const polyline=current.path.map(p=>p.join(',')).join(' ');
  canvas.innerHTML=`<svg class="trace-svg" viewBox="0 0 100 100" role="img" aria-label="Dotted ${current.shape} tracing path"><polyline class="trace-guide" points="${polyline}"></polyline><circle class="trace-start" cx="${current.path[0][0]}" cy="${current.path[0][1]}" r="5"></circle></svg><span class="trace-dot" aria-hidden="true"></span>`;
  updateDot(current.path[0]);
  life.say('Trace the dotted '+current.shape+'. Follow the glowing dot.');
 }
 canvas.addEventListener('pointerdown',event=>{
  if(busy||tracing||!lock())return;
  const point=toPoint(event);
  const next=pressProgress(current.path,progress,point[0],point[1]);
  if(next<0){instruction.textContent='Press the glowing dot.';return;}
  tracing=true;pointerId=event.pointerId;progress=next;
  try{canvas.setPointerCapture(pointerId);}catch{}
 });
 canvas.addEventListener('pointermove',event=>{
  if(!tracing||event.pointerId!==pointerId||busy)return;
  const point=toPoint(event);
  progress=getTraceProgress(current.path,progress,point[0],point[1],14);
  const dotIndex=Math.min(progress,current.path.length-1);updateDot(current.path[dotIndex]);
  instruction.textContent=`Follow the line... ${Math.round(progress/current.path.length*100)}%`;
  if(progress>=current.path.length-1)completeTrace();
 });
 canvas.addEventListener('pointerup',event=>{
  if(!tracing||event.pointerId!==pointerId)return;
  tracing=false;pointerId=null;
  instruction.textContent='Keep following the dotted line all the way around.';
  try{canvas.releasePointerCapture(event.pointerId);}catch{}
 });
 canvas.addEventListener('pointercancel',()=>{tracing=false;pointerId=null;});
 function finish(){life.stop();say('Fantastic tracing, little explorer!');onDone({correct,total:ROUNDS,stars});}
 startRound();
 return{stop(){life.stop();cancelSpeech();return{correct,total:round,stars};}};
}
