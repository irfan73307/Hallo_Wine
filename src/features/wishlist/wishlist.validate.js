import { NAME_MAX, NOTE_MAX } from "./wishlist.model.js";

/**
 * Step 2 rules: trim, non-empty, <= 50 chars, unique case-insensitive,
 * no control characters.
 *
 * @returns {{valid: boolean, error: string|null, value: string}}
 */
export function validateListName(raw, existingNames = [], { ignore = null } = {}) {
  const value = String(raw ?? "").trim();

  if (!value) {
    return { valid: false, error: "Give the list a name.", value };
  }

  if (value.length > NAME_MAX) {
    return {
      valid: false,
      error: `Keep it under ${NAME_MAX} characters.`,
      value,
    };
  }

  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    return { valid: false, error: "Remove any special characters.", value };
  }

  const taken = existingNames.some(
    (n) =>
      n.toLowerCase() === value.toLowerCase() &&
      (ignore === null || n.toLowerCase() !== ignore.toLowerCase())
  );

  if (taken) {
    return { valid: false, error: "You already have a list with that name.", value };
  }

  return { valid: true, error: null, value };
}

export function validateNote(raw) {
  const value = String(raw ?? "").trim();
  if (value.length > NOTE_MAX) {
    return {
      valid: false,
      error: `Notes are capped at ${NOTE_MAX} characters.`,
      value: value.slice(0, NOTE_MAX),
    };
  }
  return { valid: true, error: null, value };
}
