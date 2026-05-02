const routes = ["dashboard", "planner", "subjects", "tasks", "focus", "analytics", "goals", "notes", "settings"];

export function initRouter(onRoute) {
  const applyRoute = () => {
    const route = location.hash.replace("#", "") || "dashboard";
    onRoute(routes.includes(route) ? route : "dashboard");
  };
  window.addEventListener("hashchange", applyRoute);
  applyRoute();
}

export function navigate(route) {
  location.hash = route;
}
