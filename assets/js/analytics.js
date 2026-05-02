import { dateKey, emptyNode, subjectById } from "./utils.js";

export function sessionsToday(state) {
  const today = dateKey(new Date());
  return state.sessions.filter((session) => session.date === today);
}

export function minutesToday(state) {
  return sessionsToday(state).reduce((sum, session) => sum + session.durationMinutes, 0);
}

export function minutesThisWeek(state) {
  const start = new Date();
  start.setDate(start.getDate() - 6);
  return state.sessions
    .filter((session) => new Date(session.date) >= new Date(dateKey(start)))
    .reduce((sum, session) => sum + session.durationMinutes, 0);
}

export function renderMiniHeatmap(container, state) {
  container.replaceChildren();
  for (let index = 6; index >= 0; index -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - index);
    container.append(heatCell(state, date));
  }
}

export function renderYearHeatmap(container, state) {
  container.replaceChildren();
  for (let index = 181; index >= 0; index -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - index);
    container.append(heatCell(state, date));
  }
}

export function renderDailyBars(container, state) {
  container.replaceChildren();
  for (let index = 6; index >= 0; index -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - index);
    const key = dateKey(date);
    const minutes = state.sessions.filter((session) => session.date === key).reduce((sum, session) => sum + session.durationMinutes, 0);
    const row = document.createElement("div");
    row.className = "bar-row";
    row.innerHTML = `
      <span>${new Intl.DateTimeFormat("en", { weekday: "short" }).format(date)}</span>
      <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, minutes / 240 * 100)}%"></div></div>
      <strong>${Math.round(minutes / 60 * 10) / 10}h</strong>
    `;
    container.append(row);
  }
}

export function renderSubjectPie(container, state) {
  const totals = state.sessions.reduce((acc, session) => {
    acc[session.subjectId] = (acc[session.subjectId] || 0) + session.durationMinutes;
    return acc;
  }, {});
  const entries = Object.entries(totals);
  if (!entries.length) {
    container.style.background = "var(--bg-overlay)";
    container.innerHTML = "<span>No data yet</span>";
    return;
  }

  const sum = entries.reduce((total, entry) => total + entry[1], 0);
  let start = 0;
  const stops = entries.map(([subjectId, minutes]) => {
    const subject = subjectById(state, subjectId);
    const deg = minutes / sum * 360;
    const stop = `var(${subject.color}) ${start}deg ${start + deg}deg`;
    start += deg;
    return stop;
  });
  container.style.background = `conic-gradient(${stops.join(", ")})`;
  container.innerHTML = `<span>${Math.round(sum / 60 * 10) / 10}h logged</span>`;
}

export function renderSubjectRings(container, state) {
  container.replaceChildren();
  if (!state.subjects.length) {
    container.append(emptyNode());
    return;
  }
  state.subjects.forEach((subject) => {
    const minutes = state.sessions.filter((session) => session.subjectId === subject.id).reduce((sum, session) => sum + session.durationMinutes, 0);
    const progress = Math.min(100, Math.round((minutes / 60) / Math.max(subject.targetHours, 1) * 100));
    const ring = document.createElement("article");
    ring.className = "progress-ring";
    ring.innerHTML = `
      <div class="ring" style="--ring-color:var(${subject.color});--ring-value:${progress * 3.6}deg"><span>${progress}%</span></div>
      <strong>${subject.icon} ${subject.name}</strong>
    `;
    container.append(ring);
  });
}

function heatCell(state, date) {
  const key = dateKey(date);
  const minutes = state.sessions.filter((session) => session.date === key).reduce((sum, session) => sum + session.durationMinutes, 0);
  const cell = document.createElement("span");
  cell.className = "heat-cell";
  cell.title = `${key}: ${minutes} minutes`;
  cell.style.setProperty("--heat", `${Math.max(25, 92 - minutes / 4)}%`);
  return cell;
}
