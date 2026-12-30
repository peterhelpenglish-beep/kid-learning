const ARMORS=['training','gold','night','space','knight','badge'];
const POSES=['idle','walk','jump','roar','celebrate','think','wave','run'];

export function renderRobot(armor,pose='idle') {
 const outfit=ARMORS.includes(armor)?armor:'training';
 const action=POSES.includes(pose)?pose:'idle';
 return `<div class="dino-avatar" data-armor="${outfit}" data-pose="${action}" role="img" aria-label="Dino the friendly explorer"></div>`;
}
