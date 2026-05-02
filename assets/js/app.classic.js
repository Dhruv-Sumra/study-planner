(() => {
  const STORAGE_KEY = "studyforge.state.v1";
  const XP_REWARDS = { taskComplete: 50, pomodoroSession: 30, deepWorkSession: 80, goalMilestone: 100 };
  const LEVELS = [
    [1, "Curious Mind", 0],
    [2, "Dedicated Learner", 200],
    [3, "Scholar", 500],
    [4, "Knowledge Seeker", 1000],
    [5, "Deep Thinker", 2000],
    [6, "Master Student", 3500],
    [7, "Grand Scholar", 5500],
    [8, "Sage", 8000],
    [9, "Luminary", 12000],
    [10, "Legend of Study", 18000]
  ];
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
  const todayISO = () => new Date().toISOString().slice(0, 10);
  const nowInput = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const dateKey = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const formatDate = (date) => new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(`${date}T00:00`));
  const formatDateTime = (value) => new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
  const emptyNode = () => $("#emptyTemplate").content.cloneNode(true);

  const defaultState = {
    user: {
      name: "Scholar",
      avatar: "SF",
      level: 1,
      xp: 0,
      streak: 0,
      lastStudyDate: "",
      preferences: { theme: "dark", accent: "amber", fontScale: "normal", soundType: "none", dailyGoal: 3 }
    },
    subjects: [
      { id: "math", name: "Mathematics", color: "--subject-purple", icon: "∑", totalHours: 0, targetHours: 5 },
      { id: "science", name: "Science", color: "--subject-blue", icon: "⚗", totalHours: 0, targetHours: 4 },
      { id: "language", name: "Language", color: "--subject-teal", icon: "文", totalHours: 0, targetHours: 3 }
    ],
    tasks: [{
      id: uid(),
      title: "Create your first weekly study block",
      subjectId: "math",
      dueDate: `${todayISO()}T18:00`,
      priority: "high",
      status: "todo",
      notes: "",
      subtasks: [],
      estimatedMinutes: 45,
      createdAt: new Date().toISOString()
    }],
    sessions: [],
    goals: [],
    notes: [],
    planner: { events: [] },
    ui: { taskFilter: "all", plannerMode: "week" }
  };

  let state = loadState();
  let timer = { mode: "pomodoro", total: 25 * 60, remaining: 25 * 60, interval: null, running: false };
  let audio = { context: null, nodes: [], type: "none" };

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!saved) return structuredClone(defaultState);
      return {
        ...structuredClone(defaultState),
        ...saved,
        user: { ...defaultState.user, ...saved.user, preferences: { ...defaultState.user.preferences, ...saved.user?.preferences } },
        planner: { ...defaultState.planner, ...saved.planner },
        ui: { ...defaultState.ui, ...saved.ui }
      };
    } catch {
      return structuredClone(defaultState);
    }
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function subjectById(id) {
    return state.subjects.find((subject) => subject.id === id) || state.subjects[0] || { id: "general", name: "General", color: "--accent-primary", icon: "•", targetHours: 1 };
  }

  function toast(message) {
    const item = document.createElement("div");
    item.className = "toast";
    item.textContent = message;
    $("#toastZone").append(item);
    setTimeout(() => item.remove(), 2600);
  }

  function addXp(amount) {
    state.user.xp += amount;
    const level = [...LEVELS].reverse().find((entry) => state.user.xp >= entry[2]) || LEVELS[0];
    state.user.level = level[0];
  }

  function currentLevelInfo() {
    const current = [...LEVELS].reverse().find((entry) => state.user.xp >= entry[2]) || LEVELS[0];
    const next = LEVELS.find((entry) => entry[2] > state.user.xp) || current;
    const span = Math.max(next[2] - current[2], 1);
    const progress = current === next ? 100 : Math.round(((state.user.xp - current[2]) / span) * 100);
    return { current, next, progress };
  }

  function applyPreferences() {
    const pref = state.user.preferences;
    const theme = pref.theme === "auto" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : pref.theme;
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.accent = pref.accent || "amber";
    document.documentElement.dataset.font = pref.fontScale || "normal";
  }

  function navigate(route) {
    location.hash = route;
  }

  function renderRoute() {
    const route = location.hash.replace("#", "") || "dashboard";
    $$(".view").forEach((view) => view.classList.toggle("active", view.id === `${route}View`));
    $$(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.route === route));
    $("#pageTitle").textContent = $(`#${route}View`)?.dataset.title || "Dashboard";
    render();
  }

  function hydrateSubjectSelects() {
    ["#eventSubject", "#taskSubject", "#focusSubject", "#noteSubject"].forEach((selector) => {
      const select = $(selector);
      if (!select) return;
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

  function taskStatus(task) {
    if (task.status === "done") return "done";
    const due = new Date(task.dueDate);
    const now = new Date();
    if (due < now) return "overdue";
    if (due.toDateString() === now.toDateString()) return "due-today";
    return task.status;
  }

  function taskColor(status) {
    return { overdue: "var(--danger)", "due-today": "var(--warning)", inprogress: "var(--info)", done: "var(--paper-muted)", todo: "var(--success)" }[status] || "var(--success)";
  }

  function taskCard(task) {
    const subject = subjectById(task.subjectId);
    const status = taskStatus(task);
    const labels = { critical: "!!! Critical", high: "!! High", medium: "! Medium", low: "· Low" };
    const card = document.createElement("article");
    card.className = `task-card ${status}`;
    card.style.setProperty("--status-color", taskColor(status));
    card.innerHTML = `
      <input type="checkbox" ${task.status === "done" ? "checked" : ""} aria-label="Complete ${task.title}" />
      <div><strong></strong><span class="task-meta">${subject.icon} ${subject.name} · ${formatDateTime(task.dueDate)} · ${task.estimatedMinutes}m</span></div>
      <div class="task-actions">
        <button class="status-button" type="button">${task.status === "inprogress" ? "Doing" : task.status === "done" ? "Done" : "Start"}</button>
        <span class="priority-badge">${labels[task.priority]}</span>
      </div>
    `;
    card.querySelector("strong").textContent = task.title;
    card.querySelector("input").addEventListener("change", (event) => toggleTask(task.id, event.currentTarget));
    card.querySelector(".status-button").addEventListener("click", () => cycleTaskStatus(task.id));
    card.addEventListener("dblclick", () => {
      state.tasks = state.tasks.filter((entry) => entry.id !== task.id);
      save();
      render();
    });
    return card;
  }

  function renderTaskCollection(container, tasks) {
    container.replaceChildren();
    if (!tasks.length) {
      container.append(emptyNode());
      return;
    }
    tasks.forEach((task) => container.append(taskCard(task)));
  }

  function renderSidebar() {
    const info = currentLevelInfo();
    $("#levelTitle").textContent = info.current[1];
    $("#userLevel").textContent = state.user.level;
    $("#userXp").textContent = `${state.user.xp} XP`;
    $("#sidebarXpBar").style.width = `${info.progress}%`;
    $("#levelProgress").textContent = `${info.progress}%`;
    $(".brand-mark").textContent = state.user.avatar || "SF";
  }

  function renderDashboard() {
    const today = todayISO();
    const sessionsToday = state.sessions.filter((session) => session.date === today);
    const minutesToday = sessionsToday.reduce((sum, session) => sum + session.durationMinutes, 0);
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - 6);
    const weeklyMinutes = state.sessions.filter((session) => new Date(session.date) >= new Date(dateKey(weekStart))).reduce((sum, session) => sum + session.durationMinutes, 0);
    const doneToday = state.tasks.filter((task) => task.status === "done" && task.completedAt?.slice(0, 10) === today).length;
    const deadlines = state.tasks.filter((task) => {
      const diff = (new Date(task.dueDate) - new Date()) / 86400000;
      return task.status !== "done" && diff >= 0 && diff <= 7;
    });
    const quotes = ["The best plan is the one you can repeat tomorrow.", "A page a day still becomes a library.", "Clarity turns effort into momentum.", "Review is where learning becomes yours."];
    $("#dailyQuote").textContent = quotes[new Date().getDate() % quotes.length];
    $("#todayHours").textContent = `${Math.round(minutesToday / 60 * 10) / 10}h`;
    $("#streakCount").textContent = state.user.streak;
    $("#tasksDoneToday").textContent = doneToday;
    $("#focusSessionsToday").textContent = sessionsToday.length;
    $("#activeTaskCount").textContent = state.tasks.filter((task) => task.status !== "done").length;
    $("#deadlineCount").textContent = deadlines.length;
    $("#weeklyMinutes").textContent = weeklyMinutes;
    renderTaskCollection($("#urgentTasks"), state.tasks.filter((task) => task.status !== "done").slice(0, 3));
    renderMiniHeatmap();
    renderSubjectRings();
    renderDeadlines(deadlines.slice(0, 5));
  }

  function renderTasks() {
    const query = $("#globalSearch").value.trim().toLowerCase();
    const tasks = state.tasks
      .filter((task) => state.ui.taskFilter === "all" || task.status === state.ui.taskFilter)
      .filter((task) => !query || `${task.title} ${subjectById(task.subjectId).name}`.toLowerCase().includes(query))
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
    renderTaskCollection($("#taskList"), tasks);
  }

  function renderDeadlines(tasks) {
    const list = $("#deadlineList");
    list.replaceChildren();
    if (!tasks.length) return list.append(emptyNode());
    tasks.forEach((task) => {
      const item = document.createElement("article");
      item.className = "deadline-item";
      item.innerHTML = `<strong></strong><span>${formatDateTime(task.dueDate)} · ${subjectById(task.subjectId).name}</span>`;
      item.querySelector("strong").textContent = task.title;
      list.append(item);
    });
  }

  function renderMiniHeatmap() {
    const map = $("#miniHeatmap");
    map.replaceChildren();
    for (let index = 6; index >= 0; index -= 1) map.append(heatCell(index));
  }

  function heatCell(back) {
    const date = new Date();
    date.setDate(date.getDate() - back);
    const key = dateKey(date);
    const minutes = state.sessions.filter((session) => session.date === key).reduce((sum, session) => sum + session.durationMinutes, 0);
    const cell = document.createElement("span");
    cell.className = "heat-cell";
    cell.title = `${key}: ${minutes} minutes`;
    cell.style.setProperty("--heat", `${Math.max(25, 92 - minutes / 4)}%`);
    return cell;
  }

  function renderSubjectRings() {
    const grid = $("#subjectRings");
    grid.replaceChildren();
    state.subjects.forEach((subject) => {
      const minutes = state.sessions.filter((session) => session.subjectId === subject.id).reduce((sum, session) => sum + session.durationMinutes, 0);
      const progress = Math.min(100, Math.round((minutes / 60) / Math.max(subject.targetHours, 1) * 100));
      const ring = document.createElement("article");
      ring.className = "progress-ring";
      ring.innerHTML = `<div class="ring" style="--ring-color:var(${subject.color});--ring-value:${progress * 3.6}deg"><span>${progress}%</span></div><strong>${subject.icon} ${subject.name}</strong>`;
      grid.append(ring);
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
      card.innerHTML = `<strong>${subject.icon} ${subject.name}</strong><span class="task-meta">${Math.round(minutes / 60 * 10) / 10}h studied · ${subject.targetHours}h weekly target</span><div class="progress-track"><span style="width:${Math.min(100, (minutes / 60) / subject.targetHours * 100)}%"></span></div>`;
      grid.append(card);
    });
  }

  function renderPlanner() {
    const grid = $("#plannerGrid");
    grid.replaceChildren();
    const mode = state.ui.plannerMode || "week";
    if (mode === "month") {
      renderPlannerRange(grid, 30, "month");
      return;
    }
    if (mode === "year") {
      renderPlannerYear(grid);
      return;
    }
    renderPlannerRange(grid, 7, "week");
  }

  function renderPlannerRange(grid, count, mode) {
    grid.classList.toggle("planner-month", mode === "month");
    grid.classList.remove("planner-year");
    for (let index = 0; index < count; index += 1) {
      const date = new Date();
      date.setDate(date.getDate() + index);
      const key = dateKey(date);
      const day = document.createElement("section");
      day.className = "planner-day";
      day.dataset.date = key;
      day.innerHTML = `<h4>${new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(date)}</h4>`;
      const events = state.planner.events.filter((event) => event.start.slice(0, 10) === key);
      if (!events.length) day.append(emptyNode());
      events.forEach((event) => {
        const subject = subjectById(event.subjectId);
        const block = document.createElement("article");
        block.className = "event-block";
        block.style.setProperty("--event-color", `var(${subject.color})`);
        block.innerHTML = `<strong>${event.title}</strong><small>${event.start.slice(11, 16)} · ${event.type} · ${subject.name}</small>`;
        day.append(block);
      });
      grid.append(day);
    }
  }

  function renderPlannerYear(grid) {
    grid.classList.remove("planner-month");
    grid.classList.add("planner-year");
    for (let index = 0; index < 12; index += 1) {
      const month = new Date(new Date().getFullYear(), index, 1);
      const monthKey = month.toISOString().slice(0, 7);
      const events = state.planner.events.filter((event) => event.start.slice(0, 7) === monthKey);
      const day = document.createElement("section");
      day.className = "planner-day";
      day.innerHTML = `<h4>${new Intl.DateTimeFormat("en", { month: "long" }).format(month)}</h4>`;
      if (!events.length) {
        const empty = document.createElement("div");
        empty.className = "empty-state";
        empty.innerHTML = "<strong>No blocks</strong><span>Plan this month when ready</span>";
        day.append(empty);
      }
      events.slice(0, 6).forEach((event) => {
        const subject = subjectById(event.subjectId);
        const block = document.createElement("article");
        block.className = "event-block";
        block.style.setProperty("--event-color", `var(${subject.color})`);
        block.innerHTML = `<strong>${event.title}</strong><small>${formatDate(event.start.slice(0, 10))} · ${subject.name}</small>`;
        day.append(block);
      });
      grid.append(day);
    }
  }

  function renderFocusAndAnalytics() {
    const sessionsToday = state.sessions.filter((session) => session.date === todayISO());
    const list = $("#sessionList");
    list.replaceChildren();
    if (!sessionsToday.length) list.append(emptyNode());
    sessionsToday.forEach((session) => {
      const item = document.createElement("article");
      item.className = "session-item";
      item.innerHTML = `<strong>${subjectById(session.subjectId).name}</strong><span>${session.durationMinutes}m · +${session.xpEarned} XP · ${session.type}</span>`;
      list.append(item);
    });
    const year = $("#yearHeatmap");
    year.replaceChildren();
    for (let index = 181; index >= 0; index -= 1) year.append(heatCell(index));
    const bars = $("#dailyBars");
    bars.replaceChildren();
    for (let index = 6; index >= 0; index -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - index);
      const key = dateKey(date);
      const minutes = state.sessions.filter((session) => session.date === key).reduce((sum, session) => sum + session.durationMinutes, 0);
      const row = document.createElement("div");
      row.className = "bar-row";
      row.innerHTML = `<span>${new Intl.DateTimeFormat("en", { weekday: "short" }).format(date)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, minutes / 240 * 100)}%"></div></div><strong>${Math.round(minutes / 60 * 10) / 10}h</strong>`;
      bars.append(row);
    }
    renderPie();
  }

  function renderPie() {
    const pie = $("#subjectPie");
    const totals = state.sessions.reduce((acc, session) => {
      acc[session.subjectId] = (acc[session.subjectId] || 0) + session.durationMinutes;
      return acc;
    }, {});
    const entries = Object.entries(totals);
    if (!entries.length) {
      pie.style.background = "var(--bg-overlay)";
      pie.innerHTML = "<span>No data yet</span>";
      return;
    }
    const sum = entries.reduce((total, entry) => total + entry[1], 0);
    let start = 0;
    const stops = entries.map(([id, minutes]) => {
      const subject = subjectById(id);
      const deg = minutes / sum * 360;
      const stop = `var(${subject.color}) ${start}deg ${start + deg}deg`;
      start += deg;
      return stop;
    });
    pie.style.background = `conic-gradient(${stops.join(", ")})`;
    pie.innerHTML = `<span>${Math.round(sum / 60 * 10) / 10}h logged</span>`;
  }

  function renderGoalsAndNotes() {
    const goals = $("#goalList");
    goals.replaceChildren();
    if (!state.goals.length) goals.append(emptyNode());
    state.goals.forEach((goal) => {
      const card = document.createElement("article");
      card.className = "goal-card";
      card.innerHTML = `<strong>${goal.title}</strong><span class="task-meta">Target ${formatDate(goal.targetDate)} · ${goal.progress}% complete</span><div class="progress-track"><span style="width:${goal.progress}%"></span></div>`;
      goals.append(card);
    });
    const notes = $("#noteList");
    notes.replaceChildren();
    if (!state.notes.length) notes.append(emptyNode());
    state.notes.forEach((note) => {
      const card = document.createElement("article");
      card.className = "note-card";
      card.innerHTML = `<strong></strong><span class="task-meta">${subjectById(note.subjectId).name}</span><p></p>`;
      card.querySelector("strong").textContent = note.title;
      card.querySelector("p").textContent = note.body;
      notes.append(card);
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

  function renderTimer() {
    const minutes = String(Math.floor(timer.remaining / 60)).padStart(2, "0");
    const seconds = String(timer.remaining % 60).padStart(2, "0");
    $("#timerDisplay").textContent = `${minutes}:${seconds}`;
    $("#timerLabel").textContent = timer.mode;
    $("#timerProgress").style.strokeDashoffset = 427 - (timer.remaining / timer.total) * 427;
  }

  function render() {
    applyPreferences();
    hydrateSubjectSelects();
    $$("#plannerMode button").forEach((item) => item.classList.toggle("active", item.dataset.mode === (state.ui.plannerMode || "week")));
    $$("#taskFilter button").forEach((item) => item.classList.toggle("active", item.dataset.filter === (state.ui.taskFilter || "all")));
    renderSidebar();
    $("#currentDate").textContent = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date());
    renderDashboard();
    renderTasks();
    renderSubjects();
    renderPlanner();
    renderFocusAndAnalytics();
    renderGoalsAndNotes();
    renderSettings();
    renderTimer();
    if (window.lucide) window.lucide.createIcons();
  }

  function newTask(overrides = {}) {
    return { id: uid(), title: "Untitled task", subjectId: state.subjects[0]?.id || "general", dueDate: nowInput(), priority: "medium", status: "todo", notes: "", subtasks: [], estimatedMinutes: 45, createdAt: new Date().toISOString(), ...overrides };
  }

  function toggleTask(id, target) {
    const task = state.tasks.find((entry) => entry.id === id);
    if (!task) return;
    const wasDone = task.status === "done";
    task.status = wasDone ? "todo" : "done";
    task.completedAt = wasDone ? "" : new Date().toISOString();
    if (!wasDone) {
      addXp(XP_REWARDS.taskComplete);
      toast(`+${XP_REWARDS.taskComplete} XP task complete`);
      target.closest(".task-card")?.animate([{ transform: "scale(1)" }, { transform: "scale(1.025)" }, { transform: "scale(1)" }], { duration: 300 });
    }
    save();
    render();
  }

  function cycleTaskStatus(id) {
    const task = state.tasks.find((entry) => entry.id === id);
    if (!task) return;
    if (task.status === "todo") {
      task.status = "inprogress";
      toast("Task moved to Doing");
    } else if (task.status === "inprogress") {
      task.status = "done";
      task.completedAt = new Date().toISOString();
      addXp(XP_REWARDS.taskComplete);
      toast(`+${XP_REWARDS.taskComplete} XP task complete`);
    } else {
      task.status = "todo";
      task.completedAt = "";
      toast("Task reopened");
    }
    save();
    render();
  }

  function stopAmbient() {
    audio.nodes.forEach((node) => {
      try {
        if (node.stop) node.stop();
        if (node.disconnect) node.disconnect();
      } catch {}
    });
    audio.nodes = [];
    audio.type = "none";
  }

  function getAudioContext() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    if (!audio.context) audio.context = new AudioContext();
    if (audio.context.state === "suspended") audio.context.resume();
    return audio.context;
  }

  function startAmbient(type) {
    stopAmbient();
    if (type === "none") return;
    const context = getAudioContext();
    if (!context) {
      toast("Audio is not supported in this browser");
      return;
    }
    audio.type = type;
    if (type === "rain" || type === "whitenoise") {
      startNoise(context, type === "rain" ? 0.08 : 0.045, type === "rain" ? 900 : 1800);
    }
    if (type === "library") {
      startTone(context, 96, 0.018, "sine");
      startNoise(context, 0.018, 420);
    }
    if (type === "lofi") {
      startTone(context, 130.81, 0.03, "triangle");
      startTone(context, 196, 0.018, "sine");
      startNoise(context, 0.012, 1200);
    }
  }

  function startNoise(context, volume, filterFrequency) {
    const bufferSize = context.sampleRate * 2;
    const buffer = context.createBuffer(1, bufferSize, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < bufferSize; index += 1) data[index] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = filterFrequency;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(context.destination);
    source.start();
    audio.nodes.push(source, filter, gain);
  }

  function startTone(context, frequency, volume, type) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.value = volume;
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    audio.nodes.push(oscillator, gain);
  }

  function bindEvents() {
    window.addEventListener("hashchange", renderRoute);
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
      state.tasks.push(newTask({ title: $("#taskTitle").value, subjectId: $("#taskSubject").value, dueDate: $("#taskDue").value, priority: $("#taskPriority").value, estimatedMinutes: Number($("#taskMinutes").value) }));
      event.target.reset();
      $("#taskDue").value = nowInput();
      $("#taskMinutes").value = 45;
      save();
      render();
    });
    $("#taskFilter").addEventListener("click", (event) => {
      const button = event.target.closest("[data-filter]");
      if (!button) return;
      state.ui.taskFilter = button.dataset.filter;
      $$("#taskFilter button").forEach((item) => item.classList.toggle("active", item === button));
      save();
      renderTasks();
    });
    $("#eventForm").addEventListener("submit", (event) => {
      event.preventDefault();
      const start = `${$("#eventDate").value}T${$("#eventStart").value}`;
      const end = new Date(start);
      end.setMinutes(end.getMinutes() + Number($("#eventMinutes").value));
      state.planner.events.push({ id: uid(), title: $("#eventTitle").value, subjectId: $("#eventSubject").value, start, end: end.toISOString(), type: $("#eventType").value, recurring: false });
      event.target.reset();
      $("#eventDate").value = todayISO();
      $("#eventStart").value = "18:00";
      $("#eventMinutes").value = 60;
      save();
      render();
    });
    $("#plannerMode").addEventListener("click", (event) => {
      const button = event.target.closest("[data-mode]");
      if (!button) return;
      state.ui.plannerMode = button.dataset.mode;
      $$("#plannerMode button").forEach((item) => item.classList.toggle("active", item === button));
      save();
      renderPlanner();
    });
    $("#subjectForm").addEventListener("submit", (event) => {
      event.preventDefault();
      state.subjects.push({ id: uid(), name: $("#subjectName").value, color: $("#subjectColor").value, icon: $("#subjectIcon").value, totalHours: 0, targetHours: Number($("#subjectTarget").value) });
      event.target.reset();
      $("#subjectIcon").value = "📘";
      $("#subjectTarget").value = 5;
      save();
      render();
    });
    $("#timerModes").addEventListener("click", (event) => {
      const button = event.target.closest("[data-minutes]");
      if (!button) return;
      clearInterval(timer.interval);
      timer.mode = button.dataset.mode;
      timer.total = Number(button.dataset.minutes) * 60;
      timer.remaining = timer.total;
      timer.running = false;
      $$("#timerModes button").forEach((item) => item.classList.toggle("active", item === button));
      renderTimer();
    });
    $("#startTimer").addEventListener("click", () => {
      if (state.user.preferences.soundType !== "none" && audio.type !== state.user.preferences.soundType) {
        startAmbient(state.user.preferences.soundType);
      }
      if (timer.running) return;
      timer.running = true;
      document.body.classList.add("timer-running");
      timer.interval = setInterval(() => {
        timer.remaining -= 1;
        if (timer.remaining <= 0) completeTimer();
        renderTimer();
      }, 1000);
    });
    $("#pauseTimer").addEventListener("click", () => {
      clearInterval(timer.interval);
      timer.running = false;
      document.body.classList.remove("timer-running");
    });
    $("#resetTimer").addEventListener("click", () => {
      clearInterval(timer.interval);
      timer.running = false;
      timer.remaining = timer.total;
      document.body.classList.remove("timer-running");
      renderTimer();
    });
    $("#soundType").addEventListener("change", () => {
      state.user.preferences.soundType = $("#soundType").value;
      startAmbient(state.user.preferences.soundType);
      save();
      toast($("#soundType").value === "none" ? "Ambient sound off" : `${$("#soundType").value} ambience selected`);
    });
    $("#goalForm").addEventListener("submit", (event) => {
      event.preventDefault();
      state.goals.push({ id: uid(), title: $("#goalTitle").value, targetDate: $("#goalDate").value, milestones: [], progress: Number($("#goalProgress").value) });
      addXp(XP_REWARDS.goalMilestone);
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
    $("#exportData").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `studyforge-${todayISO()}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
    });
    $("#importData").addEventListener("change", async (event) => {
      const file = event.target.files[0];
      if (!file) return;
      state = { ...structuredClone(defaultState), ...JSON.parse(await file.text()) };
      save();
      render();
      toast("StudyForge data imported");
    });
    $("#resetData").addEventListener("click", () => {
      if (!confirm("Reset all StudyForge data?")) return;
      localStorage.removeItem(STORAGE_KEY);
      state = structuredClone(defaultState);
      save();
      render();
    });
  }

  function completeTimer() {
    clearInterval(timer.interval);
    timer.running = false;
    document.body.classList.remove("timer-running");
    const minutes = Math.round(timer.total / 60);
    const reward = timer.mode === "deepwork" ? XP_REWARDS.deepWorkSession : XP_REWARDS.pomodoroSession;
    state.sessions.push({ id: uid(), date: todayISO(), subjectId: $("#focusSubject").value || state.subjects[0]?.id, durationMinutes: minutes, type: timer.mode, xpEarned: reward });
    state.user.lastStudyDate = todayISO();
    state.user.streak = Math.max(1, state.user.streak);
    addXp(reward);
    timer.remaining = timer.total;
    save();
    render();
    toast(`+${reward} XP focus session logged`);
  }

  $("#taskDue").value = nowInput();
  $("#eventDate").value = todayISO();
  $("#goalDate").value = todayISO();
  bindEvents();
  renderRoute();
})();
