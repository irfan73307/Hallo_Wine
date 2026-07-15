/**
 * Hash routing, deliberately. GitHub Pages serves static files with no
 * rewrite rules, so history-API routes 404 on refresh or deep link.
 */

const routes = new Map();
let outlet = null;
let notFound = () => document.createTextNode("");

export function defineRoute(path, view) {
  routes.set(path, view);
}

export function setNotFound(view) {
  notFound = view;
}

export function currentPath() {
  const hash = window.location.hash.slice(1);
  return hash.split("?")[0] || "/";
}

export function navigate(path) {
  if (currentPath() === path) {
    render();
    return;
  }
  window.location.hash = path;
}

export function render() {
  if (!outlet) return;
  const view = routes.get(currentPath()) || notFound;
  outlet.replaceChildren(view());
  outlet.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
}

export function start(outletEl) {
  outlet = outletEl;
  window.addEventListener("hashchange", render);
  if (!window.location.hash) window.location.hash = "/";
  render();
}
