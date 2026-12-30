import { renderSprite } from './sprite.js';

const ARMORS=['training','gold','night','space','knight','badge'];

// data-armor marks the earned outfit; the atlas has no outfit artwork yet.
export function renderRobot(armor,event='waiting') {
 const outfit=ARMORS.includes(armor)?armor:'training';
 return `<div class="dino-avatar" data-armor="${outfit}">${renderSprite(event)}</div>`;
}
