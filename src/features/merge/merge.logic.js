import { NOTE_MAX } from "../wishlist/wishlist.model.js";

/**
 * The merge rule, per Step 2.
 *
 * Union keyed on productId. On collision:
 *   - addedAt  -> min(a, b). Earliest provenance wins: "when did I first
 *                 want this" is the meaningful fact for a wishlist.
 *   - note     -> distinct non-empty notes joined; identical notes collapse.
 *
 * Properties this buys, each mapping to a required edge case:
 *   idempotent  merge(A, A) has the same items as A
 *   commutative merge(A, B) and merge(B, A) hold identical items
 *   identity    merge(A, empty) has the same items as A
 *
 * Pure: no store access, no I/O, no DOM. Inputs are never mutated.
 */

export const NOTE_JOINER = " · ";

/** @returns {{productId, addedAt, note}} */
function reconcile(a, b) {
  return {
    productId: a.productId,
    addedAt: Math.min(a.addedAt, b.addedAt),
    note: mergeNotes(a.note, b.note),
  };
}

/**
 * Distinct notes join; identical ones collapse. Compared case-insensitively
 * on trimmed text so "Gift" and "gift " don't both survive.
 */
export function mergeNotes(noteA = "", noteB = "") {
  const parts = [];
  const seen = new Set();

  for (const raw of [noteA, noteB]) {
    const value = String(raw ?? "").trim();
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(value);
  }

  return parts.join(NOTE_JOINER).slice(0, NOTE_MAX);
}

/**
 * @param {{items: Array}} listA
 * @param {{items: Array}} listB
 * @returns {Array} merged items, sorted by addedAt ascending
 */
export function mergeItems(listA, listB) {
  const byProduct = new Map();

  for (const item of listA?.items ?? []) {
    byProduct.set(item.productId, { ...item });
  }

  for (const item of listB?.items ?? []) {
    const existing = byProduct.get(item.productId);
    byProduct.set(
      item.productId,
      existing ? reconcile(existing, item) : { ...item }
    );
  }

  return [...byProduct.values()].sort(
    (x, y) => x.addedAt - y.addedAt || x.productId.localeCompare(y.productId)
  );
}

/**
 * Merge plus the metadata the preview needs. Computing this separately from
 * mergeItems would mean walking both lists twice and risking the summary
 * drifting from the actual result.
 *
 * @returns {{items, total, fromBoth, onlyA, onlyB, collisions}}
 */
export function planMerge(listA, listB) {
  const items = mergeItems(listA, listB);

  const idsA = new Set((listA?.items ?? []).map((i) => i.productId));
  const idsB = new Set((listB?.items ?? []).map((i) => i.productId));

  const collisions = [];
  for (const item of items) {
    if (idsA.has(item.productId) && idsB.has(item.productId)) {
      collisions.push(item.productId);
    }
  }

  return {
    items,
    total: items.length,
    fromBoth: collisions.length,
    onlyA: [...idsA].filter((id) => !idsB.has(id)).length,
    onlyB: [...idsB].filter((id) => !idsA.has(id)).length,
    collisions,
  };
}
