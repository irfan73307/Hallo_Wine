import * as model from "../features/wishlist/wishlist.model.js";

/**
 * The single writer. Pure: (state, action) -> state. No I/O, no notify.
 * Persistence and subscriber notification are the store's job, not the
 * reducer's — that separation is what makes every transition testable.
 */

export const A = {
  PRODUCTS_LOADED: "products/loaded",
  PRODUCTS_FAILED: "products/failed",

  LIST_CREATED: "lists/created",
  LIST_DELETED: "lists/deleted",
  LIST_RENAMED: "lists/renamed",
  LIST_ACTIVATED: "lists/activated",

  ITEM_ADDED: "items/added",
  ITEM_REMOVED: "items/removed",
  ITEM_NOTE_SET: "items/noteSet",

  TOAST_SHOWN: "ui/toastShown",
  TOAST_CLEARED: "ui/toastCleared",
};

export function reducer(state, action) {
  switch (action.type) {
    case A.PRODUCTS_LOADED:
      return { ...state, products: action.products, productsError: null };

    case A.PRODUCTS_FAILED:
      return { ...state, productsError: action.message };

    case A.LIST_CREATED: {
      const list = action.list;
      return {
        ...state,
        lists: { ...state.lists, [list.id]: list },
        activeListId: action.activate ? list.id : state.activeListId,
      };
    }

    case A.LIST_DELETED: {
      if (!state.lists[action.listId]) return state;
      const lists = { ...state.lists };
      delete lists[action.listId];

      // Never leave activeListId dangling at a deleted list.
      const activeListId =
        state.activeListId === action.listId
          ? Object.keys(lists)[0] ?? null
          : state.activeListId;

      return { ...state, lists, activeListId };
    }

    case A.LIST_RENAMED: {
      const list = state.lists[action.listId];
      if (!list) return state;
      return {
        ...state,
        lists: { ...state.lists, [list.id]: model.renameList(list, action.name) },
      };
    }

    case A.LIST_ACTIVATED:
      if (!state.lists[action.listId]) return state;
      return { ...state, activeListId: action.listId };

    case A.ITEM_ADDED: {
      const list = state.lists[action.listId];
      if (!list) return state;
      const next = model.addItem(list, action.productId, action.note ?? "");
      if (next === list) return state; // already present — identity, not a dupe
      return { ...state, lists: { ...state.lists, [list.id]: next } };
    }

    case A.ITEM_REMOVED: {
      const list = state.lists[action.listId];
      if (!list) return state;
      const next = model.removeItem(list, action.productId);
      if (next === list) return state;
      return { ...state, lists: { ...state.lists, [list.id]: next } };
    }

    case A.ITEM_NOTE_SET: {
      const list = state.lists[action.listId];
      if (!list) return state;
      const next = model.setNote(list, action.productId, action.note);
      if (next === list) return state;
      return { ...state, lists: { ...state.lists, [list.id]: next } };
    }

    case A.TOAST_SHOWN:
      return {
        ...state,
        ui: {
          ...state.ui,
          toast: { message: action.message, tone: action.tone ?? "info", at: Date.now() },
        },
      };

    case A.TOAST_CLEARED:
      return { ...state, ui: { ...state.ui, toast: null } };

    default:
      return state;
  }
}
