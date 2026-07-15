import { JSDOM } from "jsdom";

let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${n}`); };

function setup(storageImpl) {
  const dom = new JSDOM("<!DOCTYPE html><body><main id='main'></main></body>", { url: "http://localhost/" });
  global.window = dom.window;
  global.document = dom.window.document;
  global.Node = dom.window.Node;
  global.DOMException = dom.window.DOMException;
  if (storageImpl) Object.defineProperty(dom.window, "localStorage", { value: storageImpl, configurable: true });
  return dom;
}

// --- round trip + reload persistence ---
setup();
{
  const store = await import(`../src/core/store.js?v=${Date.now()}`);
  store.hydrate();
  const lid = Object.keys(store.getState().lists)[0];
  store.dispatch({ type: store.A.ITEM_ADDED, listId: lid, productId: "p-001" });
  const raw = window.localStorage.getItem("boutique:v1:lists");
  ok("write reached localStorage", !!raw && raw.includes("p-001"));
  ok("seeds two lists on first boot", Object.keys(store.getState().lists).length === 2);
}

// --- Section 7: corrupt JSON must not crash boot ---
setup();
window.localStorage.setItem("boutique:v1:lists", "{ this is not json ");
{
  const store = await import(`../src/core/store.js?v=${Date.now()}`);
  let threw = false;
  try { store.hydrate(); } catch { threw = true; }
  ok("corrupt payload does not throw", !threw);
  ok("corrupt payload boots to seeded lists", Object.keys(store.getState().lists).length === 2);
  ok("corrupt payload surfaces a toast", !!store.getState().ui.toast);
  const quarantined = Object.keys(window.localStorage).some(k => k.includes("corrupt"));
  ok("bad payload quarantined not discarded", quarantined);
}

// --- malformed-but-valid JSON (hand-edited) ---
setup();
window.localStorage.setItem("boutique:v1:lists", JSON.stringify({
  x: { id: "x", name: "Ok", createdAt: 1, items: [
    { productId: "p-1", addedAt: 1 },
    { productId: "p-1", addedAt: 2 },        // duplicate on disk
    { nonsense: true },                       // no productId
    "garbage",                                // not an object
  ]},
  y: { name: 12345 },                         // bad name type → dropped
}));
{
  const store = await import(`../src/core/store.js?v=${Date.now()}`);
  store.hydrate();
  const lists = store.getState().lists;
  ok("list with non-string name dropped", !lists.y);
  ok("disk duplicates deduped on read", lists.x.items.length === 1);
  ok("malformed items filtered out", lists.x.items[0].productId === "p-1");
}

// --- Section 7: localStorage throwing (disabled / quota) ---
const throwing = {
  getItem() { throw new Error("blocked"); },
  setItem() { throw new Error("blocked"); },
  removeItem() { throw new Error("blocked"); },
  key() { return null; }, length: 0, clear() {},
};
setup(throwing);
{
  const store = await import(`../src/core/store.js?v=${Date.now()}`);
  let threw = false;
  try {
    store.hydrate();
    const lid = Object.keys(store.getState().lists)[0];
    store.dispatch({ type: store.A.ITEM_ADDED, listId: lid, productId: "p-001" });
  } catch { threw = true; }
  ok("blocked storage does not throw", !threw);
  ok("blocked storage keeps state in memory", store.getState().lists[Object.keys(store.getState().lists)[0]].items.length === 1);
  ok("blocked storage warns the user", store.getState().ui.toast?.tone === "warn");
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
