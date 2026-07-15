/**
 * Pure. Kept out of the view so it stays testable and so the view has one job.
 */

export const SORTS = {
  featured: { label: "Featured", compare: null },
  "price-asc": { label: "Price, low to high", compare: byPrice(1) },
  "price-desc": { label: "Price, high to low", compare: byPrice(-1) },
  name: {
    label: "A–Z",
    compare: (a, b) => a.name.localeCompare(b.name),
  },
};

/** Absent prices sort last in both directions — an unknown price is not free. */
function byPrice(direction) {
  return (a, b) => {
    const av = typeof a.price === "number" ? a.price : null;
    const bv = typeof b.price === "number" ? b.price : null;
    if (av === null && bv === null) return 0;
    if (av === null) return 1;
    if (bv === null) return -1;
    return (av - bv) * direction;
  };
}

export function categoriesOf(products) {
  const set = new Set(products.map((p) => p.category).filter(Boolean));
  return ["All", ...[...set].sort()];
}

export function applyFilters(products, { category = "All", sort = "featured" } = {}) {
  const filtered =
    category === "All"
      ? [...products]
      : products.filter((p) => p.category === category);

  const { compare } = SORTS[sort] || SORTS.featured;
  return compare ? filtered.sort(compare) : filtered;
}
