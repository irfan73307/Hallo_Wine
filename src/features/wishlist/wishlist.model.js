/**
 * Pure list/item operations. No store access, no I/O, no DOM.
 * Every function returns new objects — the reducer owns all mutation.
 */

export const NOTE_MAX = 200;
export const NAME_MAX = 50;

/**
 * Collision-free enough for a single-browser app; avoids pulling in a uuid dep.
 */
export function makeListId(name) {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  return `${slug || "list"}-${Date.now().toString(36)}`;
}

export function createList(name, items = []) {
  return {
    id: makeListId(name),
    name: name.trim(),
    createdAt: Date.now(),
    items: [...items],
  };
}

export function findItem(list, productId) {
  return list.items.find((it) => it.productId === productId) || null;
}

export function hasItem(list, productId) {
  return list.items.some((it) => it.productId === productId);
}

/**
 * Adding a product already present is a required edge case. It is a no-op on
 * identity, not a duplicate and not an error — the same dedupe-by-productId
 * invariant the merge rule depends on.
 */
export function addItem(list, productId, note = "") {
  if (hasItem(list, productId)) return list;
  return {
    ...list,
    items: [
      ...list.items,
      { productId, addedAt: Date.now(), note: note.slice(0, NOTE_MAX) },
    ],
  };
}

export function removeItem(list, productId) {
  if (!hasItem(list, productId)) return list;
  return { ...list, items: list.items.filter((it) => it.productId !== productId) };
}

export function setNote(list, productId, note) {
  if (!hasItem(list, productId)) return list;
  return {
    ...list,
    items: list.items.map((it) =>
      it.productId === productId ? { ...it, note: note.slice(0, NOTE_MAX) } : it
    ),
  };
}

export function renameList(list, name) {
  return { ...list, name: name.trim() };
}

/** Which lists contain this product — drives the heart's saved state. */
export function listsContaining(lists, productId) {
  return Object.values(lists).filter((l) => hasItem(l, productId));
}
