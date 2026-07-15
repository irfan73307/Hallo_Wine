import { el } from "../core/dom.js";

const FOCUSABLE =
  'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Modal with focus trap and restore. Merge preview and destructive
 * confirmations both route through here.
 */
export function Modal({ title, body, confirmLabel, onConfirm, onCancel, tone = "default" }) {
  const previouslyFocused = document.activeElement;

  const close = () => {
    document.removeEventListener("keydown", onKeydown, true);
    overlay.remove();
    if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
  };

  const cancel = () => {
    close();
    onCancel?.();
  };

  /** onConfirm may return false to veto closing — lets forms hold open on
   *  a validation failure without callers reaching into the dialog's DOM. */
  const confirm = () => {
    if (onConfirm?.() === false) return;
    close();
  };

  function onKeydown(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      cancel();
      return;
    }
    if (e.key !== "Tab") return;

    const nodes = [...dialog.querySelectorAll(FOCUSABLE)];
    if (!nodes.length) return;

    const first = nodes[0];
    const last = nodes[nodes.length - 1];

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  const titleId = `modal-title-${Date.now()}`;

  const dialog = el(
    "div.modal",
    { role: "dialog", "aria-modal": "true", "aria-labelledby": titleId },
    [
      el("h2.modal__title", { id: titleId }, [title]),
      el("div.modal__body", {}, [].concat(body)),
      el("div.modal__actions", {}, [
        el("button.btn.btn--ghost", { type: "button", onClick: cancel }, ["Cancel"]),
        el(
          `button.btn${tone === "danger" ? ".btn--danger" : ""}`,
          { type: "button", onClick: confirm },
          [confirmLabel]
        ),
      ]),
    ]
  );

  const overlay = el(
    "div.overlay",
    {
      onClick: (e) => {
        if (e.target === overlay) cancel();
      },
    },
    [dialog]
  );

  document.body.append(overlay);
  document.addEventListener("keydown", onKeydown, true);

  const firstFocusable = dialog.querySelector(FOCUSABLE);
  firstFocusable?.focus();

  return { close };
}
