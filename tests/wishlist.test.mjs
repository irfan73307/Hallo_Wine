import { reducer, A } from "../src/core/reducer.js";
import * as model from "../src/features/wishlist/wishlist.model.js";
import { validateListName, validateNote } from "../src/features/wishlist/wishlist.validate.js";

let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}`); };

const base = () => {
  const a = model.createList("Everyday");
  return { products: [], productsError: null, lists: { [a.id]: a }, activeListId: a.id, ui: { toast: null } };
};

// --- model purity ---
const l0 = model.createList("Test");
const l1 = model.addItem(l0, "p-001");
ok("addItem returns new object (pure)", l1 !== l0 && l0.items.length === 0 && l1.items.length === 1);

// --- Section 7: adding a product already in the list ---
const l2 = model.addItem(l1, "p-001");
ok("re-add is identity, not a duplicate", l2 === l1 && l2.items.length === 1);

// --- Section 7: rapid repeated add/remove, no lost/dupe state ---
let s = base();
const lid = Object.keys(s.lists)[0];
for (let i = 0; i < 50; i++) {
  s = reducer(s, { type: A.ITEM_ADDED, listId: lid, productId: "p-001" });
  s = reducer(s, { type: A.ITEM_REMOVED, listId: lid, productId: "p-001" });
}
s = reducer(s, { type: A.ITEM_ADDED, listId: lid, productId: "p-001" });
ok("50 rapid add/remove cycles → exactly 1 item", s.lists[lid].items.length === 1);

// --- Section 7: removing last item → empty list, not undefined ---
s = reducer(s, { type: A.ITEM_REMOVED, listId: lid, productId: "p-001" });
ok("removing last item leaves empty array", Array.isArray(s.lists[lid].items) && s.lists[lid].items.length === 0);

// --- reducer no-op returns same reference (drives persist/notify skip) ---
const before = s;
const after = reducer(s, { type: A.ITEM_REMOVED, listId: lid, productId: "nope" });
ok("no-op transition returns identical reference", before === after);

// --- deleting the active list must not dangle activeListId ---
let d = base();
const only = Object.keys(d.lists)[0];
const second = model.createList("Gifts");
d = reducer(d, { type: A.LIST_CREATED, list: second, activate: false });
d = reducer(d, { type: A.LIST_DELETED, listId: only });
ok("deleting active list reassigns activeListId", d.activeListId === second.id && !d.lists[only]);

// --- deleting the last remaining list → activeListId null, no crash ---
d = reducer(d, { type: A.LIST_DELETED, listId: second.id });
ok("deleting final list → activeListId null", d.activeListId === null && Object.keys(d.lists).length === 0);

// --- unknown list is a no-op, not a throw ---
let g = base();
const g2 = reducer(g, { type: A.ITEM_ADDED, listId: "ghost", productId: "p-001" });
ok("action against unknown list is a safe no-op", g2 === g);

// --- validation ---
ok("empty name rejected", !validateListName("   ", []).valid);
ok("51 chars rejected", !validateListName("x".repeat(51), []).valid);
ok("50 chars accepted", validateListName("x".repeat(50), []).valid);
ok("duplicate rejected case-insensitively", !validateListName("everyday", ["Everyday"]).valid);
ok("control chars rejected", !validateListName("bad\u0000name", []).valid);
ok("valid name trimmed", validateListName("  Birthday  ", []).value === "Birthday");
ok("rename-to-self allowed via ignore", validateListName("Everyday", ["Everyday"], { ignore: "Everyday" }).valid);
ok("note over 200 rejected", !validateNote("x".repeat(201)).valid);

// --- note truncation at the model boundary ---
const noteList = model.addItem(model.createList("N"), "p-1", "y".repeat(500));
ok("model caps note at 200", noteList.items[0].note.length === 200);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
