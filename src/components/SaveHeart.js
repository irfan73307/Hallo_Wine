import { el } from "../core/dom.js";

const PATH =
  "M12 20.5s-6.7-4.3-8.9-8.2C1.4 9.1 3 5.5 6.2 5.5c1.9 0 3.2 1.1 3.9 2.1.4.6 1.4.6 1.8 0 .7-1 2-2.1 3.9-2.1 3.2 0 4.8 3.6 3.1 6.8-2.2 3.9-8.9 8.2-8.9 8.2z";

/**
 * Toggle button. Saved state is communicated by aria-pressed, not by colour
 * alone — colour is not available to every user.
 *
 * @param {{saved: boolean, productName: string, disabled?: boolean, onToggle?: Function}} opts
 */
export function SaveHeart({ saved, productName, disabled = false, onToggle }) {
  const label = saved
    ? `Remove ${productName} from list`
    : `Save ${productName} to list`;

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.classList.add("heart__glyph");

  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", PATH);
  svg.append(path);

  return el(
    "button.heart",
    {
      type: "button",
      "aria-pressed": String(saved),
      "aria-label": label,
      title: disabled ? "Saving arrives in the next milestone" : label,
      disabled,
      onClick: onToggle,
    },
    [svg]
  );
}
