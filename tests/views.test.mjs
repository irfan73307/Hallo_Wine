import { JSDOM } from "jsdom";
import { readFileSync } from "fs";

let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${n}`); };

const dom = new JSDOM("<!DOCTYPE html><body><main id='main'></main><div id='toast-root'></div></body>", { url: "http://localhost/" });
global.window = dom.window;
global.document = dom.window.document;
global.Node = dom.window.Node;
global.DOMException = dom.window.DOMException;
global.HTMLElement = dom.window.HTMLElement;

const store = await import("../src/core/store.js");
const { CatalogView } = await import("../src/features/catalog/catalog.view.js");
const { WishlistView } = await import("../src/features/wishlist/wishlist.view.js");
const products = JSON.parse(readFileSync(new URL("../data/products.json", import.meta.url), "utf8"));

store.hydrate();
store.dispatch({ type: store.A.PRODUCTS_LOADED, products });

const main = document.getElementById("main");
main.replaceChildren(CatalogView());

const hearts = main.querySelectorAll(".heart");
ok("hearts rendered", hearts.length === 12);
ok("hearts are now ENABLED (milestone 2)", [...hearts].every(h => !h.disabled));
ok("target picker shown (2 seeded lists)", !!main.querySelector("#catalog-target"));

// Click the first heart
const activeId = store.getState().activeListId;
hearts[0].dispatchEvent(new dom.window.Event("click"));
ok("click adds to active list", store.getState().lists[activeId].items.length === 1);

// Re-render and confirm aria-pressed reflects saved state
main.replaceChildren(CatalogView());
const pressed = [...main.querySelectorAll(".heart")].filter(h => h.getAttribute("aria-pressed") === "true");
ok("aria-pressed reflects saved state", pressed.length === 1);

// Click again to remove
pressed[0].dispatchEvent(new dom.window.Event("click"));
ok("second click removes", store.getState().lists[activeId].items.length === 0);

// Wishlist view: empty state
main.replaceChildren(WishlistView());
ok("empty list shows empty state", !!main.querySelector(".empty"));
ok("list tabs rendered", main.querySelectorAll(".listtab").length === 2);

// Add items and re-render
store.dispatch({ type: store.A.ITEM_ADDED, listId: activeId, productId: "p-001" });
store.dispatch({ type: store.A.ITEM_ADDED, listId: activeId, productId: "p-006" }); // no image
store.dispatch({ type: store.A.ITEM_ADDED, listId: activeId, productId: "ghost-99" }); // no such product
main.replaceChildren(WishlistView());

ok("item rows rendered", main.querySelectorAll(".item").length === 3);
ok("missing product renders tombstone, no crash", main.querySelectorAll(".item--gone").length === 1);
ok("missing image falls back", main.querySelectorAll(".item__img--none").length === 1);
ok("note fields have aria-label", [...main.querySelectorAll(".item__note")].every(i => i.getAttribute("aria-label")));
ok("remove buttons have aria-label", [...main.querySelectorAll(".item__remove")].every(b => b.getAttribute("aria-label")));

// XSS through a user-authored list name
const { createList } = await import("../src/features/wishlist/wishlist.model.js");
const evil = createList('<img src=x onerror=alert(1)>');
store.dispatch({ type: store.A.LIST_CREATED, list: evil, activate: true });
main.replaceChildren(WishlistView());
ok("hostile list name does not inject an element", main.querySelectorAll("img[onerror]").length === 0);
ok("hostile name rendered as text", main.textContent.includes("<img src=x"));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
