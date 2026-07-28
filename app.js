const STORAGE_KEY = "visit-scheduler-hour-grid-v1";
const weekdays = ["日", "月", "火", "水", "木", "金", "土"];
const hours = Array.from({ length: 12 }, (_, index) => index + 9);
const clientMarkLabels = {
  work: "仕事",
  rest: "休み",
  outing: "外出",
  stay: "外泊"
};
const teamColors = ["#e4569a", "#53a88e", "#8b8edc", "#e08a36", "#b27bd4", "#37a0b4", "#74c947", "#5f6f86"];
const japaneseHolidays = {
  "2026-01-01": "元日",
  "2026-01-12": "成人の日",
  "2026-02-11": "建国記念の日",
  "2026-02-23": "天皇誕生日",
  "2026-03-20": "春分の日",
  "2026-04-29": "昭和の日",
  "2026-05-03": "憲法記念日",
  "2026-05-04": "みどりの日",
  "2026-05-05": "こどもの日",
  "2026-05-06": "振替休日",
  "2026-07-20": "海の日",
  "2026-08-11": "山の日",
  "2026-09-21": "敬老の日",
  "2026-09-22": "国民の休日",
  "2026-09-23": "秋分の日",
  "2026-10-12": "スポーツの日",
  "2026-11-03": "文化の日",
  "2026-11-23": "勤労感謝の日"
};

const sampleState = {
  month: "2026-07",
  selectedDate: "2026-07-03",
  activeStaffId: "new",
  activeClientId: "new",
  adminTeamFilter: "all",
  teams: ["未設定", "宗像", "福岡 木村", "福岡 水本"],
  staff: [
    { id: "yamada", name: "山本", team: "宗像" },
    { id: "koyama", name: "小山", team: "福岡 木村" },
    { id: "nishijima", name: "西島", team: "福岡 水本" },
    { id: "ninomiya", name: "二宮", team: "宗像" }
  ],
  clients: [
    { id: "hanada", name: "花田", team: "宗像" },
    { id: "kogane", name: "小金丸", team: "福岡 木村" },
    { id: "adachi", name: "足立", team: "福岡 水本" },
    { id: "nakashima", name: "中島", team: "宗像" },
    { id: "nakamine", name: "中峯", team: "福岡 木村" },
    { id: "fujita", name: "藤田", team: "福岡 水本" },
    { id: "irie", name: "入江", team: "宗像" }
  ],
  staffSlots: {
    yamada: {
      "2026-07-01": { hours: { 9: "ng", 10: "ng", 11: "ng" }, memo: "" },
      "2026-07-02": { hours: { 9: "ng", 10: "ng", 11: "ng" }, memo: "" },
      "2026-07-03": { hours: { 12: "ng", 13: "ng", 14: "ok", 15: "ok" }, memo: "" }
    },
    nishijima: {
      "2026-07-03": { hours: { 9: "ok", 10: "ok", 11: "ok" }, memo: "" },
      "2026-07-06": { hours: { 9: "ok", 10: "ok" }, memo: "" },
      "2026-07-08": { hours: { 9: "ok" }, memo: "" },
      "2026-07-10": { hours: { 9: "ok" }, memo: "" }
    }
  },
  staffMonthMemos: {
    yamada: {
      "2026-07": "7月前半は午後希望少なめ"
    }
  },
  clientSlots: {
    hanada: {
      "2026-07-05": { hours: { 9: "ng", 10: "ng" }, memo: "" },
      "2026-07-12": { hours: { 9: "ng", 10: "ng" }, memo: "" }
    },
    kogane: {
      "2026-07-03": { hours: { 9: "ok", 10: "ok", 11: "ok" }, memo: "" },
      "2026-07-04": { hours: { 9: "ng", 10: "ng" }, memo: "" },
      "2026-07-05": { hours: { 9: "ng", 10: "ng" }, memo: "" }
    },
    nakashima: {
      "2026-07-04": { hours: { 9: "ng", 10: "ng" }, memo: "" },
      "2026-07-05": { hours: { 9: "ng", 10: "ng" }, memo: "" },
      "2026-07-06": { hours: { 9: "ng", 10: "ng" }, memo: "" }
    }
  },
  clientMarks: {
    hanada: {
      "2026-07-06": "work"
    },
    kogane: {
      "2026-07-08": "outing"
    }
  },
  clientMonthMemos: {
    kogane: {
      "2026-07": "午前中の予定確認が必要"
    }
  }
};

let state = structuredClone(sampleState);
let saveTimer;
let isLoaded = false;

const el = {
  tabs: document.querySelectorAll(".tab"),
  views: document.querySelectorAll(".view"),
  staffSelect: document.querySelector("#staffSelect"),
  staffName: document.querySelector("#staffName"),
  staffTeam: document.querySelector("#staffTeam"),
  staffMonthLabel: document.querySelector("#staffMonthLabel"),
  staffCalendar: document.querySelector("#staffCalendar"),
  staffSelectedDate: document.querySelector("#staffSelectedDate"),
  staffHourSlots: document.querySelector("#staffHourSlots"),
  staffMemo: document.querySelector("#staffMemo"),
  staffMonthMemo: document.querySelector("#staffMonthMemo"),
  clientSelect: document.querySelector("#clientSelect"),
  clientName: document.querySelector("#clientName"),
  clientTeam: document.querySelector("#clientTeam"),
  clientMonthLabel: document.querySelector("#clientMonthLabel"),
  clientCalendar: document.querySelector("#clientCalendar"),
  clientSelectedDate: document.querySelector("#clientSelectedDate"),
  clientHourSlots: document.querySelector("#clientHourSlots"),
  clientMemo: document.querySelector("#clientMemo"),
  clientMonthMemo: document.querySelector("#clientMonthMemo"),
  summaryMonthLabel: document.querySelector("#summaryMonthLabel"),
  summaryTable: document.querySelector("#summaryTable"),
  teamList: document.querySelector("#teamList"),
  assignmentList: document.querySelector("#assignmentList"),
  toast: document.querySelector("#toast")
};

function canUseSharedServer() {
  return ["http:", "https:"].includes(window.location.protocol);
}

function shareToken() {
  const match = window.location.pathname.match(/^\/(?:staff|admin)\/([^/]+)/);
  return match?.[1] || "";
}

function routeRole() {
  const match = window.location.pathname.match(/^\/(staff|admin)\//);
  return match?.[1] || "admin";
}

function stateApiPath() {
  const token = shareToken();
  const role = routeRole();
  return token ? `/api/${role}/${token}/state` : "/api/state";
}

async function load() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) state = normalizeState({ ...structuredClone(sampleState), ...JSON.parse(saved) });
  if (canUseSharedServer()) {
    try {
      const response = await fetch(stateApiPath(), { cache: "no-store" });
      if (response.ok) {
        const remoteState = await response.json();
        if (hasSavedData(remoteState)) {
          state = normalizeState({ ...structuredClone(sampleState), ...remoteState });
        }
      }
    } catch {
      showToast("共有データの読み込みに失敗しました");
    }
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  isLoaded = true;
}

function normalizeState(nextState) {
  if (!nextState.month) nextState.month = sampleState.month;
  if (!nextState.selectedDate) nextState.selectedDate = sampleState.selectedDate;
  if (!Array.isArray(nextState.teams) || nextState.teams.length === 0) nextState.teams = structuredClone(sampleState.teams);
  if (!Array.isArray(nextState.staff) || nextState.staff.length === 0) nextState.staff = structuredClone(sampleState.staff);
  if (!Array.isArray(nextState.clients) || nextState.clients.length === 0) nextState.clients = structuredClone(sampleState.clients);
  nextState.staffSlots ||= {};
  nextState.clientSlots ||= {};
  nextState.staffMonthMemos ||= {};
  nextState.clientMonthMemos ||= {};
  nextState.clientMarks ||= {};
  nextState.adminTeamFilter ||= "all";
  nextState.activeStaffId ||= "new";
  nextState.activeClientId ||= "new";
  nextState._updatedAt ||= new Date().toISOString();
  return nextState;
}

function hasSavedData(nextState) {
  if (!nextState || typeof nextState !== "object") return false;
  if (!nextState.month) return false;
  return ["staff", "clients", "staffSlots", "clientSlots", "staffMonthMemos", "clientMonthMemos", "clientMarks"].some((key) => {
    const value = nextState[key];
    if (Array.isArray(value)) return value.length > 0;
    return value && typeof value === "object" && Object.keys(value).length > 0;
  });
}

function persist() {
  if (!isLoaded) return;
  state._updatedAt = new Date().toISOString();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  if (!canUseSharedServer()) return;
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    fetch(stateApiPath(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state)
    })
      .then((response) => {
        if (!response.ok) showToast("共有保存に失敗しました");
      })
      .catch(() => showToast("共有保存に失敗しました"));
  }, 120);
}

function ym(date = state.selectedDate) {
  return date.slice(0, 7);
}

function monthParts() {
  const [year, month] = state.month.split("-").map(Number);
  return { year, monthIndex: month - 1 };
}

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function localMonthString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function parseLocalDate(dateValue) {
  const [year, month, day] = dateValue.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function monthDates() {
  const { year, monthIndex } = monthParts();
  const first = new Date(year, monthIndex, 1);
  const start = new Date(year, monthIndex, 1 - first.getDay());
  return Array.from({ length: 35 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return localDateString(date);
  });
}

function uid(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function currentStaff() {
  return state.staff.find((person) => person.id === state.activeStaffId);
}

function currentClient() {
  return state.clients.find((client) => client.id === state.activeClientId);
}

function entryStore(type) {
  return type === "staff" ? state.staffSlots : state.clientSlots;
}

function personList(type) {
  return type === "staff" ? state.staff : state.clients;
}

function activeId(type) {
  return type === "staff" ? state.activeStaffId : state.activeClientId;
}

function selectedEntry(type, date = state.selectedDate) {
  return entryStore(type)[activeId(type)]?.[date] || { hours: {}, memo: "" };
}

function getHour(type, date, hour) {
  return selectedEntry(type, date).hours?.[hour] || "";
}

function nextStatus(value) {
  if (!value) return "ok";
  if (value === "ok") return "ng";
  return "";
}

function statusSummary(type, date, personId) {
  const store = entryStore(type);
  const entry = store[personId]?.[date];
  if (!entry) return "empty";
  const values = Object.values(entry.hours || {});
  const hasOk = values.includes("ok");
  const hasNg = values.includes("ng");
  if (hasOk) return type === "staff" ? "work" : "possible";
  if (hasNg) return "off";
  return "empty";
}

function cellMark(status) {
  if (["work", "possible", "match"].includes(status)) return "○";
  if (status === "off") return "×";
  return "";
}

function teamColor(team) {
  if (!team || team === "未設定") return "#c9c0cb";
  const index = state.teams.filter((item) => item !== "未設定").indexOf(team);
  return teamColors[index >= 0 ? index % teamColors.length : teamColors.length - 1];
}

function statusMark(status) {
  if (status === "ok") return "○";
  if (status === "ng") return "×";
  return "";
}

function dateLabel(dateValue) {
  const date = parseLocalDate(dateValue);
  return `${date.getMonth() + 1}月${date.getDate()}日（${weekdays[date.getDay()]}）`;
}

function dayTone(dateValue) {
  const date = parseLocalDate(dateValue);
  if (japaneseHolidays[dateValue]) return " holiday";
  if (date.getDay() === 0) return " sunday";
  if (date.getDay() === 6) return " saturday";
  return "";
}

function isWeekendOrHoliday(dateValue) {
  const date = parseLocalDate(dateValue);
  return date.getDay() === 0 || date.getDay() === 6 || Boolean(japaneseHolidays[dateValue]);
}

function clientMarkForDate(dateValue) {
  if (state.activeClientId === "new") return "";
  const savedMarks = state.clientMarks?.[state.activeClientId] || {};
  if (Object.prototype.hasOwnProperty.call(savedMarks, dateValue)) return savedMarks[dateValue] || "";
  return isWeekendOrHoliday(dateValue) ? "rest" : "";
}

function showToast(text) {
  el.toast.textContent = text;
  el.toast.classList.add("show");
  window.setTimeout(() => el.toast.classList.remove("show"), 1600);
}

function ensurePerson(type) {
  if (type === "staff" && state.activeStaffId === "new") {
    const person = { id: uid("staff"), name: el.staffName.value || "名称未設定", team: el.staffTeam.value };
    state.staff.push(person);
    state.activeStaffId = person.id;
  }
  if (type === "client" && state.activeClientId === "new") {
    const client = { id: uid("client"), name: el.clientName.value || "名称未設定", team: el.clientTeam.value };
    state.clients.push(client);
    state.activeClientId = client.id;
  }
}

function setHour(type, hour, value) {
  ensurePerson(type);
  const store = entryStore(type);
  const id = activeId(type);
  store[id] ||= {};
  store[id][state.selectedDate] ||= { hours: {}, memo: "" };
  if (value) store[id][state.selectedDate].hours[hour] = value;
  else delete store[id][state.selectedDate].hours[hour];
  persist();
  render();
}

function setWholeDay(type, value) {
  ensurePerson(type);
  const store = entryStore(type);
  const id = activeId(type);
  store[id] ||= {};
  store[id][state.selectedDate] ||= { hours: {}, memo: "" };
  if (value === "clear") {
    store[id][state.selectedDate].hours = {};
  } else {
    store[id][state.selectedDate].hours = Object.fromEntries(hours.map((hour) => [hour, value]));
  }
  persist();
  render();
}

function setClientMark(value) {
  ensurePerson("client");
  state.clientMarks ||= {};
  state.clientMarks[state.activeClientId] ||= {};
  if (value === "clear") {
    if (isWeekendOrHoliday(state.selectedDate)) state.clientMarks[state.activeClientId][state.selectedDate] = "";
    else delete state.clientMarks[state.activeClientId][state.selectedDate];
  } else {
    state.clientMarks[state.activeClientId][state.selectedDate] = value;
  }
  persist();
  render();
}

function updateMonth(direction) {
  const { year, monthIndex } = monthParts();
  const next = new Date(year, monthIndex + direction, 1);
  state.month = localMonthString(next);
  state.selectedDate = `${state.month}-01`;
  persist();
  render();
}

function updateSelectedDateByDays(direction) {
  const next = parseLocalDate(state.selectedDate);
  next.setDate(next.getDate() + direction);
  state.selectedDate = localDateString(next);
  state.month = ym(state.selectedDate);
  persist();
  render();
}

function renderSelects() {
  el.staffSelect.innerHTML = `<option value="new">＋ 新規に入力する</option>${state.staff
    .map((person) => `<option value="${person.id}">${person.name}</option>`)
    .join("")}`;
  el.clientSelect.innerHTML = `<option value="new">＋ 新規に入力する</option>${state.clients
    .map((client) => `<option value="${client.id}">${client.name}</option>`)
    .join("")}`;
  el.staffSelect.value = state.activeStaffId;
  el.clientSelect.value = state.activeClientId;
  const teamOptions = state.teams.map((team) => `<option value="${team}">${team}</option>`).join("");
  el.staffTeam.innerHTML = teamOptions;
  el.clientTeam.innerHTML = teamOptions;
  el.staffName.value = currentStaff()?.name || "";
  el.clientName.value = currentClient()?.name || "";
  el.staffTeam.value = currentStaff()?.team || "未設定";
  el.clientTeam.value = currentClient()?.team || "未設定";
}

function renderCalendars() {
  const label = `${Number(state.month.slice(0, 4))}年${Number(state.month.slice(5, 7))}月`;
  el.staffMonthLabel.textContent = label;
  el.clientMonthLabel.textContent = label;
  el.summaryMonthLabel.textContent = label;
  renderCalendar("staff", el.staffCalendar);
  renderCalendar("client", el.clientCalendar);
}

function renderCalendar(type, target) {
  target.innerHTML = monthDates().map((date) => {
    const day = Number(date.slice(8, 10));
    const outside = ym(date) !== state.month ? "outside" : "";
    const selected = date === state.selectedDate ? "selected" : "";
    const id = activeId(type);
    const status = id === "new" ? "empty" : statusSummary(type, date, id);
    const tone = dayTone(date);
    const holidayName = japaneseHolidays[date] ? ` ${japaneseHolidays[date]}` : "";
    const clientMark = type === "client" ? clientMarkForDate(date) : "";
    const markHtml = clientMark ? `<span class="client-day-mark ${clientMark}">${clientMarkLabels[clientMark]}</span>` : "";
    return `
      <button class="day-cell ${outside} ${selected}${tone}" type="button" data-date="${date}" data-calendar="${type}" title="${date}${holidayName}">
        <strong>${day}</strong>
        <i class="dot ${status}"></i>
        ${markHtml}
      </button>
    `;
  }).join("");
}

function renderHours() {
  el.staffSelectedDate.textContent = dateLabel(state.selectedDate);
  el.clientSelectedDate.textContent = dateLabel(state.selectedDate);
  el.staffHourSlots.innerHTML = renderHourSlots("staff");
  el.clientHourSlots.innerHTML = renderHourSlots("client");
  el.staffMemo.value = selectedEntry("staff").memo || "";
  el.clientMemo.value = selectedEntry("client").memo || "";
  el.staffMonthMemo.value = monthMemoValue("staff");
  el.clientMonthMemo.value = monthMemoValue("client");
}

function monthMemoValue(type) {
  const id = activeId(type);
  if (id === "new") return "";
  const memoStoreName = type === "staff" ? "staffMonthMemos" : "clientMonthMemos";
  state[memoStoreName] ||= {};
  state[memoStoreName][id] ||= {};
  const memos = state[memoStoreName][id];
  if (Object.prototype.hasOwnProperty.call(memos, state.month)) return memos[state.month];
  const previousMonth = Object.keys(memos)
    .filter((month) => month < state.month)
    .sort()
    .pop();
  if (!previousMonth) return "";
  memos[state.month] = memos[previousMonth];
  persist();
  return memos[state.month];
}

function renderHourSlots(type) {
  return hours.map((hour) => {
    const value = activeId(type) === "new" ? "" : getHour(type, state.selectedDate, hour);
    return `
      <div class="hour-slot">
        <span>${hour}</span>
        <button class="${value}" type="button" data-hour-type="${type}" data-hour="${hour}" title="${hour}:00-${hour + 1}:00">${statusMark(value)}</button>
      </div>
    `;
  }).join("");
}

function hasStaffOk(date, hour) {
  return state.staff.some((person) => state.staffSlots[person.id]?.[date]?.hours?.[hour] === "ok");
}

function hasClientOk(clientId, date, hour) {
  return state.clientSlots[clientId]?.[date]?.hours?.[hour] === "ok";
}

function peopleNames(people) {
  return people.map((person) => person.name).join("、");
}

function availabilityCandidatesForDate(date, staffList, clientList) {
  return hours.map((hour) => {
    const staff = staffList.filter((person) => state.staffSlots[person.id]?.[date]?.hours?.[hour] === "ok");
    const clients = clientList.filter((client) => state.clientSlots[client.id]?.[date]?.hours?.[hour] === "ok");
    return { date, hour, staff, clients };
  }).filter((slot) => slot.staff.length > 0 && slot.clients.length > 0);
}

function renderCandidatePickup(staffForView, clientsForView) {
  const candidates = availabilityCandidatesForDate(state.selectedDate, staffForView, clientsForView);
  const dates = monthDates().filter((date) => ym(date) === state.month);
  const monthCandidates = dates.flatMap((date) => availabilityCandidatesForDate(date, staffForView, clientsForView));
  const selectedRows = candidates.map((slot) => `
    <div class="candidate-row">
      <div class="candidate-time">${slot.hour}:00-${slot.hour + 1}:00</div>
      <div>
        <strong>利用者</strong>
        <span>${peopleNames(slot.clients)}</span>
      </div>
      <div>
        <strong>スタッフ</strong>
        <span>${peopleNames(slot.staff)}</span>
      </div>
    </div>
  `).join("");
  const monthRows = monthCandidates.map((slot) => `
    <button class="candidate-mini-row" type="button" data-match-date="${slot.date}">
      <span>${dateLabel(slot.date)}</span>
      <strong>${slot.hour}:00-${slot.hour + 1}:00</strong>
      <small>利用者 ${slot.clients.length}名 / スタッフ ${slot.staff.length}名</small>
    </button>
  `).join("");

  return `
    <section class="candidate-section">
      <div class="candidate-head">
        <div>
          <h3>訪問候補ピックアップ</h3>
          <p>勤務可のスタッフと訪問OKの利用者が同じ時間にいる枠を自動表示します。</p>
        </div>
        <div class="candidate-date-control">
          <button class="icon-button" type="button" data-match-day="-1" title="前日">‹</button>
          <input id="candidateDate" type="date" value="${state.selectedDate}" />
          <button class="icon-button" type="button" data-match-day="1" title="翌日">›</button>
        </div>
      </div>
      <div class="candidate-grid">
        <div class="candidate-card">
          <h4>${dateLabel(state.selectedDate)}の候補</h4>
          <div class="candidate-list">
            ${selectedRows || `<div class="candidate-empty">この日の候補はありません</div>`}
          </div>
        </div>
        <div class="candidate-card">
          <h4>${Number(state.month.slice(5, 7))}月の候補一覧 <small>(${monthCandidates.length}枠)</small></h4>
          <div class="candidate-mini-list">
            ${monthRows || `<div class="candidate-empty">今月の候補はありません</div>`}
          </div>
        </div>
      </div>
    </section>
  `;
}

function renderSummary() {
  const dates = monthDates().filter((date) => ym(date) === state.month);
  const visibleTeams = state.teams.filter((team) => team !== "未設定");
  if (state.adminTeamFilter === "未設定" || (state.adminTeamFilter !== "all" && !visibleTeams.includes(state.adminTeamFilter))) {
    state.adminTeamFilter = "all";
  }
  const teamTabs = ["all", ...visibleTeams].map((team) => {
    const label = team === "all" ? "全体" : team;
    return `<button class="${state.adminTeamFilter === team ? "active" : ""}" type="button" data-admin-team="${team}">${label}</button>`;
  }).join("");
  const staffForView = state.adminTeamFilter === "all"
    ? state.staff
    : state.staff.filter((person) => person.team === state.adminTeamFilter);
  const clientsForView = state.adminTeamFilter === "all"
    ? state.clients
    : state.clients.filter((client) => client.team === state.adminTeamFilter);
  const header = dates.map((date) => {
    const d = parseLocalDate(date);
    const tone = dayTone(date);
    const holidayName = japaneseHolidays[date] ? ` title="${japaneseHolidays[date]}"` : "";
    return `<div class="heat-day${tone}"${holidayName}><strong>${d.getDate()}</strong><span>${weekdays[d.getDay()]}</span></div>`;
  }).join("");

  const staffRows = staffForView.map((person) => {
    const cells = dates.map((date) => {
      const status = statusSummary("staff", date, person.id);
      const tone = dayTone(date);
      return `<button class="heat-cell ${status}${tone}" type="button" title="${person.name} ${date}">${cellMark(status)}</button>`;
    }).join("");
    return `
      <div class="heat-row">
        <button class="heat-name heat-name-button" type="button" data-open-input="staff" data-person-id="${person.id}">
          <span class="person-dot" style="--team-dot:${teamColor(person.team)}"></span>${person.name}
        </button>
        <div class="heat-cells">${cells}</div>
      </div>
    `;
  }).join("");

  const clientRows = clientsForView.map((client) => {
    const cells = dates.map((date) => {
      const status = statusSummary("client", date, client.id);
      const hasMatch = hours.some((hour) => hasStaffOk(date, hour) && hasClientOk(client.id, date, hour));
      const cls = hasMatch ? "match" : status;
      const label = cellMark(cls);
      const tone = dayTone(date);
      return `<button class="heat-cell ${cls}${tone}" type="button" title="${client.name} ${date}">${label}</button>`;
    }).join("");
    return `
      <div class="heat-row">
        <button class="heat-name heat-name-button" type="button" data-open-input="client" data-person-id="${client.id}">
          <span class="person-dot" style="--team-dot:${teamColor(client.team)}"></span>${client.name}
        </button>
        <div class="heat-cells">${cells}</div>
      </div>
    `;
  }).join("");

  el.summaryTable.innerHTML = `
    <div class="admin-team-tabs" aria-label="チーム別表示">
      ${teamTabs}
    </div>
    ${renderCandidatePickup(staffForView, clientsForView)}
    <section class="heat-section">
      <h3>スタッフ 勤務希望一覧 <small>（${staffForView.length}名）</small></h3>
      <div class="heat-table">
        <div class="heat-head"><div class="heat-name">氏名</div><div class="heat-cells">${header}</div></div>
        ${staffRows || `<div class="empty-team">このチームのスタッフはいません</div>`}
      </div>
      <div class="heat-legend">
        <span><i class="dot empty"></i>未入力</span>
        <span><i class="dot work"></i>勤務可</span>
        <span><i class="dot off"></i>勤務不可</span>
      </div>
    </section>
    <section class="heat-section">
      <h3>利用者 訪問希望一覧 <small>（${clientsForView.length}名）</small></h3>
      <div class="heat-table">
        <div class="heat-head"><div class="heat-name">氏名</div><div class="heat-cells">${header}</div></div>
        ${clientRows || `<div class="empty-team">このチームの利用者はいません</div>`}
      </div>
      <div class="heat-legend">
        <span><i class="dot empty"></i>未入力</span>
        <span><i class="dot possible"></i>訪問OK</span>
        <span><i class="dot off"></i>訪問NG</span>
        <span><i class="dot match"></i>訪問できる枠あり</span>
      </div>
    </section>
  `;
}

function renderSettings() {
  el.teamList.innerHTML = state.teams.map((team, index) => `
    <div class="team-edit-row">
      <input type="text" value="${team}" data-team-index="${index}" ${team === "未設定" ? "disabled" : ""} />
      <button type="button" data-move-team="${index}" data-direction="-1" ${index === 0 ? "disabled" : ""}>上へ</button>
      <button type="button" data-move-team="${index}" data-direction="1" ${index === state.teams.length - 1 ? "disabled" : ""}>下へ</button>
      <button type="button" data-delete-team="${team}" ${team === "未設定" ? "disabled" : ""}>削除</button>
    </div>
  `).join("");
  const teamOptions = state.teams.map((team) => `<option value="${team}">${team}</option>`).join("");
  const staffRows = state.staff.map((person, index) => renderAssignmentRow("staff", person, index, teamOptions, state.staff.length)).join("");
  const clientRows = state.clients.map((client, index) => renderAssignmentRow("client", client, index, teamOptions, state.clients.length)).join("");
  el.assignmentList.innerHTML = `
    <div class="member-column">
      <h3>スタッフ</h3>
      ${staffRows}
    </div>
    <div class="member-column">
      <h3>利用者</h3>
      ${clientRows}
    </div>
  `;
  el.assignmentList.querySelectorAll("select").forEach((select) => {
    const list = select.dataset.personType === "staff" ? state.staff : state.clients;
    select.value = list.find((item) => item.id === select.dataset.personId)?.team || "未設定";
  });
}

function renderAssignmentRow(type, person, index, teamOptions, length) {
  return `
    <div class="assignment-row">
      <label class="person-edit">
        氏名
        <input type="text" value="${person.name}" data-person-name-type="${type}" data-person-id="${person.id}" />
      </label>
      <label class="person-team">
        所属
        <select data-person-type="${type}" data-person-id="${person.id}">${teamOptions}</select>
      </label>
      <div class="order-buttons">
        <button type="button" data-move-type="${type}" data-move-index="${index}" data-direction="-1" ${index === 0 ? "disabled" : ""}>上へ</button>
        <button type="button" data-move-type="${type}" data-move-index="${index}" data-direction="1" ${index === length - 1 ? "disabled" : ""}>下へ</button>
        <button class="delete-button" type="button" data-delete-person="${type}" data-person-id="${person.id}">削除</button>
      </div>
    </div>
  `;
}

function render() {
  renderSelects();
  renderCalendars();
  renderHours();
  renderSummary();
  renderSettings();
}

function activateView(view) {
  const role = routeRole();
  if (role === "staff" && !["staff", "client"].includes(view)) view = "staff";
  el.tabs.forEach((item) => item.classList.toggle("active", item.dataset.view === view));
  el.views.forEach((section) => section.classList.toggle("active", section.id === `${view}View`));
  document.body.classList.toggle("staff-mode", view === "staff");
  document.body.classList.toggle("client-mode", view === "client");
}

function applyRoleView() {
  const role = routeRole();
  if (role === "staff") {
    el.tabs.forEach((tab) => {
      tab.hidden = !["staff", "client"].includes(tab.dataset.view);
    });
  }
}

function syncPersonInput(type) {
  ensurePerson(type);
  const person = type === "staff" ? currentStaff() : currentClient();
  person.name = type === "staff" ? el.staffName.value || person.name : el.clientName.value || person.name;
  person.team = type === "staff" ? el.staffTeam.value : el.clientTeam.value;
  const store = entryStore(type);
  store[person.id] ||= {};
  store[person.id][state.selectedDate] ||= { hours: {}, memo: "" };
  store[person.id][state.selectedDate].memo = type === "staff" ? el.staffMemo.value : el.clientMemo.value;
  const memoStoreName = type === "staff" ? "staffMonthMemos" : "clientMonthMemos";
  const monthMemoText = type === "staff" ? el.staffMonthMemo.value : el.clientMonthMemo.value;
  state[memoStoreName] ||= {};
  state[memoStoreName][person.id] ||= {};
  state[memoStoreName][person.id][state.month] = monthMemoText;
  persist();
}

function exportCsv() {
  const rows = [["区分", "名前", "日付", "時間", "状態", "チーム", "日別備考", "月メモ"]];
  [
    ["スタッフ", state.staff, state.staffSlots, state.staffMonthMemos],
    ["利用者", state.clients, state.clientSlots, state.clientMonthMemos]
  ].forEach(([label, people, store, monthMemoStore]) => {
    people.forEach((person) => {
      Object.entries(store[person.id] || {}).forEach(([date, entry]) => {
        if (ym(date) !== state.month) return;
        hours.forEach((hour) => {
          const status = entry.hours?.[hour];
          if (status) {
            rows.push([label, person.name, date, `${hour}:00-${hour + 1}:00`, status === "ok" ? "○" : "×", person.team, entry.memo || "", monthMemoStore?.[person.id]?.[state.month] || ""]);
          }
        });
      });
    });
  });
  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `schedule-${state.month}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function bind() {
  el.tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activateView(tab.dataset.view);
    });
  });
  el.summaryTable.addEventListener("click", (event) => {
    const teamButton = event.target.closest("[data-admin-team]");
    if (teamButton) {
      state.adminTeamFilter = teamButton.dataset.adminTeam;
      persist();
      render();
      return;
    }
    const dayButton = event.target.closest("[data-match-day]");
    if (dayButton) {
      updateSelectedDateByDays(Number(dayButton.dataset.matchDay));
      return;
    }
    const matchDateButton = event.target.closest("[data-match-date]");
    if (matchDateButton) {
      state.selectedDate = matchDateButton.dataset.matchDate;
      state.month = ym(state.selectedDate);
      persist();
      render();
      return;
    }
    const button = event.target.closest("[data-open-input]");
    if (!button) return;
    if (button.dataset.openInput === "staff") {
      state.activeStaffId = button.dataset.personId;
      activateView("staff");
    } else {
      state.activeClientId = button.dataset.personId;
      activateView("client");
    }
    persist();
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  el.summaryTable.addEventListener("change", (event) => {
    if (event.target.id !== "candidateDate") return;
    state.selectedDate = event.target.value;
    state.month = ym(state.selectedDate);
    persist();
    render();
  });
  document.querySelector("#prevMonthStaff").addEventListener("click", () => updateMonth(-1));
  document.querySelector("#nextMonthStaff").addEventListener("click", () => updateMonth(1));
  document.querySelector("#prevMonthClient").addEventListener("click", () => updateMonth(-1));
  document.querySelector("#nextMonthClient").addEventListener("click", () => updateMonth(1));
  document.querySelector("#prevMonthSummary").addEventListener("click", () => updateMonth(-1));
  document.querySelector("#nextMonthSummary").addEventListener("click", () => updateMonth(1));
  document.querySelectorAll(".calendar").forEach((calendar) => {
    calendar.addEventListener("click", (event) => {
      const cell = event.target.closest(".day-cell");
      if (!cell) return;
      state.selectedDate = cell.dataset.date;
      if (ym(state.selectedDate) !== state.month) state.month = ym(state.selectedDate);
      persist();
      render();
    });
  });
  document.addEventListener("click", (event) => {
    const hourButton = event.target.closest("[data-hour-type]");
    if (hourButton) {
      const type = hourButton.dataset.hourType;
      const hour = hourButton.dataset.hour;
      setHour(type, hour, nextStatus(getHour(type, state.selectedDate, hour)));
    }
  });
  document.querySelectorAll("[data-staff-day]").forEach((button) => {
    button.addEventListener("click", () => setWholeDay("staff", button.dataset.staffDay));
  });
  document.querySelectorAll("[data-client-day]").forEach((button) => {
    button.addEventListener("click", () => setWholeDay("client", button.dataset.clientDay));
  });
  document.querySelectorAll("[data-client-mark]").forEach((button) => {
    button.addEventListener("click", () => setClientMark(button.dataset.clientMark));
  });
  el.staffSelect.addEventListener("change", (event) => {
    state.activeStaffId = event.target.value;
    persist();
    render();
  });
  el.clientSelect.addEventListener("change", (event) => {
    state.activeClientId = event.target.value;
    persist();
    render();
  });
  [el.staffName, el.staffTeam, el.staffMemo, el.staffMonthMemo].forEach((input) => {
    input.addEventListener("input", () => syncPersonInput("staff"));
    input.addEventListener("change", () => {
      syncPersonInput("staff");
      renderSelects();
    });
  });
  [el.clientName, el.clientTeam, el.clientMemo, el.clientMonthMemo].forEach((input) => {
    input.addEventListener("input", () => syncPersonInput("client"));
    input.addEventListener("change", () => {
      syncPersonInput("client");
      renderSelects();
    });
  });
  document.querySelector("#exportCsv").addEventListener("click", exportCsv);
  document.querySelector("#printPage").addEventListener("click", () => window.print());
  document.querySelector("#addTeam").addEventListener("click", () => {
    const input = document.querySelector("#newTeam");
    if (input.value && !state.teams.includes(input.value)) state.teams.push(input.value);
    input.value = "";
    persist();
    render();
  });
  el.teamList.addEventListener("change", (event) => {
    const input = event.target.closest("[data-team-index]");
    if (!input) return;
    const index = Number(input.dataset.teamIndex);
    const oldName = state.teams[index];
    const newName = input.value.trim() || oldName;
    if (oldName === "未設定") return;
    if (newName !== oldName && state.teams.includes(newName)) {
      input.value = oldName;
      showToast("同じチーム名があります");
      return;
    }
    state.teams[index] = newName;
    [...state.staff, ...state.clients].forEach((person) => {
      if (person.team === oldName) person.team = newName;
    });
    persist();
    render();
  });
  el.teamList.addEventListener("click", (event) => {
    const moveButton = event.target.closest("[data-move-team]");
    if (moveButton) {
      const from = Number(moveButton.dataset.moveTeam);
      const to = from + Number(moveButton.dataset.direction);
      if (to < 0 || to >= state.teams.length) return;
      const [team] = state.teams.splice(from, 1);
      state.teams.splice(to, 0, team);
      persist();
      render();
      return;
    }
    const button = event.target.closest("[data-delete-team]");
    if (!button) return;
    const team = button.dataset.deleteTeam;
    if (team === "未設定") return;
    if (!confirm(`${team}を削除しますか？所属している人は未設定になります。`)) return;
    state.teams = state.teams.filter((item) => item !== team);
    if (state.adminTeamFilter === team) state.adminTeamFilter = "all";
    [...state.staff, ...state.clients].forEach((person) => {
      if (person.team === team) person.team = "未設定";
    });
    persist();
    render();
  });
  el.assignmentList.addEventListener("change", (event) => {
    const nameInput = event.target.closest("[data-person-name-type]");
    if (nameInput) {
      const list = nameInput.dataset.personNameType === "staff" ? state.staff : state.clients;
      const item = list.find((entry) => entry.id === nameInput.dataset.personId);
      item.name = nameInput.value.trim() || item.name;
      persist();
      render();
      return;
    }
    const select = event.target.closest("select");
    if (!select) return;
    const list = select.dataset.personType === "staff" ? state.staff : state.clients;
    const item = list.find((entry) => entry.id === select.dataset.personId);
    item.team = select.value;
    persist();
  });
  el.assignmentList.addEventListener("click", (event) => {
    const deleteButton = event.target.closest("[data-delete-person]");
    if (deleteButton) {
      const type = deleteButton.dataset.deletePerson;
      const list = type === "staff" ? state.staff : state.clients;
      const store = type === "staff" ? state.staffSlots : state.clientSlots;
      const id = deleteButton.dataset.personId;
      const item = list.find((entry) => entry.id === id);
      if (!item) return;
      if (!confirm(`${item.name}を削除しますか？入力済みの予定も削除されます。`)) return;
      if (type === "staff") {
        state.staff = state.staff.filter((entry) => entry.id !== id);
        delete state.staffSlots[id];
        delete state.staffMonthMemos?.[id];
        if (state.activeStaffId === id) state.activeStaffId = "new";
      } else {
        state.clients = state.clients.filter((entry) => entry.id !== id);
        delete state.clientSlots[id];
        delete state.clientMonthMemos?.[id];
        delete state.clientMarks?.[id];
        if (state.activeClientId === id) state.activeClientId = "new";
      }
      delete store[id];
      persist();
      render();
      return;
    }
    const button = event.target.closest("[data-move-type]");
    if (!button) return;
    const list = button.dataset.moveType === "staff" ? state.staff : state.clients;
    const from = Number(button.dataset.moveIndex);
    const to = from + Number(button.dataset.direction);
    if (to < 0 || to >= list.length) return;
    const [item] = list.splice(from, 1);
    list.splice(to, 0, item);
    persist();
    render();
  });
  document.querySelector("#resetSample").addEventListener("click", () => {
    state = structuredClone(sampleState);
    persist();
    render();
  });
}

async function start() {
  await load();
  bind();
  applyRoleView();
  const role = routeRole();
  activateView(role === "admin" ? "summary" : "staff");
  render();
}

start();
