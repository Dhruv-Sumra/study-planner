import { LEVELS, currentLevelInfo } from "../store.js";

export function renderSidebar(state) {
  const info = currentLevelInfo(state.user.xp);
  document.getElementById("levelTitle").textContent = info.current.title;
  document.getElementById("userLevel").textContent = state.user.level;
  document.getElementById("userXp").textContent = `${state.user.xp} XP`;
  document.getElementById("sidebarXpBar").style.width = `${info.progress}%`;
  document.getElementById("levelProgress").textContent = `${info.progress}%`;
  document.querySelector(".brand-mark").textContent = state.user.avatar || "SF";
}

export function levelTitle(level) {
  return (LEVELS.find((entry) => entry.level === level) || LEVELS[0]).title;
}
