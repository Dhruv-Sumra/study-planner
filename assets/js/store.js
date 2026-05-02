export const STORAGE_KEY = "studyforge.state.v1";

export const XP_REWARDS = {
  taskComplete: 50,
  pomodoroSession: 30,
  deepWorkSession: 80,
  streakDay: 20,
  goalMilestone: 100,
  perfectDay: 150
};

export const LEVELS = [
  { level: 1, title: "Curious Mind", xpRequired: 0 },
  { level: 2, title: "Dedicated Learner", xpRequired: 200 },
  { level: 3, title: "Scholar", xpRequired: 500 },
  { level: 4, title: "Knowledge Seeker", xpRequired: 1000 },
  { level: 5, title: "Deep Thinker", xpRequired: 2000 },
  { level: 6, title: "Master Student", xpRequired: 3500 },
  { level: 7, title: "Grand Scholar", xpRequired: 5500 },
  { level: 8, title: "Sage", xpRequired: 8000 },
  { level: 9, title: "Luminary", xpRequired: 12000 },
  { level: 10, title: "Legend of Study", xpRequired: 18000 }
];

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
export const todayISO = () => new Date().toISOString().slice(0, 10);
export const nowLocalInput = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export const defaultState = {
  user: {
    name: "Scholar",
    avatar: "🕯️",
    level: 1,
    xp: 0,
    streak: 0,
    lastStudyDate: "",
    preferences: {
      theme: "dark",
      accent: "amber",
      fontScale: "normal",
      pomodoroWork: 25,
      pomodoroBreak: 5,
      soundEnabled: false,
      soundType: "none",
      dailyGoal: 3,
      notificationStyle: "minimal",
      weekStartsOn: "mon",
      timeFormat: "24h"
    }
  },
  subjects: [
    { id: "math", name: "Mathematics", color: "--subject-purple", icon: "∑", totalHours: 0, targetHours: 5 },
    { id: "science", name: "Science", color: "--subject-blue", icon: "⚗", totalHours: 0, targetHours: 4 },
    { id: "language", name: "Language", color: "--subject-teal", icon: "文", totalHours: 0, targetHours: 3 }
  ],
  tasks: [
    {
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
    }
  ],
  sessions: [],
  goals: [],
  notes: [],
  planner: { events: [] },
  ui: { taskFilter: "all", plannerMode: "week" }
};

export function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved ? mergeState(defaultState, saved) : structuredClone(defaultState);
  } catch {
    return structuredClone(defaultState);
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetState() {
  localStorage.removeItem(STORAGE_KEY);
  return structuredClone(defaultState);
}

export function exportState(state) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `studyforge-${todayISO()}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export async function importState(file) {
  const text = await file.text();
  return mergeState(defaultState, JSON.parse(text));
}

export function addXp(state, amount) {
  state.user.xp += amount;
  const level = [...LEVELS].reverse().find((entry) => state.user.xp >= entry.xpRequired) || LEVELS[0];
  const leveledUp = level.level > state.user.level;
  state.user.level = level.level;
  return { level, leveledUp };
}

export function currentLevelInfo(xp) {
  const current = [...LEVELS].reverse().find((entry) => xp >= entry.xpRequired) || LEVELS[0];
  const next = LEVELS.find((entry) => entry.xpRequired > xp) || current;
  const span = Math.max(next.xpRequired - current.xpRequired, 1);
  const progress = current === next ? 100 : Math.round(((xp - current.xpRequired) / span) * 100);
  return { current, next, progress };
}

function mergeState(base, saved) {
  return {
    ...structuredClone(base),
    ...saved,
    user: {
      ...base.user,
      ...saved.user,
      preferences: { ...base.user.preferences, ...saved.user?.preferences }
    },
    planner: { ...base.planner, ...saved.planner },
    ui: { ...base.ui, ...saved.ui }
  };
}
