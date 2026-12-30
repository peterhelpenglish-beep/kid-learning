import { loadState, saveState, addStars, completeSession, isoDateLocal } from './state.js';
import { levelForXp, armorForLevel } from './levels.js';
import { renderRobot } from './robot.js';
import { say } from './speech.js';
import { play as playCountPop } from './games/countpop.js';
import { play as playFeedX } from './games/feedx.js';
import { play as playMemory } from './games/memory.js';
import { play as playShapes } from './games/shapes.js';
import { play as playColours } from './games/colours.js';
import { play as playLetters } from './games/letters.js';
import { play as playFirstSounds } from './games/first-sounds.js';
import { play as playPatterns } from './games/patterns.js';
import { play as playWordBuilder } from './games/word-builder.js';
import { play as playTraceShapes } from './games/trace-shapes.js';
import { play as playTraceGlyphs } from './games/trace-glyphs.js';
import { play as playTakeAway } from './games/take-away.js';
import { play as playMoreLess } from './games/more-less.js';
import { play as playNumberTrain } from './games/number-train.js';
import { play as playWordProblem } from './games/word-problem.js';
import { el } from './games/common.js';
import { enqueue } from './sync.js';
import { attachParentAccess } from './parent.js';
import { isUnlockAll } from './config.js';

export const CALM_MS = 15000;
export const LEVEL_UP_MS = 1800;
export const DANCE_BREAK_MS = 20000;
export const WATCHDOG_MS = 180000;
export const ACTIVITIES = 3;
export const GAMES = {
  countpop: { key: 'count', play: playCountPop },
  feedx: { key: 'feed', play: playFeedX },
  memory: { key: 'count', play: playMemory },
  shapes: { key: 'feed', play: playShapes },
  colours: { key: 'count', play: playColours },
  letters: { key: 'count', play: playLetters },
  firstSounds: { key: 'feed', play: playFirstSounds },
  patterns: { key: 'count', play: playPatterns },
  wordBuilder: { key: 'feed', play: playWordBuilder },
  traceShapes: { key: 'count', play: playTraceShapes },
  traceGlyphs: { key: 'count', play: playTraceGlyphs },
  takeAway: { key: 'feed', play: playTakeAway },
  moreLess: { key: 'count', play: playMoreLess },
  numberTrain: { key: 'count', play: playNumberTrain },
  wordProblem: { key: 'feed', play: playWordProblem },
};
// Only these two games steer the stored count/feed levels (placement and parent levels); the others just report.
const ADAPTIVE = new Set(['countpop', 'feedx']);
export const WORLD_GAMES = [
  ['countpop','feedx','memory','colours','moreLess','numberTrain'],
  ['countpop','feedx','takeAway','numberTrain','letters','firstSounds'],
  ['letters','firstSounds','shapes','patterns','traceGlyphs','traceShapes'],
  ['wordBuilder','wordProblem','letters','takeAway','traceGlyphs','patterns'],
];
export const GAME_INFO = {
  countpop: { icon: '🔢', name: 'Count & Pop', detail: 'Build the number' },
  feedx: { icon: '🍎', name: 'Feed Dino', detail: 'Join and split blocks' },
  memory: { icon: '🃏', name: 'Memory Match', detail: 'Find the matching pairs' },
  shapes: { icon: '🔺', name: 'Shape Hunt', detail: 'Spot the shapes' },
  colours: { icon: '🎨', name: 'Colour Quest', detail: 'Find the colours' },
  letters: { icon: '🔤', name: 'Letter Hunt', detail: 'Find the letter' },
  firstSounds: { icon: '👂', name: 'First Sounds', detail: 'Hear the first sound' },
  patterns: { icon: '🧩', name: 'Pattern Path', detail: 'What comes next?' },
  wordBuilder: { icon: '🧱', name: 'Word Builder', detail: 'Build little words' },
  traceShapes: { icon: '✏️', name: 'Trace Shapes', detail: 'Trace along the dots' },
  traceGlyphs: { icon: '🔡', name: 'Trace Letters', detail: 'Trace numbers and letters' },
  takeAway: { icon: '🦖', name: 'Dino Eats Blocks', detail: 'Take blocks away' },
  moreLess: { icon: '⚖️', name: 'Tall Towers', detail: 'Which tower has more?' },
  numberTrain: { icon: '🚂', name: 'Number Train', detail: 'Build the missing car' },
  wordProblem: { icon: '🧮', name: 'Dino Stories', detail: 'Solve a little story' },
};
// Keys of assets/worlds/world-manifest.json, in progression order.
export const WORLD_IDS = ['valley','river','fossil','rainbow'];
const WORLDS = ['Leafy Valley','Pebble River','Fossil Garden','Rainbow Sky Island'];

export function worldForSessions(sessions) {
  const completed=Number.isFinite(Number(sessions))?Math.max(0,Math.floor(Number(sessions))):0;
  return WORLDS[Math.min(3,Math.floor(completed/15))];
}
export function planSession(state,worldOverride) {
  const raw=Number(state&&state.sessions);
  const sessions=Number.isFinite(raw)?Math.max(0,Math.floor(raw)):0;
  const world=Number.isInteger(worldOverride)&&worldOverride>=0&&worldOverride<WORLD_GAMES.length?worldOverride:Math.min(3,Math.floor(sessions/15));
  const games=WORLD_GAMES[world];
  const sessionWithinWorld=sessions%15;
  const cycle=Math.floor(sessionWithinWorld/2);
  const offset=(cycle*3)%games.length;
  return [games[offset],games[(offset+1)%games.length],games[(offset+2)%games.length]];
}
export function missionFor(state){return planSession(state).map(id=>GAME_INFO[id])}
export function isLocked(state,isoDate){return Boolean(state&&state.lastSessionDate&&state.lastSessionDate===isoDate)}
export { isoDateLocal };
export function needsRefresh(renderedDate,now,busy){return !busy&&renderedDate!==isoDateLocal(now)}
export function nextDifficulty(level,correct,total){const base=Number.isFinite(level)?level:1;let next=base;if(total>0&&correct===total)next=base+1;else if(total>0&&correct<=total/2)next=base-1;return Math.min(10,Math.max(1,next))}
export function updateDifficulty(state,key,result){
 const current=state.difficulty[key];if(!result||result.partial||!(result.total>0))return{difficulty:state.difficulty,countPlays:state.countPlays};
 let level=nextDifficulty(current,result.correct,result.total),countPlays=state.countPlays;
 if(key==='count'){countPlays+=1;if(level>current&&countPlays%2!==0)level=current}
 return{difficulty:{...state.difficulty,[key]:level},countPlays};
}
export function isLockedToday(storage,now){return !isUnlockAll()&&isLocked(loadState(storage),isoDateLocal(now))}
const sleep=(ms)=>new Promise(resolve=>setTimeout(resolve,Math.max(0,ms)));
function robotBox(state,className,event){const box=el('div',className);box.innerHTML=renderRobot(armorForLevel(levelForXp(state.xp)),event);return box}
function showLocked(container,state,announce,storage,onChange){
 const screen=el('div','screen locked'),kicker=el('div','completion-kicker','✦  ADVENTURE COMPLETE  ✦');
 const robot=robotBox(state,'robot-big wave','done'),title=el('h1','title','You did it, little explorer!');
 if(storage){attachParentAccess(robot,container,storage,onChange);attachParentAccess(title,container,storage,onChange)}
 screen.append(kicker,robot,title,el('div','locked-stars','★ '+state.stars),el('p','locked-hint','You discovered something wonderful today. Rest now, little explorer. There’s another adventure waiting tomorrow!'));
 container.innerHTML='';container.append(screen);if(announce)say('You did it! You are a wonderful explorer. See you tomorrow!');
}
async function showLevelUp(container,state,ms){
 const screen=el('div','screen levelup');screen.append(el('div','completion-kicker','✦  NEW DISCOVERY  ✦'),el('h1','title','You leveled up!'),robotBox(state,'robot-big pop','levelup'),el('p','locked-hint','Wonderful discoveries take little steps.'));
 container.innerHTML='';container.append(screen);say('You leveled up!');await sleep(ms);
}
async function showDanceBreak(container,state,ms){
 if(ms<=0)return;const screen=el('div','screen dance-break');
 screen.append(el('div','completion-kicker','✦  LITTLE BODY BREAK  ✦'),el('h1','title','Wiggle with Dino!'),robotBox(state,'dance-dino','travel'));
 const cue=el('p','dance-cue','');screen.append(cue);container.innerHTML='';container.append(screen);
 const steps=[['Stretch up high','Stretch up high!'],['Wiggle side to side','Wiggle side to side!'],['Clap your hands softly','Clap your hands softly!'],['Take a little bow','Take a little bow!']];
 for(const [text,voice] of steps){cue.textContent=text;say(voice);await sleep(ms/steps.length)}
}
async function showCalm(container,state,ms){const screen=el('div','screen calm'),orb=el('div','calm-orb');orb.setAttribute('aria-hidden','true');screen.append(orb,robotBox(state,'robot-small','waiting'),el('p','calm-text','Take a gentle breath... in and out.'));container.innerHTML='';container.append(screen);await sleep(ms)}
function playActivity(container,game,level,watchdogMs,armor){
 return new Promise((resolve,reject)=>{let settled=false,handle=null;
 const settle=result=>{if(settled)return;settled=true;clearTimeout(timer);resolve(result)};
 const timer=setTimeout(()=>{let partial={};try{partial=(handle&&typeof handle.stop==='function'&&handle.stop())||{}}catch{}settle({...partial,partial:true})},watchdogMs);
 try{handle=game.play(container,level,settle,armor)}catch(err){settled=true;clearTimeout(timer);reject(err)}
 });
}
let running=false;
function lockedFallback(container,state,storage,onChange){try{showLocked(container,state,false,storage,onChange)}catch{try{container.textContent='See you soon, explorer!'}catch{}}}
export function runSession(container,storage,now,options={}){
 if(running)return;const date=isoDateLocal(now);let state=loadState(storage);
 if(!isUnlockAll()&&isLocked(state,date)){lockedFallback(container,state,storage,options.onChange);return}
 running=true;
 const calmMs=Number.isFinite(options.calmMs)?options.calmMs:CALM_MS,levelUpMs=Number.isFinite(options.levelUpMs)?options.levelUpMs:LEVEL_UP_MS,
 danceBreakMs=Number.isFinite(options.danceBreakMs)?options.danceBreakMs:DANCE_BREAK_MS,watchdogMs=Number.isFinite(options.watchdogMs)?options.watchdogMs:WATCHDOG_MS,
 games=options.games||GAMES,activities=Number.isInteger(options.activities)?Math.max(1,Math.min(3,options.activities)):ACTIVITIES;
 (async()=>{
  const levelBefore=levelForXp(state.xp),marker=state.todayProgress,resumeAt=marker&&marker.date===date?Math.min(marker.done,activities):0;
  state={...state,todayProgress:{date,done:resumeAt}};
  const plan=planSession(state,options.world).slice(0,activities);
  for(let i=resumeAt;i<plan.length;i++){
   const id=plan[i],key=games[id].key,played=state.difficulty[key],armor=armorForLevel(levelForXp(state.xp));
   const result=(await playActivity(container,games[id],played,watchdogMs,armor))||{};
   const stars=Number.isFinite(result.stars)?Math.max(0,result.stars):0;
   enqueue(storage,{type:'activity_done',at:new Date().toISOString(),data:{game:id,correct:result.correct||0,total:result.total||0,stars,level:played}});
   state=addStars(state,stars);
   state={...state,...(ADAPTIVE.has(id)?updateDifficulty(state,key,result):{}),todayProgress:{date,done:i+1}};
   saveState(storage,state);
   if(i<activities-1)await showDanceBreak(container,state,danceBreakMs);
  }
  state={...completeSession(state,date),todayProgress:null};saveState(storage,state);
  enqueue(storage,{type:'session_done',at:new Date().toISOString(),data:{xp:state.xp,stars:state.stars,level:levelForXp(state.xp),streak:state.streak}});
  if(levelForXp(state.xp)>levelBefore)await showLevelUp(container,state,levelUpMs);
  await showCalm(container,state,calmMs);
  if(isUnlockAll()&&typeof options.onChange==='function'){options.onChange();return}
  showLocked(container,state,true,storage,options.onChange);
 })().catch(()=>lockedFallback(container,state,storage,options.onChange))
 .finally(()=>{running=false;if(typeof options.onDone==='function')options.onDone()});
}
