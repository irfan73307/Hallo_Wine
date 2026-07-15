import { el } from "../core/dom.js";

/**
 * Empty and error states get direction, not mood. Say what's true and offer
 * the next action.
 */
export function EmptyState({ title, body, actionLabel, onAction, tone = "quiet" }) {
  return el(`div.empty.empty--${tone}`, {}, [
    el("p.empty__title", {}, [title]),
    body ? el("p.empty__body", {}, [body]) : null,
    actionLabel
      ? el("button.btn.btn--ghost", { type: "button", onClick: onAction }, [
          actionLabel,
        ])
      : null,
  ]);
}
