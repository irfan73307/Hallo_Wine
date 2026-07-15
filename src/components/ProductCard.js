import { el, formatPrice } from "../core/dom.js";
import { SaveHeart } from "./SaveHeart.js";

/**
 * Handles three hostile-data cases required by the brief: missing image,
 * missing price, and names long enough to break a naive card.
 */
export function ProductCard(product, { saved = false, disabled = false, onToggle } = {}) {
  const media = product.image
    ? el("img.card__img", {
        src: product.image,
        alt: "",
        loading: "lazy",
        onError: (e) => {
          // A broken URL is indistinguishable from an absent one to the user;
          // collapse to the same placeholder rather than showing a torn icon.
          e.target.replaceWith(Placeholder());
        },
      })
    : Placeholder();

  return el("article.card", {}, [
    el("div.card__media", {}, [
      media,
      !product.inStock ? el("span.card__flag", {}, ["Out of stock"]) : null,
    ]),
    el("div.card__body", {}, [
      el("p.card__cat", {}, [product.category || "Uncategorised"]),
      el("h3.card__name", { title: product.name }, [product.name]),
      el("p.card__desc", {}, [product.description || ""]),
      el("div.card__foot", {}, [
        el("span.card__price", {}, [formatPrice(product.price, product.currency)]),
        SaveHeart({
          saved,
          disabled,
          productName: product.name,
          onToggle,
        }),
      ]),
    ]),
  ]);
}

function Placeholder() {
  return el("div.card__placeholder", { "aria-hidden": "true" }, [
    el("span", {}, ["No image"]),
  ]);
}
