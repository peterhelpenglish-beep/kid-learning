import { spriteState } from './sprite.js';
import { OUTFITS } from './outfits.js';

const ARMORS=['training','gold','night','space','knight','badge'];

export function renderRobot(armor,event='waiting') {
 const index=Math.max(0,ARMORS.indexOf(armor));
 return `<div class="dino-avatar" data-armor="${ARMORS[index]}"><img class="dino-outfit" src="${OUTFITS[index].src}" alt="" data-state="${spriteState(event)}" draggable="false" aria-hidden="true"></div>`;
}
