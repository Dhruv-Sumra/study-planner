import { formatDateTime, subjectById } from "../utils.js";

const priorityLabel = {
  critical: "!!! Critical",
  high: "!! High",
  medium: "! Medium",
  low: "· Low"
};

export function taskStatus(task) {
  if (task.status === "done") return "done";
  const due = new Date(task.dueDate);
  const now = new Date();
  if (due < now) return "overdue";
  if (due.toDateString() === now.toDateString()) return "due-today";
  return task.status;
}

export function taskColor(status) {
  return {
    overdue: "var(--danger)",
    "due-today": "var(--warning)",
    inprogress: "var(--info)",
    done: "var(--paper-muted)",
    todo: "var(--success)"
  }[status] || "var(--success)";
}

export function createTaskCard(task, state, handlers = {}) {
  const subject = subjectById(state, task.subjectId);
  const status = taskStatus(task);
  const card = document.createElement("article");
  card.className = `task-card ${status}`;
  card.style.setProperty("--status-color", taskColor(status));
  card.innerHTML = `
    <input type="checkbox" ${task.status === "done" ? "checked" : ""} aria-label="Complete ${task.title}" />
    <div>
      <strong></strong>
      <span class="task-meta">${subject.icon} ${subject.name} · ${formatDateTime(task.dueDate)} · ${task.estimatedMinutes}m</span>
    </div>
    <span class="priority-badge">${priorityLabel[task.priority]}</span>
  `;
  card.querySelector("strong").textContent = task.title;
  card.querySelector("input").addEventListener("change", (event) => handlers.toggle?.(task.id, event.currentTarget));
  card.addEventListener("dblclick", () => handlers.remove?.(task.id));
  return card;
}
