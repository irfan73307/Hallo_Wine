import { el, formatPrice } from "../../core/dom.js";
import { getState, dispatch, A } from "../../core/store.js";
import { createList } from "../wishlist/wishlist.model.js";
import { validateListName } from "../wishlist/wishlist.validate.js";
import { planMerge } from "./merge.logic.js";
import { EmptyState } from "../../components/EmptyState.js";
import { Modal } from "../../components/Modal.js";
import { navigate } from "../../core/router.js";

// View-local: selection shouldn't survive a reload or leak into the store.
const local = { sourceA: null, sourceB: null, name: "" };

export function MergeView() {
  const state = getState();
  const lists = Object.values(state.lists).sort((a, b) => a.createdAt - b.createdAt);

  const root = el("div.view", {}, [
    el("p.eyebrow", {}, ["Combine"]),
    el("h1.view__title", {}, ["Combine two lists"]),
    el("p.view__lede", {}, [
      "Pick two lists and we'll build a third from both. Nothing is removed — " +
        "the originals stay exactly as they are.",
    ]),
  ]);

  if (lists.length < 2) {
    root.append(
      EmptyState({
        title: "You need two lists to combine",
        body:
          lists.length === 1
            ? "Create a second list, then come back."
            : "Create a couple of lists first.",
        actionLabel: "Go to your lists",
        onAction: () => navigate("/lists"),
      })
    );
    return root;
  }

  // Default to the first two distinct lists; re-validate against current state
  // in case a selected list was deleted since last render.
  if (!lists.some((l) => l.id === local.sourceA)) local.sourceA = lists[0].id;
  if (!lists.some((l) => l.id === local.sourceB) || local.sourceB === local.sourceA) {
    local.sourceB = lists.find((l) => l.id !== local.sourceA)?.id ?? null;
  }

  root.append(MergeForm(lists));
  return root;
}

function MergeForm(lists) {
  const nameError = el("p.field__error", { role: "alert" });
  const hint = el("p.merge__hint", { role: "status" });
  const submit = el("button.btn", { type: "button" }, ["Preview the combined list"]);

  const nameInput = el("input.field__input", {
    id: "merge-name",
    type: "text",
    maxLength: 60,
    value: local.name,
    placeholder: "Everything",
    "aria-describedby": "merge-name-error",
    onInput: (e) => {
      local.name = e.target.value;
      nameError.textContent = "";
      e.target.removeAttribute("aria-invalid");
      refresh();
    },
  });
  nameError.id = "merge-name-error";

  /**
   * Self-merge is blocked here, not in the logic. mergeItems handles A∪A
   * correctly (it's idempotent, and tested), but offering it as an action is
   * meaningless — so the UI refuses while the logic stays sound.
   */
  const refresh = () => {
    const sameList = local.sourceA === local.sourceB;
    const named = local.name.trim().length > 0;

    submit.disabled = sameList || !named;

    if (sameList) {
      hint.textContent = "Pick two different lists.";
    } else if (!named) {
      hint.textContent = "Name the new list to continue.";
    } else {
      const state = getState();
      const plan = planMerge(state.lists[local.sourceA], state.lists[local.sourceB]);
      hint.textContent = `${plan.total} ${plan.total === 1 ? "item" : "items"} in the combined list.`;
    }
  };

  const picker = (side) =>
    el("label.select__wrap", { for: `merge-${side}` }, [
      el("span.select__label", {}, [side === "a" ? "First list" : "Second list"]),
      el(
        "select.select",
        {
          id: `merge-${side}`,
          onChange: (e) => {
            local[side === "a" ? "sourceA" : "sourceB"] = e.target.value;
            refresh();
          },
        },
        lists.map((l) =>
          el(
            "option",
            {
              value: l.id,
              selected: l.id === (side === "a" ? local.sourceA : local.sourceB),
            },
            [`${l.name} (${l.items.length})`]
          )
        )
      ),
    ]);

  submit.addEventListener("click", () => {
    const state = getState();
    const existing = Object.values(state.lists).map((l) => l.name);
    const result = validateListName(local.name, existing);

    if (!result.valid) {
      nameError.textContent = result.error;
      nameInput.setAttribute("aria-invalid", "true");
      nameInput.focus();
      return;
    }

    openPreview(
      state.lists[local.sourceA],
      state.lists[local.sourceB],
      result.value
    );
  });

  const form = el("div.merge", {}, [
    el("div.merge__row", {}, [picker("a"), el("span.merge__plus", { "aria-hidden": "true" }, ["+"]), picker("b")]),
    el("div.field.merge__name", {}, [
      el("label.field__label", { for: "merge-name" }, ["Name the combined list"]),
      nameInput,
      nameError,
    ]),
    el("div.merge__foot", {}, [hint, submit]),
  ]);

  refresh();
  return form;
}

/**
 * Preview before committing. Merge feels destructive even though it isn't,
 * and an un-confirmed preview is the cheapest possible undo.
 */
function openPreview(listA, listB, name) {
  const state = getState();
  const plan = planMerge(listA, listB);
  const byId = new Map(state.products.map((p) => [p.id, p]));
  const collisions = new Set(plan.collisions);

  const summary = el("dl.preview__stats", {}, [
    el("div", {}, [el("dt", {}, ["Only in " + listA.name]), el("dd", {}, [String(plan.onlyA)])]),
    el("div", {}, [el("dt", {}, ["Only in " + listB.name]), el("dd", {}, [String(plan.onlyB)])]),
    el("div", {}, [el("dt", {}, ["In both"]), el("dd", {}, [String(plan.fromBoth)])]),
    el("div.preview__total", {}, [el("dt", {}, ["Combined total"]), el("dd", {}, [String(plan.total)])]),
  ]);

  const rows = plan.items.map((item) => {
    const product = byId.get(item.productId);
    const shared = collisions.has(item.productId);
    return el("li.preview__item", {}, [
      el("span.preview__name", {}, [product ? product.name : "Unavailable product"]),
      el("span.preview__meta", {}, [
        product ? formatPrice(product.price, product.currency) : item.productId,
      ]),
      shared
        ? el("span.preview__tag", { title: "This was in both lists" }, ["In both"])
        : null,
    ]);
  });

  const body = plan.total
    ? el("div", {}, [summary, el("ul.preview__list", {}, rows)])
    : el("div", {}, [
        summary,
        el("p", {}, ["Both lists are empty, so the combined list will be empty too."]),
      ]);

  Modal({
    title: `“${name}” — preview`,
    body,
    confirmLabel: plan.total ? `Create list with ${plan.total} ${plan.total === 1 ? "item" : "items"}` : "Create empty list",
    onConfirm: () => {
      // Re-validate at commit: the modal is async and a list with this name
      // could have appeared since the preview opened.
      const names = Object.values(getState().lists).map((l) => l.name);
      const check = validateListName(name, names);
      if (!check.valid) {
        dispatch({ type: A.TOAST_SHOWN, tone: "warn", message: check.error });
        return;
      }

      const merged = createList(check.value, plan.items);
      dispatch({ type: A.LIST_CREATED, list: merged, activate: true });
      dispatch({
        type: A.TOAST_SHOWN,
        message: `Created “${check.value}” with ${plan.total} ${plan.total === 1 ? "item" : "items"}. Both originals are unchanged.`,
      });

      local.name = "";
      navigate("/lists");
    },
  });
}
