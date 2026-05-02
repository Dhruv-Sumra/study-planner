import { XP_REWARDS, addXp, todayISO, uid } from "./store.js";
import { toast } from "./utils.js";

export function createTimer({ getState, save, render }) {
  const timer = {
    mode: "pomodoro",
    total: 25 * 60,
    remaining: 25 * 60,
    interval: null,
    running: false
  };

  function setMode(mode, minutes) {
    clearInterval(timer.interval);
    timer.mode = mode;
    timer.total = Number(minutes) * 60;
    timer.remaining = timer.total;
    timer.running = false;
    renderTimer();
  }

  function start() {
    if (timer.running) return;
    timer.running = true;
    document.body.classList.add("timer-running");
    timer.interval = setInterval(() => {
      timer.remaining -= 1;
      if (timer.remaining <= 0) complete();
      renderTimer();
    }, 1000);
  }

  function pause() {
    clearInterval(timer.interval);
    timer.running = false;
    document.body.classList.remove("timer-running");
  }

  function reset() {
    pause();
    timer.remaining = timer.total;
    renderTimer();
  }

  function complete() {
    const state = getState();
    pause();
    const minutes = Math.round(timer.total / 60);
    const reward = timer.mode === "deepwork" ? XP_REWARDS.deepWorkSession : XP_REWARDS.pomodoroSession;
    state.sessions.push({
      id: uid(),
      date: todayISO(),
      subjectId: document.getElementById("focusSubject").value || state.subjects[0]?.id,
      durationMinutes: minutes,
      type: timer.mode,
      xpEarned: reward
    });
    state.user.lastStudyDate = todayISO();
    state.user.streak = Math.max(1, state.user.streak);
    addXp(state, reward);
    timer.remaining = timer.total;
    save();
    render();
    toast(`+${reward} XP focus session logged`);
  }

  function renderTimer() {
    const minutes = String(Math.floor(timer.remaining / 60)).padStart(2, "0");
    const seconds = String(timer.remaining % 60).padStart(2, "0");
    document.getElementById("timerDisplay").textContent = `${minutes}:${seconds}`;
    document.getElementById("timerLabel").textContent = timer.mode;
    document.getElementById("timerProgress").style.strokeDashoffset = 427 - (timer.remaining / timer.total) * 427;
  }

  return { setMode, start, pause, reset, renderTimer };
}
