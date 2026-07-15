import { el, mount } from "./core/dom.js";
import * as store from "./core/store.js";
import { A } from "./core/reducer.js";
import * as router from "./core/router.js";
import { CatalogView } from "./features/catalog/catalog.view.js";
import { WishlistView } from "./features/wishlist/wishlist.view.js";
import { MergeView } from "./features/merge/merge.view.js";
import { EmptyState } from "./components/EmptyState.js";

const NAV = [
  { path: "/", label: "Shop" },
  { path: "/lists", label: "Lists" },
  { path: "/merge", label: "Combine" },
];

function totalSaved(state) {
  return Object.values(state.lists).reduce((n, l) => n + l.items.length, 0);
}

function renderNav() {
  const navEl = document.getElementById("nav");
  const here = router.currentPath();
  const saved = totalSaved(store.getState());

  mount(
    navEl,
    ...NAV.map(({ path, label }) =>
      el("li", {}, [
        el(
          "a.nav__link",
          { href: `#${path}`, "aria-current": here === path ? "page" : null },
          [
            label,
            path === "/lists" && saved
              ? el("span.nav__count", {}, [` ${saved}`])
              : null,
          ]
        ),
      ])
    )
  );
}

let toastTimer = null;

function renderToast() {
  const root = document.getElementById("toast-root");
  const { toast } = store.getState().ui;

  if (!toast) {
    root.replaceChildren();
    return;
  }

  mount(root, el(`div.toast.toast--${toast.tone}`, {}, [toast.message]));

  // Rapid actions each reset the timer rather than stacking dismissals.
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(
    () => store.dispatch({ type: A.TOAST_CLEARED }),
    4000
  );
}

async function loadProducts() {
  try {
    const res = await fetch("./data/products.json");
    if (!res.ok) throw new Error(`Server returned ${res.status}`);

    const data = await res.json();
    if (!Array.isArray(data)) throw new TypeError("Expected an array");

    const clean = data.filter((p) => p && typeof p.id === "string" && p.name);
    store.dispatch({ type: A.PRODUCTS_LOADED, products: clean });
  } catch {
    store.dispatch({
      type: A.PRODUCTS_FAILED,
      message:
        "The catalogue could not be reached. Check your connection and try again.",
    });
  }
}

function init() {
  router.defineRoute("/", CatalogView);
  router.defineRoute("/lists", WishlistView);
  router.defineRoute("/merge", MergeView);
  router.setNotFound(() =>
    el("div.view", {}, [
      el("h1.view__title", {}, ["Page not found"]),
      EmptyState({
        title: "Nothing here",
        body: "That address doesn't match a page.",
        actionLabel: "Back to the shop",
        onAction: () => router.navigate("/"),
      }),
    ])
  );

  store.subscribe(() => {
    renderNav();
    renderToast();
    router.render();
  });

  window.addEventListener("hashchange", renderNav);

  store.hydrate();
  router.start(document.getElementById("main"));
  renderNav();
  loadProducts();
}

init();
