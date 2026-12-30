const KEY = 'xk.sheetUrl';

// Temporary test switch: no daily lock and every world playable. Set to false to restore the calm daily lock.
let unlockAll = true;
export const isUnlockAll = () => unlockAll;
export const setUnlockAll = (value) => { unlockAll = Boolean(value); };
const HOST = 'script.google.com';
const PREFIX = `https://${HOST}/`;

export function isValidSheetUrl(url) {
  if (typeof url !== 'string' || !url.startsWith(PREFIX) || url.length <= PREFIX.length) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.hostname === HOST && !u.username && !u.password
      && !/\s/.test(url);
  } catch {
    return false;
  }
}

// The Apps Script URL lives in localStorage, not in the public repo.
export function getSheetUrl(storage) {
  try {
    const url = storage.getItem(KEY);
    return isValidSheetUrl(url) ? url : '';
  } catch {
    return '';
  }
}

export function saveSheetUrl(storage, url) {
  if (!isValidSheetUrl(url)) return false;
  try {
    storage.setItem(KEY, url);
    return true;
  } catch {
    return false;
  }
}

export function readSheetFromHash(hash) {
  try {
    const url = new URLSearchParams(String(hash || '').replace(/^#/, '')).get('sheet');
    return isValidSheetUrl(url) ? url : null;
  } catch {
    return null;
  }
}
