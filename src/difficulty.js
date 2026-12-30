export function createTracker(start, min, max) {
  let level = start;
  let right = 0;
  let wrong = 0;
  return {
    record(correct) {
      if (correct) {
        right += 1;
        wrong = 0;
        if (right >= 3) {
          level = Math.min(max, level + 1);
          right = 0;
        }
      } else {
        wrong += 1;
        right = 0;
        if (wrong >= 2) {
          level = Math.max(min, level - 1);
          wrong = 0;
        }
      }
    },
    level: () => level,
  };
}
