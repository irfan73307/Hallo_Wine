import { el } from "../../core/dom.js";
import { getState, dispatch, A } from "../../core/store.js";
import { ProductCard } from "../../components/ProductCard.js";
import { EmptyState } from "../../components/EmptyState.js";
import { applyFilters, categoriesOf, SORTS } from "./filters.js";
import { hasItem } from "../wishlist/wishlist.model.js";

// View-local UI state: nothing else reads it, and it shouldn't survive reload.
const local = { category: "All", sort: "featured" };

export function CatalogView() {
  const state = getState();
  const root = el("div.view", {});

  root.append(
    el("p.eyebrow", {}, ["The shop"]),
    el("h1.view__title", {}, ["Considered things for the home"]),
    el("p.view__lede", {}, [
      "A small catalogue. Save what you like to a list — you can combine lists later.",
    ])
  );

  if (state.productsError) {
    root.append(
      EmptyState({
        tone: "alert",
        title: "The catalogue didn't load",
        body: state.productsError,
        actionLabel: "Try again",
        onAction: () => window.location.reload(),
      })
    );
    return root;
  }

  if (!state.products.length) {
    root.append(EmptyState({ title: "Loading the catalogue…" }));
    return root;
  }

  const grid = el("div.grid", {});
  const count = el("p.toolbar__count", { role: "status" });

  const paint = () => {
    const s = getState();
    const active = s.lists[s.activeListId];
    const visible = applyFilters(s.products, local);

    count.textContent = `${visible.length} ${visible.length === 1 ? "item" : "items"}`;

    grid.replaceChildren(
      ...visible.map((p) =>
        ProductCard(p, {
          saved: active ? hasItem(active, p.id) : false,
          disabled: !active,
          onToggle: () => toggle(p),
        })
      )
    );
  };

  root.append(Toolbar(state, paint, count), grid);
  paint();
  return root;
}

/**
 * Add/remove against the active list. Add-when-present is a no-op by the
 * model's identity rule, so rapid repeated clicks cannot duplicate or lose
 * state — the same invariant merge depends on.
 */
function toggle(product) {
  const state = getState();
  const active = state.lists[state.activeListId];
  if (!active) return;

  const saved = hasItem(active, product.id);

  dispatch({
    type: saved ? A.ITEM_REMOVED : A.ITEM_ADDED,
    listId: active.id,
    productId: product.id,
  });

  dispatch({
    type: A.TOAST_SHOWN,
    message: saved
      ? `Removed from “${active.name}”.`
      : `Saved to “${active.name}”.`,
  });
}

function Toolbar(state, paint, count) {
  const cats = categoriesOf(state.products);

  const catGroup = el(
    "div.chips",
    { role: "group", "aria-label": "Filter by category" },
    cats.map((cat) =>
      el(
        "button.chip",
        {
          type: "button",
          "aria-pressed": String(local.category === cat),
          onClick: (e) => {
            local.category = cat;
            for (const btn of e.currentTarget.parentElement.children) {
              btn.setAttribute("aria-pressed", String(btn.textContent === cat));
            }
            paint();
          },
        },
        [cat]
      )
    )
  );

  return el("div.toolbar", {}, [
    catGroup,
    el("div.toolbar__right", {}, [count, TargetPicker(state, paint), SortSelect(paint)]),
  ]);
}

/** Which list the heart writes to. Only shown when the choice is real. */
function TargetPicker(state, paint) {
  const lists = Object.values(state.lists).sort((a, b) => a.createdAt - b.createdAt);
  if (lists.length < 2) return null;

  const id = "catalog-target";
  return el("label.select__wrap", { for: id }, [
    el("span.select__label", {}, ["Saving to"]),
    el(
      "select.select",
      {
        id,
        onChange: (e) => {
          dispatch({ type: A.LIST_ACTIVATED, listId: e.target.value });
          paint();
        },
      },
      lists.map((l) =>
        el("option", { value: l.id, selected: l.id === state.activeListId }, [l.name])
      )
    ),
  ]);
}

function SortSelect(paint) {
  const id = "catalog-sort";
  return el("label.select__wrap", { for: id }, [
    el("span.select__label", {}, ["Sort"]),
    el(
      "select.select",
      {
        id,
        onChange: (e) => {
          local.sort = e.target.value;
          paint();
        },
      },
      Object.entries(SORTS).map(([value, { label }]) =>
        el("option", { value, selected: local.sort === value }, [label])
      )
    ),
  ]);
}
