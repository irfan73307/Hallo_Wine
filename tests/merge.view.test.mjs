import { JSDOM } from "jsdom";
import { readFileSync } from "fs";

let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${n}`); };

const dom = new JSDOM(
  "<!DOCTYPE html><body><main id='main'></main><div id='toast-root'></div></body>",
  { url: "http://localhost/" }
);
global.window = dom.window;
global.document = dom.window.document;
global.Node = dom.window.Node;
global.DOMException = dom.window.DOMException;
global.HTMLElement = dom.window.HTMLElement;

const store = await import("../src/core/store.js");
const { MergeView } = await import("../src/features/merge/merge.view.js");
const { createList, addItem } = await import("../src/features/wishlist/wishlist.model.js");
const products = JSON.parse(readFileSync(new URL("../data/products.json", import.meta.url), "utf8"));

const click = (node) => node.dispatchEvent(new dom.window.Event("click"));
const main = document.getElementById("main");

store.hydrate();
store.dispatch({ type: store.A.PRODUCTS_LOADED, products });

// Seed two overlapping lists
const stateLists = Object.values(store.getState().lists);
const A_ID = stateLists[0].id;
const B_ID = stateLists[1].id;

store.dispatch({ type: store.A.ITEM_ADDED, listId: A_ID, productId: "p-001" });
store.dispatch({ type: store.A.ITEM_ADDED, listId: A_ID, productId: "p-002" });
store.dispatch({ type: store.A.ITEM_ADDED, listId: B_ID, productId: "p-002" }); // overlap
store.dispatch({ type: store.A.ITEM_ADDED, listId: B_ID, productId: "p-003" });

main.replaceChildren(MergeView());

ok("two source pickers rendered", !!main.querySelector("#merge-a") && !!main.querySelector("#merge-b"));
ok("name field rendered", !!main.querySelector("#merge-name"));

const submit = main.querySelector(".merge__foot .btn");
ok("submit disabled with no name", submit.disabled === true);

// Type a name
const nameInput = main.querySelector("#merge-name");
nameInput.value = "Everything";
nameInput.dispatchEvent(new dom.window.Event("input"));
ok("submit enabled once named", submit.disabled === false);
ok("hint previews the combined count (3)", main.querySelector(".merge__hint").textContent.includes("3"));

// Self-merge must be blocked in the UI
const selectB = main.querySelector("#merge-b");
selectB.value = A_ID;
selectB.dispatchEvent(new dom.window.Event("change"));
ok("self-merge disables submit", submit.disabled === true);
ok("self-merge explains why", main.querySelector(".merge__hint").textContent.toLowerCase().includes("different"));

// Restore a valid pair
selectB.value = B_ID;
selectB.dispatchEvent(new dom.window.Event("change"));
ok("valid pair re-enables submit", submit.disabled === false);

// Duplicate name must be rejected before preview opens
const existingName = store.getState().lists[A_ID].name;
nameInput.value = existingName;
nameInput.dispatchEvent(new dom.window.Event("input"));
click(submit);
ok("duplicate name blocks preview", !document.querySelector(".overlay"));
ok("duplicate name shows inline error", !!main.querySelector(".field__error").textContent);

// Valid name opens the preview
nameInput.value = "Everything";
nameInput.dispatchEvent(new dom.window.Event("input"));
click(submit);

const overlay = document.querySelector(".overlay");
ok("preview modal opens", !!overlay);
ok("preview is a labelled dialog", overlay.querySelector('[role="dialog"][aria-modal="true"]')?.getAttribute("aria-labelledby"));
ok("preview lists 3 items", overlay.querySelectorAll(".preview__item").length === 3);
ok("preview tags the shared item", overlay.querySelectorAll(".preview__tag").length === 1);
ok("preview shows combined total", overlay.querySelector(".preview__total dd").textContent === "3");

// Nothing committed until confirm
const listCountBefore = Object.keys(store.getState().lists).length;
ok("preview alone creates nothing", listCountBefore === 2);

// Confirm
const confirmBtn = [...overlay.querySelectorAll(".modal__actions .btn")].find(b => !b.className.includes("ghost"));
click(confirmBtn);

const after = store.getState();
const merged = Object.values(after.lists).find(l => l.name === "Everything");
ok("confirm creates the merged list", !!merged);
ok("merged list has 3 items", merged.items.length === 3);
ok("merged list matches preview total", merged.items.length === 3);
ok("sources left intact — A still has 2", after.lists[A_ID].items.length === 2);
ok("sources left intact — B still has 2", after.lists[B_ID].items.length === 2);
ok("merged list becomes active", after.activeListId === merged.id);
ok("confirm closes the modal", !document.querySelector(".overlay"));
ok("merge persisted to storage", (window.localStorage.getItem("boutique:v1:lists") || "").includes("Everything"));

// Merged content correctness
const ids = merged.items.map(i => i.productId).sort().join(",");
ok("merged content is the union", ids === "p-001,p-002,p-003");

// Escape closes without committing
main.replaceChildren(MergeView());
const n2 = main.querySelector("#merge-name");
n2.value = "Another";
n2.dispatchEvent(new dom.window.Event("input"));
click(main.querySelector(".merge__foot .btn"));
ok("second preview opens", !!document.querySelector(".overlay"));

const before = Object.keys(store.getState().lists).length;
document.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
ok("Escape closes the preview", !document.querySelector(".overlay"));
ok("Escape commits nothing", Object.keys(store.getState().lists).length === before);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
