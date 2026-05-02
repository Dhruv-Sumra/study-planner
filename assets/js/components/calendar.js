import { dateKey, formatDay, subjectById } from "../utils.js";

export function renderPlannerGrid(container, state, onMove) {
  container.replaceChildren();
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() + index);
    return date;
  });

  days.forEach((date) => {
    const key = dateKey(date);
    const day = document.createElement("section");
    day.className = "planner-day";
    day.dataset.date = key;
    day.innerHTML = `<h4>${formatDay(date)}</h4>`;
    const events = state.planner.events.filter((event) => event.start.slice(0, 10) === key);
    if (!events.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.innerHTML = "<strong>Open slot</strong><span>Drop or add a block</span>";
      day.append(empty);
    }
    events.forEach((event) => day.append(createEventBlock(event, state)));
    container.append(day);
  });

  if (window.Sortable) {
    container.querySelectorAll(".planner-day").forEach((day) => {
      Sortable.create(day, {
        group: "planner",
        animation: 150,
        draggable: ".event-block",
        onAdd: (event) => onMove?.(event.item.dataset.id, event.to.dataset.date)
      });
    });
  }
}

function createEventBlock(event, state) {
  const subject = subjectById(state, event.subjectId);
  const block = document.createElement("article");
  block.className = "event-block";
  block.dataset.id = event.id;
  block.style.setProperty("--event-color", `var(${subject.color})`);
  block.innerHTML = `<strong></strong><small>${event.start.slice(11, 16)} · ${event.type} · ${subject.name}</small>`;
  block.querySelector("strong").textContent = event.title;
  return block;
}
