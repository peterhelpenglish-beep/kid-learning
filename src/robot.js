const ARMORS = ['training', 'gold', 'night', 'space', 'knight', 'badge'];

export function renderRobot(armor, pose = 'idle') {
  const name = ARMORS.includes(armor) ? armor : 'training';
  const poses = ['idle', 'walk', 'jump', 'roar'];
  const action = poses.includes(pose) ? pose : 'idle';
  return `<div class="dino-avatar" data-armor="${name}" data-pose="${action}" role="img" aria-label="Dino the friendly explorer"></div>`;
}
