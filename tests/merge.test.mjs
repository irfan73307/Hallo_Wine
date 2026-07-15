import { mergeItems, planMerge, mergeNotes, NOTE_JOINER } from "../src/features/merge/merge.logic.js";

let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${n}`); };

const item = (productId, addedAt, note = "") => ({ productId, addedAt, note });
const list = (name, items) => ({ id: name, name, createdAt: 0, items });

const ids = (items) => items.map((i) => i.productId).sort().join(",");

// ---- Section 8: no overlap → union is correct and complete ----
{
  const a = list("A", [item("p-1", 100), item("p-2", 200)]);
  const b = list("B", [item("p-3", 300), item("p-4", 400)]);
  const m = mergeItems(a, b);
  ok("no overlap → all four items present", m.length === 4);
  ok("no overlap → union is exactly A ∪ B", ids(m) === "p-1,p-2,p-3,p-4");
  ok("no overlap → no addedAt altered", m.every((i) => [100, 200, 300, 400].includes(i.addedAt)));
}

// ---- Section 8: overlap → conflict rule applied ----
{
  const a = list("A", [item("p-1", 500, "for the kitchen"), item("p-2", 200)]);
  const b = list("B", [item("p-1", 100, "birthday"), item("p-3", 300)]);
  const m = mergeItems(a, b);
  const p1 = m.find((i) => i.productId === "p-1");

  ok("overlap → deduped to 3 items", m.length === 3);
  ok("overlap → earliest addedAt wins (100, not 500)", p1.addedAt === 100);
  ok("overlap → both notes preserved", p1.note.includes("for the kitchen") && p1.note.includes("birthday"));
  ok("overlap → notes joined with separator", p1.note.includes(NOTE_JOINER));
}

// ---- Section 7: all items shared ----
{
  const a = list("A", [item("p-1", 100), item("p-2", 200)]);
  const b = list("B", [item("p-1", 50), item("p-2", 250)]);
  const m = mergeItems(a, b);
  ok("full overlap → 2 items, not 4", m.length === 2);
  const p1 = m.find((i) => i.productId === "p-1");
  const p2 = m.find((i) => i.productId === "p-2");
  ok("full overlap → p-1 takes earliest (50)", p1.addedAt === 50);
  ok("full overlap → p-2 takes earliest (200)", p2.addedAt === 200);
}

// ---- Section 7: merging a list with itself (idempotent) ----
{
  const a = list("A", [item("p-1", 100, "note"), item("p-2", 200)]);
  const m = mergeItems(a, a);
  ok("self-merge → item count unchanged", m.length === a.items.length);
  ok("self-merge → same product ids", ids(m) === ids(a.items));
  ok("self-merge → note not duplicated", m.find((i) => i.productId === "p-1").note === "note");
  ok("self-merge → addedAt unchanged", m.find((i) => i.productId === "p-1").addedAt === 100);
}

// ---- Section 7: merging with an empty list (identity) ----
{
  const a = list("A", [item("p-1", 100), item("p-2", 200)]);
  const empty = list("E", []);
  ok("A ∪ ∅ → equals A", ids(mergeItems(a, empty)) === ids(a.items));
  ok("∅ ∪ A → equals A", ids(mergeItems(empty, a)) === ids(a.items));
  ok("∅ ∪ ∅ → empty, no crash", mergeItems(empty, empty).length === 0);
}

// ---- commutativity ----
{
  const a = list("A", [item("p-1", 500, "kitchen"), item("p-2", 200)]);
  const b = list("B", [item("p-1", 100, "birthday"), item("p-3", 300)]);
  const ab = mergeItems(a, b);
  const ba = mergeItems(b, a);
  ok("commutative → same ids either direction", ids(ab) === ids(ba));
  ok("commutative → same addedAt either direction",
    ab.find(i => i.productId === "p-1").addedAt === ba.find(i => i.productId === "p-1").addedAt);
}

// ---- purity: inputs must not be mutated ----
{
  const a = list("A", [item("p-1", 100, "x")]);
  const b = list("B", [item("p-1", 50, "y")]);
  const snapshotA = JSON.stringify(a);
  const snapshotB = JSON.stringify(b);
  const m = mergeItems(a, b);
  m[0].note = "MUTATED";
  m[0].addedAt = 999;
  ok("source A not mutated", JSON.stringify(a) === snapshotA);
  ok("source B not mutated", JSON.stringify(b) === snapshotB);
}

// ---- sort order ----
{
  const a = list("A", [item("p-9", 900), item("p-1", 100)]);
  const b = list("B", [item("p-5", 500)]);
  const m = mergeItems(a, b);
  ok("result sorted by addedAt ascending", m[0].addedAt === 100 && m[1].addedAt === 500 && m[2].addedAt === 900);
}

// ---- tie-break on identical addedAt is deterministic ----
{
  const a = list("A", [item("p-b", 100), item("p-a", 100)]);
  const b = list("B", []);
  const m1 = mergeItems(a, b);
  const m2 = mergeItems(a, b);
  ok("identical addedAt → deterministic order", ids(m1) === ids(m2) && m1[0].productId === "p-a");
}

// ---- note handling ----
{
  ok("identical notes collapse", mergeNotes("gift", "gift") === "gift");
  ok("identical notes collapse case/space-insensitively", mergeNotes("Gift", " gift ") === "Gift");
  ok("empty + note → note", mergeNotes("", "gift") === "gift");
  ok("note + empty → note", mergeNotes("gift", "") === "gift");
  ok("empty + empty → empty", mergeNotes("", "") === "");
  ok("distinct notes join", mergeNotes("a", "b") === `a${NOTE_JOINER}b`);
  ok("joined notes capped at 200", mergeNotes("x".repeat(150), "y".repeat(150)).length === 200);
}

// ---- planMerge summary must match the actual result ----
{
  const a = list("A", [item("p-1", 100), item("p-2", 200)]);
  const b = list("B", [item("p-1", 50), item("p-3", 300)]);
  const plan = planMerge(a, b);
  ok("plan.total matches items length", plan.total === plan.items.length && plan.total === 3);
  ok("plan.fromBoth counts collisions", plan.fromBoth === 1);
  ok("plan.onlyA correct", plan.onlyA === 1);
  ok("plan.onlyB correct", plan.onlyB === 1);
  ok("plan arithmetic is consistent", plan.onlyA + plan.onlyB + plan.fromBoth === plan.total);
}

// ---- planMerge on self ----
{
  const a = list("A", [item("p-1", 100), item("p-2", 200)]);
  const plan = planMerge(a, a);
  ok("self-merge plan → every item is a collision", plan.fromBoth === 2 && plan.onlyA === 0 && plan.onlyB === 0);
}

// ---- defensive: null/undefined lists ----
{
  ok("null lists → empty, no crash", mergeItems(null, undefined).length === 0);
  ok("null + real list → real list", mergeItems(null, list("B", [item("p-1", 1)])).length === 1);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
