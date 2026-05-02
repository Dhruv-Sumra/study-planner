import { uid } from "./store.js";

export function addPlannerEvent(state, form) {
  const date = form.querySelector("#eventDate").value;
  const start = `${date}T${form.querySelector("#eventStart").value}`;
  const endDate = new Date(start);
  endDate.setMinutes(endDate.getMinutes() + Number(form.querySelector("#eventMinutes").value));
  state.planner.events.push({
    id: uid(),
    title: form.querySelector("#eventTitle").value,
    subjectId: form.querySelector("#eventSubject").value,
    start,
    end: endDate.toISOString(),
    type: form.querySelector("#eventType").value,
    recurring: false
  });
}

export function moveEventToDate(state, eventId, date) {
  const event = state.planner.events.find((entry) => entry.id === eventId);
  if (!event) return;
  const time = event.start.slice(11, 16);
  event.start = `${date}T${time}`;
  const endDate = new Date(event.start);
  endDate.setMinutes(endDate.getMinutes() + 60);
  event.end = endDate.toISOString();
}
