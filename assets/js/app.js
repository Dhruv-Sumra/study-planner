import { initRouter, navigate } from "./router.js";
import { addPlannerEvent, moveEventToDate } from "./planner.js";
import { createTimer } from "./timer.js";
import { addXp, currentLevelInfo, exportState, importState, loadState, nowLocalInput, resetState, saveState, todayISO, uid, XP_REWARDS } from "./store.js";
import { $, $all, burstConfetti, dateKey, emptyNode, formatDate, formatDateTime, subjectById, toast } from "./utils.js";
import { renderSidebar } from "./components/sidebar.js";
import { createTaskCard, taskStatus } from "./components/taskCard.js";
import { renderPlannerGrid } from "./components/calendar.js";
import { minutesThisWeek, minutesToday, renderDailyBars, renderMiniHeatmap, renderSubjectPie, renderSubjectRings, renderYearHeatmap, sessionsToday } from "./analytics.js";

let state = loadState();
let activeRoute = "dashboard";
const timer = createTimer({ getState: () => state, save, render });

const quotes = [
  "The best plan is the one you can repeat tomorrow.",
  "A page a day still becomes a library.",
  "Protect the first hour, and the rest of the day behaves better.",
  "Clarity turns effort into momentum.",
  "Review is where learning becomes yours."
];

function save() {
  saveState(state);
}

function applyPreferences() {
  const theme = state.user.preferences.theme === "auto"
    ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark")
    : state.user.preferences.theme;
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.accent = state.user.preferences.accent;
  document.documentElement.dataset.font = state.user.preferences.fontScale;
}

function renderRoute(route) {
  activeRoute = route;
  $all(".view").forEach((view) => view.classList.toggle("active", view.id === `${route}View`));
  $all(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.route === route));
  $("#pageTitle").textContent = $(`#${route}View`)?.dataset.title || "Dashboard";
  render();
}

function hydrateSubjectSelects() {
  const selects = ["#eventSubject", "#taskSubject", "#focusSubject", "#noteSubject"];
  selects.forEach((selector) => {
    const select = $(selector);
    const value = select.value;
    select.replaceChildren();
    state.subjects.forEach((subject) => {
      const option = document.createElement("option");
      option.value = subject.id;
      option.textContent = `${subject.icon} ${subject.name}`;
      select.append(option);
    });
    if (value) select.value = value;
  });
}

function renderDashboard() {
  const today = todayISO();
  const doneToday = state.tasks.filter((task) => task.status === "done" && task.completedAt?.slice(0, 10) === today).length;
  const deadlines = state.tasks.filter((task) => {
    const due = new Date(task.dueDate);
    const diff = (due - new Date()) / 86400000;
    return task.status !== "done" && diff >= 0 && diff <= 7;
  });

  $("#dailyQuote").textContent = quotes[new Date().getDate() % quotes.length];
  $("#todayHours").textContent = `${Math.round(minutesToday(state) / 60 * 10) / 10}h`;
  $("#streakCount").textContent = state.user.streak;
  $("#tasksDoneToday").textContent = doneToday;
  $("#focusSessionsToday").textContent = sessionsToday(state).length;
  $("#activeTaskCount").textContent = state.tasks.filter((task) => task.status !== "done").length;
  $("#deadlineCount").textContent = deadlines.length;
  $("#weeklyMinutes").textContent = minutesThisWeek(state);

  renderTaskCollection($("#urgentTasks"), state.tasks.filter((task) => task.status !== "done").slice(0, 3));
  renderMiniHeatmap($("#miniHeatmap"), state);
  renderSubjectRings($("#subjectRings"), state);
  renderDeadlines(deadlines.slice(0, 5));
}

function renderTaskCollection(container, tasks) {
  container.replaceChildren();
  if (!tasks.length) {
    container.append(emptyNode());
    return;
  }
  tasks.forEach((task) => container.append(createTaskCard(task, state, { toggle: toggleTask, remove: removeTask })));
}

function renderTasks() {
  const query = $("#globalSearch").value.trim().toLowerCase();
  const tasks = state.tasks
    .filter((task) => state.ui.taskFilter === "all" || task.status === state.ui.taskFilter)
    .filter((task) => !query || `${task.title} ${subjectById(state, task.subjectId).name}`.toLowerCase().includes(query))
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  renderTaskCollection($("#taskList"), tasks);
}

function renderDeadlines(tasks) {
  const list = $("#deadlineList");
  list.replaceChildren();
  if (!tasks.length) {
    list.append(emptyNode());
    return;
  }
  tasks.forEach((task) => {
    const item = document.createElement("article");
    item.className = "deadline-item";
    item.innerHTML = `<strong></strong><span>${formatDateTime(task.dueDate)} · ${subjectById(state, task.subjectId).name}</span>`;
    item.querySelector("strong").textContent = task.title;
    list.append(item);
  });
}

function renderSubjects() {
  const grid = $("#subjectGrid");
  grid.replaceChildren();
  state.subjects.forEach((subject) => {
    const minutes = state.sessions.filter((session) => session.subjectId === subject.id).reduce((sum, session) => sum + session.durationMinutes, 0);
    const card = document.createElement("article");
    card.className = "subject-card";
    card.style.setProperty("--subject-color", `var(${subject.color})`);
    card.innerHTML = `
      <strong>${subject.icon} ${subject.name}</strong>
      <span class="task-meta">${Math.round(minutes / 60 * 10) / 10}h studied · ${subject.targetHours}h weekly target</span>
      <div class="progress-track"><span style="width:${Math.min(100, (minutes / 60) / subject.targetHours * 100)}%"></span></div>
    `;
    grid.append(card);
  });
}

function renderPlanner() {
  renderPlannerGrid($("#plannerGrid"), state, (eventId, date) => {
    moveEventToDate(state, eventId, date);
    save();
    renderPlanner();
  });
}

function renderSessions() {
  const list = $("#sessionList");
  list.replaceChildren();
  const sessions = sessionsToday(state);
  if (!sessions.length) {
    list.append(emptyNode());
    return;
  }
  sessions.forEach((session) => {
    const item = document.createElement("article");
    item.className = "session-item";
    item.innerHTML = `<strong>${subjectById(state, session.subjectId).name}</strong><span>${session.durationMinutes}m · +${session.xpEarned} XP · ${session.type}</span>`;
    list.append(item);
  });
}

function renderAnalytics() {
  renderYearHeatmap($("#yearHeatmap"), state);
  renderDailyBars($("#dailyBars"), state);
  renderSubjectPie($("#subjectPie"), state);
}

function renderGoals() {
  const list = $("#goalList");
  list.replaceChildren();
  if (!state.goals.length) {
    list.append(emptyNode());
    return;
  }
  state.goals.forEach((goal) => {
    const card = document.createElement("article");
    card.className = "goal-card";
    card.innerHTML = `
      <strong>${goal.title}</strong>
      <span class="task-meta">Target ${formatDate(goal.targetDate)} · ${goal.progress}% complete</span>
      <div class="progress-track"><span style="width:${goal.progress}%"></span></div>
    `;
    list.append(card);
  });
}

function renderNotes() {
  const list = $("#noteList");
  list.replaceChildren();
  if (!state.notes.length) {
    list.append(emptyNode());
    return;
  }
  state.notes.forEach((note) => {
    const card = document.createElement("article");
    card.className = "note-card";
    card.innerHTML = `<strong></strong><span class="task-meta">${subjectById(state, note.subjectId).name}</span><p></p>`;
    card.querySelector("strong").textContent = note.title;
    card.querySelector("p").textContent = note.body;
    list.append(card);
  });
}

function renderSettings() {
  $("#userName").value = state.user.name;
  $("#userAvatar").value = state.user.avatar;
  $("#themeSelect").value = state.user.preferences.theme;
  $("#accentSelect").value = state.user.preferences.accent;
  $("#fontScale").value = state.user.preferences.fontScale;
  $("#dailyGoal").value = state.user.preferences.dailyGoal;
  $("#soundType").value = state.user.preferences.soundType;
}

function render() {
  applyPreferences();
  hydrateSubjectSelects();
  renderSidebar(state);
  $("#currentDate").textContent = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date());
  renderDashboard();
  renderTasks();
  renderSubjects();
  renderPlanner();
  renderSessions();
  renderAnalytics();
  renderGoals();
  renderNotes();
  renderSettings();
  timer.renderTimer();
  if (window.lucide) window.lucide.createIcons();
}

function toggleTask(id, target) {
  const task = state.tasks.find((entry) => entry.id === id);
  if (!task) return;
  const wasDone = task.status === "done";
  task.status = wasDone ? "todo" : "done";
  task.completedAt = wasDone ? "" : new Date().toISOString();
  if (!wasDone) {
    addXp(state, XP_REWARDS.taskComplete);
    burstConfetti(target);
    toast(`+${XP_REWARDS.taskComplete} XP task complete`);
  }
  save();
  render();
}

function removeTask(id) {
  state.tasks = state.tasks.filter((task) => task.id !== id);
  save();
  render();
}

function bindEvents() {
  document.addEventListener("click", (event) => {
    const routeButton = event.target.closest("[data-route-button]");
    if (routeButton) navigate(routeButton.dataset.routeButton);
  });

  $("#globalSearch").addEventListener("input", renderTasks);

  $("#themeToggle").addEventListener("click", () => {
    state.user.preferences.theme = state.user.preferences.theme === "dark" ? "light" : "dark";
    save();
    render();
  });

  $("#quickAddButton").addEventListener("click", () => $("#quickAddModal").showModal());
  $("#quickTaskSave").addEventListener("click", () => {
    const title = $("#quickTaskTitle").value.trim();
    if (!title) return;
    state.tasks.push(newTask({ title }));
    $("#quickTaskTitle").value = "";
    $("#quickAddModal").close();
    save();
    render();
  });

  $("#taskForm").addEventListener("submit", (event) => {
    event.preventDefault();
    state.tasks.push(newTask({
      title: $("#taskTitle").value,
      subjectId: $("#taskSubject").value,
      dueDate: $("#taskDue").value,
      priority: $("#taskPriority").value,
      estimatedMinutes: Number($("#taskMinutes").value)
    }));
    event.target.reset();
    $("#taskDue").value = nowLocalInput();
    $("#taskMinutes").value = 45;
    save();
    render();
  });

  $("#taskFilter").addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    state.ui.taskFilter = button.dataset.filter;
    $all("#taskFilter button").forEach((item) => item.classList.toggle("active", item === button));
    save();
    renderTasks();
  });

  $("#eventForm").addEventListener("submit", (event) => {
    event.preventDefault();
    addPlannerEvent(state, event.target);
    event.target.reset();
    $("#eventDate").value = todayISO();
    $("#eventStart").value = "18:00";
    $("#eventMinutes").value = 60;
    save();
    render();
  });

  $("#subjectForm").addEventListener("submit", (event) => {
    event.preventDefault();
    state.subjects.push({
      id: uid(),
      name: $("#subjectName").value,
      color: $("#subjectColor").value,
      icon: $("#subjectIcon").value,
      totalHours: 0,
      targetHours: Number($("#subjectTarget").value)
    });
    event.target.reset();
    $("#subjectIcon").value = "📘";
    $("#subjectTarget").value = 5;
    save();
    render();
  });

  $("#timerModes").addEventListener("click", (event) => {
    const button = event.target.closest("[data-minutes]");
    if (!button) return;
    $all("#timerModes button").forEach((item) => item.classList.toggle("active", item === button));
    timer.setMode(button.dataset.mode, button.dataset.minutes);
  });
  $("#startTimer").addEventListener("click", timer.start);
  $("#pauseTimer").addEventListener("click", timer.pause);
  $("#resetTimer").addEventListener("click", timer.reset);

  $("#soundType").addEventListener("change", () => {
    state.user.preferences.soundType = $("#soundType").value;
    save();
    toast($("#soundType").value === "none" ? "Ambient sound off" : `${$("#soundType").value} ambience selected`);
  });

  $("#goalForm").addEventListener("submit", (event) => {
    event.preventDefault();
    state.goals.push({ id: uid(), title: $("#goalTitle").value, targetDate: $("#goalDate").value, milestones: [], progress: Number($("#goalProgress").value) });
    addXp(state, XP_REWARDS.goalMilestone);
    event.target.reset();
    $("#goalDate").value = todayISO();
    save();
    render();
    toast(`+${XP_REWARDS.goalMilestone} XP goal created`);
  });

  $("#noteForm").addEventListener("submit", (event) => {
    event.preventDefault();
    state.notes.unshift({ id: uid(), title: $("#noteTitle").value, subjectId: $("#noteSubject").value, body: $("#noteBody").value, createdAt: new Date().toISOString() });
    event.target.reset();
    save();
    render();
  });

  $("#settingsForm").addEventListener("submit", (event) => {
    event.preventDefault();
    state.user.name = $("#userName").value;
    state.user.avatar = $("#userAvatar").value;
    state.user.preferences.theme = $("#themeSelect").value;
    state.user.preferences.accent = $("#accentSelect").value;
    state.user.preferences.fontScale = $("#fontScale").value;
    state.user.preferences.dailyGoal = Number($("#dailyGoal").value);
    save();
    render();
    toast("Settings saved");
  });

  $("#exportData").addEventListener("click", () => exportState(state));
  $("#importData").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    state = await importState(file);
    save();
    render();
    toast("StudyForge data imported");
  });
  $("#resetData").addEventListener("click", () => {
    if (!confirm("Reset all StudyForge data?")) return;
    state = resetState();
    save();
    render();
  });
}

function newTask(overrides = {}) {
  return {
    id: uid(),
    title: "Untitled task",
    subjectId: state.subjects[0]?.id || "general",
    dueDate: nowLocalInput(),
    priority: "medium",
    status: "todo",
    notes: "",
    subtasks: [],
    estimatedMinutes: 45,
    createdAt: new Date().toISOString(),
    ...overrides
  };
}

$("#taskDue").value = nowLocalInput();
$("#eventDate").value = todayISO();
$("#goalDate").value = todayISO();
bindEvents();
initRouter(renderRoute);
render();
