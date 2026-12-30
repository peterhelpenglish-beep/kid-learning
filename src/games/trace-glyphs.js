import { createTracker } from '../difficulty.js';
import { say,cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import { ROUNDS,randInt,createTapLock,el,createStarBar,chime,showStarBurst,createLifecycle,closingDelay } from './common.js';
import { getTraceProgress,pressProgress } from './trace-shapes.js';

const STEP=4;
// Flat [x,y,...] to points; arc angles are degrees, 0 = right, 90 = down, so a larger end angle runs clockwise.
const L=(...n)=>n.reduce((out,v,i)=>(i%2?out[out.length-1].push(v):out.push([v]),out),[]);
const A=(cx,cy,rx,ry,from,to)=>{
 const n=Math.max(2,Math.ceil(Math.abs(to-from)/15)),out=[];
 for(let i=0;i<=n;i++){const t=(from+(to-from)*i/n)*Math.PI/180;out.push([cx+rx*Math.cos(t),cy+ry*Math.sin(t)]);}
 return out;
};
const S=(...parts)=>parts.flat();
const stem=(x,top,bottom)=>L(x,top,x,bottom);
const GLYPHS={
 0:[A(50,50,28,40,-90,-450)],
 1:[L(34,28,52,10,52,90)],
 2:[S(A(50,32,27,22,190,395),L(22,90,78,90))],
 3:[S(A(48,30,25,20,200,450),A(48,70,28,20,-90,160))],
 4:[L(62,10,18,65,82,65),stem(62,10,90)],
 5:[S(L(32,10,28,46),A(47,66,26,24,-130,150)),L(32,10,74,10)],
 6:[S(L(66,12,48,24,32,44,27,68),A(50,68,23,22,180,-180))],
 7:[L(22,12,78,12,40,90)],
 8:[S(A(50,30,22,20,-30,-270),A(50,70,25,20,-90,270),A(50,30,22,20,90,-30))],
 9:[S(A(50,32,23,22,0,-360),L(73,32,71,58,58,80,36,90))],
 A:[L(50,10,20,90),L(50,10,80,90),L(33,58,67,58)],
 B:[stem(26,10,90),S(L(26,10,50,10),A(50,30,24,20,-90,90),L(26,50)),S(L(26,50,52,50),A(52,70,26,20,-90,90),L(26,90))],
 C:[A(54,50,30,40,-40,-320)],
 D:[stem(26,10,90),S(L(26,10,46,10),A(46,50,34,40,-90,90),L(26,90))],
 E:[stem(26,10,90),L(26,10,78,10),L(26,50,66,50),L(26,90,78,90)],
 F:[stem(26,10,90),L(26,10,78,10),L(26,50,66,50)],
 G:[S(A(54,50,30,40,-40,-330),L(80,54,54,54))],
 H:[stem(26,10,90),stem(74,10,90),L(26,50,74,50)],
 I:[stem(50,10,90)],
 J:[S(L(64,10,64,68),A(44,68,20,22,0,160))],
 K:[stem(26,10,90),L(74,10,28,54),L(46,38,76,90)],
 L:[L(28,10,28,90,74,90)],
 M:[stem(22,10,90),L(22,10,50,62,78,10),stem(78,10,90)],
 N:[stem(24,10,90),L(24,10,76,90),stem(76,10,90)],
 O:[A(50,50,32,40,-90,-450)],
 P:[stem(26,10,90),S(L(26,10,50,10),A(50,31,26,21,-90,90),L(26,52))],
 Q:[A(50,50,32,40,-90,-450),L(55,66,80,92)],
 R:[stem(26,10,90),S(L(26,10,50,10),A(50,31,26,21,-90,90),L(26,52)),L(46,52,78,90)],
 S:[S(A(50,30,24,20,-30,-270),A(50,70,26,20,-90,150))],
 T:[L(22,10,78,10),stem(50,10,90)],
 U:[S(L(26,10,26,60),A(50,60,24,30,180,0),L(74,60,74,10))],
 V:[L(22,10,50,90,78,10)],
 W:[L(12,10,31,90,50,30,69,90,88,10)],
 X:[L(24,10,76,90),L(76,10,24,90)],
 Y:[L(24,10,50,52),L(76,10,50,52,50,90)],
 Z:[L(24,10,76,10,24,90,76,90)],
 a:[A(46,59,22,21,-45,-390),stem(68,38,80)],
 b:[stem(30,8,80),A(52,59,22,21,180,540)],
 c:[A(54,59,24,21,-40,-320)],
 d:[A(48,59,22,21,-40,-400),stem(70,8,80)],
 e:[S(L(24,59,76,59),A(50,59,26,21,0,-315))],
 f:[S(A(66,24,16,16,-30,-180),stem(50,24,80)),L(32,40,70,40)],
 g:[A(46,59,22,20,-45,-390),S(stem(68,38,88),A(48,88,20,10,0,155))],
 h:[stem(30,8,80),S(A(52,60,22,20,180,360),stem(74,60,80))],
 i:[stem(50,38,80),stem(50,14,22)],
 j:[S(stem(54,38,86),A(38,86,16,12,0,140)),stem(54,14,22)],
 k:[stem(30,8,80),L(70,36,32,60),L(44,50,74,80)],
 l:[stem(50,8,80)],
 m:[stem(20,38,80),S(A(35,54,15,16,180,360),stem(50,54,80)),S(A(65,54,15,16,180,360),stem(80,54,80))],
 n:[stem(30,38,80),S(A(52,58,22,20,180,360),stem(74,58,80))],
 o:[A(50,59,26,21,-90,-450)],
 p:[stem(30,38,98),A(52,59,22,21,180,540)],
 q:[A(48,59,22,21,-40,-400),stem(70,38,98)],
 r:[stem(34,38,80),A(54,58,20,20,180,300)],
 s:[S(A(50,48,20,10,-30,-270),A(50,69,22,11,-90,150))],
 t:[stem(44,16,74),L(28,38,66,38)],
 u:[S(L(28,38,28,60),A(50,60,22,20,180,0)),stem(72,38,80)],
 v:[L(26,38,50,80,74,38)],
 w:[L(16,38,33,80,50,50,67,80,84,38)],
 x:[L(26,38,74,80),L(74,38,26,80)],
 y:[L(26,38,50,80),L(74,38,50,80,38,98)],
 z:[L(26,38,74,38,26,80,74,80)],
};
export const GLYPH_CHARS=Object.keys(GLYPHS);
const DIGITS=[...'0123456789'],CAPITALS=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'],SMALL=[...'abcdefghijklmnopqrstuvwxyz'];
const SIMPLE=[...'17LITOC0'];

function resample(points) {
 const out=[points[0]];let carry=0;
 for(let i=1;i<points.length;i++){
  const [x0,y0]=points[i-1],[x1,y1]=points[i],length=Math.hypot(x1-x0,y1-y0);
  for(let d=STEP-carry;d<=length;d+=STEP)out.push([x0+(x1-x0)*d/length,y0+(y1-y0)*d/length]);
  carry=(carry+length)%STEP;
 }
 const last=points[points.length-1],tail=out[out.length-1];
 if(Math.hypot(last[0]-tail[0],last[1]-tail[1])>.01)out.push(last);
 return out;
}
export function glyphStrokes(char) {
 return (GLYPHS[char]||[]).map(resample);
}
// The start dot sits on the stroke's first point; the arrow ahead of it points the writing direction.
export function strokeMarker(path) {
 const start=path[0],ahead=path[Math.min(4,path.length-1)];
 const length=Math.hypot(ahead[0]-start[0],ahead[1]-start[1])||1,ux=(ahead[0]-start[0])/length,uy=(ahead[1]-start[1])/length;
 const at=(along,side=0)=>[start[0]+ux*along-uy*side,start[1]+uy*along+ux*side];
 return{start,arrow:[at(14),at(8,3.5),at(8,-3.5)]};
}
const TAP_LENGTH=12;
// A dot (the top of i and j) is too short to drag along, so pressing it counts as tracing it.
export function isTapStroke(path) {
 let length=0;
 for(let i=1;i<path.length;i++)length+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);
 return length<TAP_LENGTH;
}
export function glyphPool(level) {
 if(level>=7)return[...DIGITS,...CAPITALS,...SMALL];
 if(level>=6)return[...DIGITS,...CAPITALS];
 if(level>=3)return[...SIMPLE,...DIGITS.filter(d=>!SIMPLE.includes(d)),...'EFHVUS'];
 return SIMPLE;
}
function describe(char) {
 if(DIGITS.includes(char))return'number '+char;
 return(SMALL.includes(char)?'small letter ':'letter ')+char;
}
export function promptFor(char){return'Trace the '+describe(char);}
export function makeRound(level,rng,seen=[]) {
 const all=glyphPool(level),fresh=all.filter(c=>!seen.includes(c)),pool=fresh.length?fresh:all;
 const char=pool[randInt(rng,0,pool.length-1)];
 return{char,strokes:glyphStrokes(char)};
}

export function play(container,level,onDone,armor='training') {
 const tracker=createTracker(level,1,10),life=createLifecycle(),lock=createTapLock();
 let round=0,stars=0,correct=0,busy=false,tracing=false,progress=0,pointerId=null,current=null,strokeIndex=0;
 const seen=[];
 container.innerHTML='';
 const root=el('div','game glyph-game'),bar=createStarBar(ROUNDS),stage=el('div','game-stage trace-stage');
 const prompt=el('div','cp-prompt'),instruction=el('p','trace-instruction');
 const canvas=el('div','trace-canvas'),dino=el('div','trace-dino');
 stage.append(prompt,instruction,canvas,dino);root.append(bar.bar,stage);container.append(root);

 const path=()=>current.strokes[strokeIndex];
 const points=p=>p.map(q=>q.join(',')).join(' ');
 function updateDot(point) {
  const dot=canvas.querySelector('.trace-dot');
  if(dot){dot.style.left=`${point[0]}%`;dot.style.top=`${point[1]}%`;}
 }
 function draw() {
  const marker=strokeMarker(path());
  const guides=current.strokes.map((p,i)=>`<polyline class="${i<strokeIndex?'trace-done':'trace-guide'}" points="${points(p)}"></polyline>`).join('');
  canvas.innerHTML=`<svg class="trace-svg" viewBox="0 0 100 100" role="img" aria-label="Dotted ${describe(current.char)} tracing path">${guides}<circle class="trace-start" cx="${marker.start[0]}" cy="${marker.start[1]}" r="5"></circle><polygon class="trace-arrow" points="${points(marker.arrow)}"></polygon></svg><span class="trace-dot" aria-hidden="true"></span>`;
  updateDot(marker.start);
 }
 function toPoint(event) {
  const rect=canvas.getBoundingClientRect();
  if(!rect.width||!rect.height)return[0,0];
  return[(event.clientX-rect.left)/rect.width*100,(event.clientY-rect.top)/rect.height*100];
 }
 function completeTrace() {
  busy=true;tracing=false;pointerId=null;
  tracker.record(true);stars++;correct++;round++;bar.fill(stars);chime();showStarBurst(stage);
  instruction.textContent='Beautiful tracing! ⭐';
  const spoken='You traced the '+describe(current.char)+'! Great job!';say(spoken);
  dino.innerHTML=renderRobot(armor,'correct');
  life.later(()=>round>=ROUNDS?finish():startRound(),closingDelay(spoken));
 }
 function nextStroke() {
  tracing=false;pointerId=null;strokeIndex++;progress=0;draw();
  instruction.textContent='Good! Now start at the next glowing dot.';
  life.say(instruction.textContent);
 }
 function finishStroke() {
  if(strokeIndex<current.strokes.length-1)nextStroke();else completeTrace();
 }
 function startRound() {
  current=makeRound(tracker.level(),Math.random,seen);seen.push(current.char);
  busy=false;tracing=false;progress=0;pointerId=null;strokeIndex=0;
  dino.innerHTML=renderRobot(armor,'puzzle');
  prompt.textContent=promptFor(current.char);
  instruction.textContent='Start at the glowing dot and follow the arrow.';
  draw();
  life.say(prompt.textContent+'. Follow the glowing dot.');
 }
 canvas.addEventListener('pointerdown',event=>{
  if(busy||tracing||!lock())return;
  const point=toPoint(event);
  const next=pressProgress(path(),progress,point[0],point[1]);
  if(next<0){instruction.textContent='Press the glowing dot.';return;}
  if(isTapStroke(path())){finishStroke();return;}
  tracing=true;pointerId=event.pointerId;progress=next;
  try{canvas.setPointerCapture(pointerId);}catch{}
 });
 canvas.addEventListener('pointermove',event=>{
  if(!tracing||event.pointerId!==pointerId||busy)return;
  const point=toPoint(event),p=path();
  progress=getTraceProgress(p,progress,point[0],point[1],14);
  updateDot(p[Math.min(progress,p.length-1)]);
  instruction.textContent=`Follow the line... ${Math.round(progress/p.length*100)}%`;
  if(progress<p.length-1)return;
  finishStroke();
 });
 canvas.addEventListener('pointerup',event=>{
  if(!tracing||event.pointerId!==pointerId)return;
  tracing=false;pointerId=null;
  instruction.textContent='Press the glowing dot to keep going.';
  try{canvas.releasePointerCapture(event.pointerId);}catch{}
 });
 canvas.addEventListener('pointercancel',()=>{tracing=false;pointerId=null;});
 function finish(){life.stop();say('Fantastic tracing, little explorer!');onDone({correct,total:ROUNDS,stars});}
 startRound();
 return{stop(){life.stop();cancelSpeech();return{correct,total:round,stars};}};
}
