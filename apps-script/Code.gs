var SHEET_NAME = 'events';
var HEADER = ['at', 'type', 'json'];

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADER);
  }
  return sheet;
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var events;
  try {
    events = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'bad json' });
  }
  if (!Array.isArray(events)) return json_({ ok: false, error: 'not an array' });

  var rows = events
    .filter(function (ev) { return ev && typeof ev.type === 'string'; })
    .map(function (ev) {
      return [String(ev.at || ''), ev.type, JSON.stringify(ev.data || {})];
    });

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    if (rows.length > 0) {
      var sheet = getSheet_();
      sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, HEADER.length).setValues(rows);
    }
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: true, added: rows.length });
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
