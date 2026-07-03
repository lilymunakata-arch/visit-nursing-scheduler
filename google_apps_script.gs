const SECRET = "visit-scheduler-sheets-2026";
const SHEET_ID = "";

function doGet(e) {
  if (!isAllowed(e)) return jsonOutput({ error: "not_found" });
  const sheet = getOrCreateSheet("state");
  const raw = sheet.getRange("A1").getValue();
  return ContentService
    .createTextOutput(raw || "{}")
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  if (!isAllowed(e)) return jsonOutput({ error: "not_found" });
  const state = JSON.parse(e.postData.contents || "{}");
  saveState(state);
  writeScheduleRows(state);
  writeClientMarks(state);
  return jsonOutput({ ok: true });
}

function isAllowed(e) {
  return e && e.parameter && e.parameter.secret === SECRET;
}

function spreadsheet() {
  return SHEET_ID
    ? SpreadsheetApp.openById(SHEET_ID)
    : SpreadsheetApp.getActiveSpreadsheet();
}

function getOrCreateSheet(name) {
  const book = spreadsheet();
  return book.getSheetByName(name) || book.insertSheet(name);
}

function jsonOutput(value) {
  return ContentService
    .createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}

function saveState(state) {
  const sheet = getOrCreateSheet("state");
  sheet.clear();
  sheet.getRange("A1").setValue(JSON.stringify(state));
  sheet.getRange("B1").setValue(new Date());
}

function writeScheduleRows(state) {
  const rows = [["区分", "名前", "チーム", "月", "日付", "時間", "状態", "日別備考", "月メモ"]];
  appendRows(rows, "スタッフ", state.staff || [], state.staffSlots || {}, state.staffMonthMemos || {});
  appendRows(rows, "利用者", state.clients || [], state.clientSlots || {}, state.clientMonthMemos || {});
  const sheet = getOrCreateSheet("入力一覧");
  sheet.clear();
  sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  sheet.setFrozenRows(1);
}

function appendRows(rows, type, people, slotStore, memoStore) {
  people.forEach((person) => {
    const dates = slotStore[person.id] || {};
    Object.keys(dates).sort().forEach((date) => {
      const entry = dates[date] || {};
      const month = date.slice(0, 7);
      const memo = (memoStore[person.id] || {})[month] || "";
      const hours = entry.hours || {};
      Object.keys(hours).sort((a, b) => Number(a) - Number(b)).forEach((hour) => {
        const status = hours[hour] === "ok" ? "○" : "×";
        rows.push([type, person.name, person.team || "未設定", month, date, `${hour}:00-${Number(hour) + 1}:00`, status, entry.memo || "", memo]);
      });
    });
  });
}

function writeClientMarks(state) {
  const labels = { work: "仕事", rest: "休み", outing: "外出", stay: "外泊" };
  const clientsById = {};
  (state.clients || []).forEach((client) => clientsById[client.id] = client);
  const rows = [["利用者", "チーム", "日付", "マーク"]];
  Object.keys(state.clientMarks || {}).forEach((clientId) => {
    const client = clientsById[clientId] || { name: clientId, team: "" };
    Object.keys(state.clientMarks[clientId] || {}).sort().forEach((date) => {
      const mark = state.clientMarks[clientId][date];
      if (mark) rows.push([client.name, client.team || "未設定", date, labels[mark] || mark]);
    });
  });
  const sheet = getOrCreateSheet("利用者マーク");
  sheet.clear();
  sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  sheet.setFrozenRows(1);
}
