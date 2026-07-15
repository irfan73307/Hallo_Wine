# Hallow & Vine

A static e-commerce storefront with mergeable wishlists. No backend, no build
step — clone it, serve the folder, done.

## The merge rule

Two lists combine into a **new third list**. The originals are never touched.

Union keyed on `productId`. When the same product is in both lists:

| Field | Rule | Why |
| --- | --- | --- |
| `addedAt` | earliest of the two | "When did I first want this" is the meaningful fact for a wishlist |
| `note` | distinct notes joined with ` · `; identical notes collapse | Losing a note silently is worse than a slightly long one |

This makes merge **idempotent** (`A ∪ A` = `A`), **commutative** (`A ∪ B` and
`B ∪ A` hold identical items), and **identity-preserving** (`A ∪ ∅` = `A`).
All three are covered by tests.

Merging a list with itself is blocked in the UI — it's a meaningless action —
but the logic handles it correctly regardless. Defence at both layers.

## Running locally

Needs an HTTP origin; ES modules and `fetch` don't work over `file://`.

```
python3 -m http.server 8080
# → http://localhost:8080
```

## Deploying to GitHub Pages

Push to `main`. `.github/workflows/deploy.yml` runs the test suite and deploys
only if it passes — a red suite never reaches production.

One-time setup: **Settings → Pages → Source → GitHub Actions**.

Two details that matter on Pages:

- **`.nojekyll`** is committed. Without it Pages runs Jekyll, which ignores
  directories beginning with `_` and can interfere with a plain static site.
- **All paths are relative**, so the site works from `/your-repo-name/` and
  not just a domain root.

Routing is hash-based (`#/lists`, `#/merge`) specifically so deep links and
refreshes don't 404 on a static host with no rewrite rules.

Deploying by hand instead: enable Pages against the repository root on `main`.
There is no build step — what's in the repo is what gets served.

## Tests

```
npm install
npm test
```

110 tests across 5 suites. `jsdom` is the only dependency and it's dev-only —
the site itself ships with zero runtime dependencies and no build step.

| Suite | Covers |
| --- | --- |
| `wishlist.test.mjs` | Model purity, re-add identity, rapid add/remove, validation |
| `persistence.test.mjs` | Round-trip, corrupt JSON, blocked storage, malformed payloads |
| `views.test.mjs` | Rendering, a11y attributes, tombstones, XSS |
| `merge.test.mjs` | The merge rule: overlap, no overlap, self, empty, commutativity, purity |
| `merge.view.test.mjs` | Preview-then-commit, sources untouched, Escape cancels |

## Manual checks

Automated tests run in jsdom, which has no layout engine and no real browser.
These need a human:

- [ ] Gold accent reads as muted champagne, not yellow; nothing else competes
- [ ] Usable at 375px, 768px, 1280px
- [ ] Keyboard-only: Tab reaches every control, focus ring always visible
- [ ] Focus is trapped inside an open modal and restored on close
- [ ] Reduced-motion preference kills the transitions

## Structure

```
data/products.json          Static catalogue (includes deliberate edge cases)
src/core/
  store.js                  Dispatch, persist, notify — no transition logic
  reducer.js                Pure (state, action) => state. The single writer.
  storage.js                Guarded localStorage: degrades, never throws
  router.js                 Hash routing
  dom.js                    el(), escapeHtml(), formatPrice()
src/features/
  catalog/                  Product grid, filter, sort
  wishlist/                 Model, validation, list view
  merge/                    merge.logic.js (pure) + merge.view.js
src/components/             ProductCard, SaveHeart, Modal, EmptyState
```

## Known limitations

- Merge is local-only: multiple lists in one browser. Cross-device or
  cross-user merging would need a backend, which the static-host constraint
  rules out.
- No cart or checkout. Out of scope by design.
- `localStorage` is per-browser; lists don't follow you to another device.
