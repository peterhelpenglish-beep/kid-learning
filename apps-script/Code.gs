var SHEET_NAME = 'events';
var HEADER = ['at', 'type', 'json', 'id'];
var ALLOWED_TYPES = ['activity_done', 'session_done', 'placement_done'];
var AT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})?$/;
var ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
var MAX_BODY = 50 * 1024;
var MAX_EVENTS = 50;
var MAX_ROWS = 20000;
var DEDUPE_ROWS = 200;

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADER);
  } else if (sheet.getRange(1, HEADER.length).getValue() !== HEADER[HEADER.length - 1]) {
    sheet.getRange(1, HEADER.length).setValue(HEADER[HEADER.length - 1]);
  }
  return sheet;
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}

function safeCell_(value) {
  var text = String(value);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function isValidEvent_(ev) {
  if (!ev || typeof ev !== 'object' || typeof ev.type !== 'string') return false;
  if (ALLOWED_TYPES.indexOf(ev.type) === -1) return false;
  if (typeof ev.at !== 'string' || !AT_PATTERN.test(ev.at)) return false;
  if (ev.id !== undefined && (typeof ev.id !== 'string' || !ID_PATTERN.test(ev.id))) return false;
  return true;
}

function recentIds_(sheet) {
  var last = sheet.getLastRow();
  var seen = {};
  if (last < 2) return seen;
  var first = Math.max(2, last - DEDUPE_ROWS + 1);
  var values = sheet.getRange(first, HEADER.length, last - first + 1, 1).getValues();
  values.forEach(function (row) {
    if (row[0]) seen[String(row[0])] = true;
  });
  return seen;
}

function doPost(e) {
  var raw = e && e.postData && e.postData.contents;
  if (typeof raw !== 'string') return json_({ ok: false, error: 'no body' });
  if (raw.length > MAX_BODY) return json_({ ok: false, error: 'body too large' });
  var events;
  try {
    events = JSON.parse(raw);
  } catch (err) {
    return json_({ ok: false, error: 'bad json' });
  }
  if (!Array.isArray(events)) return json_({ ok: false, error: 'not an array' });
  if (events.length > MAX_EVENTS) return json_({ ok: false, error: 'too many events' });

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
  } catch (err) {
    return json_({ ok: false, error: 'busy' });
  }
  try {
    var sheet = getSheet_();
    if (sheet.getLastRow() - 1 >= MAX_ROWS) return json_({ ok: false, error: 'sheet full' });
    var seen = recentIds_(sheet);
    var rows = [];
    events.forEach(function (ev) {
      if (!isValidEvent_(ev)) return;
      var id = ev.id || '';
      if (id && seen[id]) return;
      if (id) seen[id] = true;
      rows.push([
        safeCell_(ev.at),
        safeCell_(ev.type),
        safeCell_(JSON.stringify(ev.data || {})),
        safeCell_(id),
      ]);
    });
    if (rows.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, HEADER.length).setValues(rows);
    }
    return json_({ ok: true, added: rows.length });
  } catch (err) {
    return json_({ ok: false, error: 'write failed' });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  var sheet = getSheet_();
  var last = sheet.getLastRow();
  for (var row = last; row >= 2; row--) {
    var values = sheet.getRange(row, 1, 1, HEADER.length).getValues()[0];
    if (values[1] === 'session_done') {
      return ContentService.createTextOutput(String(values[2]))
        .setMimeType(ContentService.MimeType.JSON);
    }
  }
  return json_({});
}
