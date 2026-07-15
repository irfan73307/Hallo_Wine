/**
 * Minimal DOM helpers. No framework, so these are the whole rendering layer.
 */

/**
 * All user-authored text passes through here before reaching innerHTML.
 * Static site = no server sanitisation = this is the only line.
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * el("button.btn", { onClick, "aria-pressed": "true" }, ["Save"])
 */
export function el(spec, props = {}, children = []) {
  const [tagPart, ...classParts] = spec.split(".");
  const node = document.createElement(tagPart || "div");

  if (classParts.length) node.className = classParts.join(" ");

  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;

    if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === "dataset") {
      Object.assign(node.dataset, value);
    } else if (key === "html") {
      node.innerHTML = value;
    } else if (key in node && key !== "list") {
      node[key] = value;
    } else {
      node.setAttribute(key, value);
    }
  }

  for (const child of [].concat(children)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(child));
  }

  return node;
}

export function mount(container, ...nodes) {
  container.replaceChildren(...nodes.filter(Boolean));
  return container;
}

export function formatPrice(amount, currency = "USD") {
  // Missing price is a required edge case — render an em dash, never "NaN".
  if (typeof amount !== "number" || !Number.isFinite(amount)) return "—";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `$${amount.toFixed(2)}`;
  }
}
