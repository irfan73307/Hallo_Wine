import { el, formatPrice, escapeHtml } from "../../core/dom.js";
import { getState, dispatch, A } from "../../core/store.js";
import { createList } from "./wishlist.model.js";
import { validateListName, validateNote } from "./wishlist.validate.js";
import { EmptyState } from "../../components/EmptyState.js";
import { Modal } from "../../components/Modal.js";
import { navigate } from "../../core/router.js";

export function WishlistView() {
  const state = getState();
  const lists = Object.values(state.lists).sort((a, b) => a.createdAt - b.createdAt);
  const active = state.lists[state.activeListId] || lists[0] || null;

  const root = el("div.view", {}, [
    el("p.eyebrow", {}, ["Saved"]),
    el("h1.view__title", {}, ["Your lists"]),
    el("p.view__lede", {}, [
      "Keep as many lists as you like. When two overlap, combine them.",
    ]),
  ]);

  root.append(ListBar(lists, active));

  if (!active) {
    root.append(
      EmptyState({
        title: "No lists yet",
        body: "Create one to start saving things you like.",
      })
    );
    return root;
  }

  root.append(
    active.items.length ? ItemTable(active, state.products) : EmptyListState()
  );

  return root;
}

function ListBar(lists, active) {
  const tabs = el(
    "div.listbar__tabs",
    { role: "tablist", "aria-label": "Your lists" },
    lists.map((list) =>
      el(
        "button.listtab",
        {
          type: "button",
          role: "tab",
          "aria-selected": String(active?.id === list.id),
          onClick: () => dispatch({ type: A.LIST_ACTIVATED, listId: list.id }),
        },
        [
          el("span", {}, [list.name]),
          el("span.listtab__count", {}, [String(list.items.length)]),
        ]
      )
    )
  );

  const actions = el("div.listbar__actions", {}, [
    el(
      "button.btn.btn--ghost",
      { type: "button", onClick: openCreateDialog },
      ["New list"]
    ),
    active
      ? el(
          "button.btn.btn--ghost",
          { type: "button", onClick: () => openDeleteDialog(active) },
          ["Delete"]
        )
      : null,
  ]);

  return el("div.listbar", {}, [tabs, actions]);
}

function openCreateDialog() {
  const existing = Object.values(getState().lists).map((l) => l.name);
  const inputId = "new-list-name";
  const errorId = "new-list-error";

  const error = el("p.field__error", { id: errorId, role: "alert" });
  const input = el("input.field__input", {
    id: inputId,
    type: "text",
    maxLength: 60, // above NAME_MAX so validation explains rather than truncates
    placeholder: "Birthday, Kitchen, Someday…",
    "aria-describedby": errorId,
  });

  const body = el("div.field", {}, [
    el("label.field__label", { for: inputId }, ["List name"]),
    input,
    error,
  ]);

  const submit = () => {
    const result = validateListName(input.value, existing);
    if (!result.valid) {
      error.textContent = result.error;
      input.setAttribute("aria-invalid", "true");
      input.focus();
      return false; // veto: hold the dialog open
    }
    dispatch({
      type: A.LIST_CREATED,
      list: createList(result.value),
      activate: true,
    });
    return true;
  };

  const modal = Modal({
    title: "New list",
    body,
    confirmLabel: "Create list",
    onConfirm: submit,
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (submit() !== false) modal.close();
    }
  });
  input.addEventListener("input", () => {
    error.textContent = "";
    input.removeAttribute("aria-invalid");
  });
}

function openDeleteDialog(list) {
  Modal({
    title: `Delete “${list.name}”?`,
    tone: "danger",
    body: el("p", {}, [
      list.items.length
        ? `This removes the list and its ${list.items.length} saved ${
            list.items.length === 1 ? "item" : "items"
          }. It can't be undone.`
        : "This removes the empty list. It can't be undone.",
    ]),
    confirmLabel: "Delete list",
    onConfirm: () => {
      dispatch({ type: A.LIST_DELETED, listId: list.id });
      dispatch({
        type: A.TOAST_SHOWN,
        message: `Deleted “${list.name}”.`,
      });
    },
  });
}

function EmptyListState() {
  return EmptyState({
    title: "Nothing saved here yet",
    body: "Browse the shop and tap the heart on anything you like.",
    actionLabel: "Go to the shop",
    onAction: () => navigate("/"),
  });
}

function ItemTable(list, products) {
  const byId = new Map(products.map((p) => [p.id, p]));

  return el(
    "ul.items",
    { "aria-label": `Items in ${list.name}` },
    [...list.items]
      .sort((a, b) => a.addedAt - b.addedAt)
      .map((item) => ItemRow(list, item, byId.get(item.productId)))
  );
}

/**
 * A saved item whose product has vanished from the catalogue renders as a
 * tombstone with a remove action — never a crash, never a silent drop.
 */
function ItemRow(list, item, product) {
  if (!product) {
    return el("li.item.item--gone", {}, [
      el("div.item__body", {}, [
        el("p.item__name", {}, ["This product is no longer available"]),
        el("p.item__meta", {}, [`Reference: ${item.productId}`]),
      ]),
      RemoveButton(list, item, "this item"),
    ]);
  }

  const media = product.image
    ? el("img.item__img", {
        src: product.image,
        alt: "",
        loading: "lazy",
        onError: (e) => e.target.replaceWith(el("div.item__img.item__img--none")),
      })
    : el("div.item__img.item__img--none");

  return el("li.item", {}, [
    media,
    el("div.item__body", {}, [
      el("p.item__name", {}, [product.name]),
      el("p.item__meta", {}, [
        formatPrice(product.price, product.currency),
        " · saved ",
        new Date(item.addedAt).toLocaleDateString(),
      ]),
      NoteField(list, item, product),
    ]),
    RemoveButton(list, item, product.name),
  ]);
}

function NoteField(list, item, product) {
  const id = `note-${list.id}-${item.productId}`;
  const error = el("p.field__error", { role: "alert" });

  const input = el("input.item__note", {
    id,
    type: "text",
    value: item.note || "",
    maxLength: 240,
    placeholder: "Add a note",
    "aria-label": `Note for ${product.name}`,
    onChange: (e) => {
      const result = validateNote(e.target.value);
      if (!result.valid) {
        error.textContent = result.error;
        return;
      }
      error.textContent = "";
      dispatch({
        type: A.ITEM_NOTE_SET,
        listId: list.id,
        productId: item.productId,
        note: result.value,
      });
    },
  });

  return el("div.item__notewrap", {}, [input, error]);
}

function RemoveButton(list, item, label) {
  return el(
    "button.item__remove",
    {
      type: "button",
      "aria-label": `Remove ${label} from ${list.name}`,
      title: "Remove",
      onClick: () =>
        dispatch({
          type: A.ITEM_REMOVED,
          listId: list.id,
          productId: item.productId,
        }),
    },
    ["×"]
  );
}
