export function $(selector, root = document) {
  return root.querySelector(selector);
}

export function $all(selector, root = document) {
  return [...root.querySelectorAll(selector)];
}

export function emptyNode() {
  return $("#emptyTemplate").content.cloneNode(true);
}

export function dateKey(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function formatDate(date) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(`${date}T00:00`));
}

export function formatDateTime(value) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

export function formatDay(date) {
  return new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(date);
}

export function subjectById(state, id) {
  return state.subjects.find((subject) => subject.id === id) || state.subjects[0] || { id: "none", name: "General", color: "--accent-primary", icon: "•", targetHours: 1 };
}

export function minutesBetween(start, end) {
  return Math.max(15, Math.round((new Date(end) - new Date(start)) / 60000));
}

export function toast(message) {
  const zone = $("#toastZone");
  const item = document.createElement("div");
  item.className = "toast";
  item.textContent = message;
  zone.append(item);
  setTimeout(() => item.remove(), 2600);
}

export function burstConfetti(target) {
  const rect = target.getBoundingClientRect();
  const colors = ["var(--accent-primary)", "var(--subject-blue)", "var(--subject-green)", "var(--subject-red)"];
  for (let index = 0; index < 12; index += 1) {
    const dot = document.createElement("span");
    dot.className = "confetti-dot";
    dot.style.left = `${rect.left + rect.width / 2}px`;
    dot.style.top = `${rect.top + rect.height / 2}px`;
    dot.style.setProperty("--dx", `${Math.cos(index) * (55 + index * 2)}px`);
    dot.style.setProperty("--dy", `${Math.sin(index) * (55 + index * 2)}px`);
    dot.style.setProperty("--dr", `${index * 45}deg`);
    dot.style.setProperty("--dot-color", colors[index % colors.length]);
    document.body.append(dot);
    setTimeout(() => dot.remove(), 900);
  }
}
