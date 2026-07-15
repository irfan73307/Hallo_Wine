import * as storage from "./storage.js";
import { reducer, A } from "./reducer.js";
import { createList } from "../features/wishlist/wishlist.model.js";

/**
 * Thin shell around the reducer: holds state, dispatches, persists, notifies.
 * All transition logic lives in reducer.js so it stays pure and testable.
 */

const LISTS_KEY = "lists";
const ACTIVE_KEY = "activeList";

let state = {
  products: [],
  productsError: null,
  lists: {},
  activeListId: null,
  ui: { toast: null },
};

const subscribers = new Set();

export function subscribe(fn) {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

export function getState() {
  return state;
}

/** Actions that change persisted data. Toast/product actions don't touch disk. */
const PERSISTING = new Set([
  A.LIST_CREATED,
  A.LIST_DELETED,
  A.LIST_RENAMED,
  A.ITEM_ADDED,
  A.ITEM_REMOVED,
  A.ITEM_NOTE_SET,
]);

export function dispatch(action) {
  const prev = state;
  state = reducer(state, action);

  if (state === prev) return state; // no-op transition; skip persist + notify

  if (PERSISTING.has(action.type)) {
    const result = storage.write(LISTS_KEY, state.lists);
    if (!result.ok) {
      // Surface storage failure without recursing through dispatch.
      state = reducer(state, {
        type: A.TOAST_SHOWN,
        tone: "warn",
        message: storage.DEGRADE_MESSAGES[result.reason],
      });
    }
  }

  if (action.type === A.LIST_ACTIVATED || action.type === A.LIST_CREATED) {
    if (state.activeListId) storage.write(ACTIVE_KEY, { id: state.activeListId });
  }

  for (const fn of subscribers) fn(state);
  return state;
}

/** Shape-check on read: a corrupt or hand-edited payload must not crash boot. */
function sanitiseLists(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;

  const clean = {};
  for (const [id, list] of Object.entries(raw)) {
    if (!list || typeof list !== "object") continue;
    if (typeof list.name !== "string") continue;

    const items = Array.isArray(list.items) ? list.items : [];
    const seen = new Set();

    clean[id] = {
      id: String(list.id || id),
      name: list.name,
      createdAt: Number(list.createdAt) || Date.now(),
      items: items
        .filter((it) => it && typeof it.productId === "string")
        // Dedupe on read too: the invariant must hold even if disk disagrees.
        .filter((it) => (seen.has(it.productId) ? false : seen.add(it.productId)))
        .map((it) => ({
          productId: it.productId,
          addedAt: Number(it.addedAt) || Date.now(),
          note: typeof it.note === "string" ? it.note.slice(0, 200) : "",
        })),
    };
  }
  return clean;
}

function seedLists() {
  const everyday = createList("Everyday");
  const gifts = createList("Gift ideas");
  return { [everyday.id]: everyday, [gifts.id]: gifts };
}

export function hydrate() {
  const stored = sanitiseLists(storage.read(LISTS_KEY, null));
  const lists = stored && Object.keys(stored).length ? stored : seedLists();

  const activeStored = storage.read(ACTIVE_KEY, null);
  const storedId =
    activeStored && typeof activeStored.id === "string" ? activeStored.id : null;

  state = {
    ...state,
    lists,
    activeListId: storedId && lists[storedId] ? storedId : Object.keys(lists)[0],
  };

  const reason = storage.getDegradeReason();
  if (reason) {
    state = reducer(state, {
      type: A.TOAST_SHOWN,
      tone: "warn",
      message: storage.DEGRADE_MESSAGES[reason],
    });
  }

  for (const fn of subscribers) fn(state);
}

export { A };
