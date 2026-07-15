/**
 * Guarded persistence.
 *
 * localStorage fails in more ways than people plan for: disabled in private
 * mode, quota-exceeded, or holding malformed JSON from an older build. Each
 * failure degrades to in-memory rather than throwing into the app.
 */

const NAMESPACE = "boutique:v1";
const QUARANTINE_KEY = `${NAMESPACE}:corrupt`;

let available = null; // null = not yet probed
let fallback = new Map();
let degradeReason = null;

/**
 * Probe once by round-tripping a value. Feature-detecting `window.localStorage`
 * is not enough — Safari private mode exposes the object and throws on write.
 */
function isAvailable() {
  if (available !== null) return available;
  try {
    const probe = `${NAMESPACE}:probe`;
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    available = true;
  } catch {
    available = false;
    degradeReason = "unavailable";
  }
  return available;
}

export function read(key, fallbackValue) {
  const fullKey = `${NAMESPACE}:${key}`;

  if (!isAvailable()) {
    return fallback.has(fullKey) ? fallback.get(fullKey) : fallbackValue;
  }

  let raw;
  try {
    raw = window.localStorage.getItem(fullKey);
  } catch {
    return fallbackValue;
  }

  if (raw === null) return fallbackValue;

  try {
    const parsed = JSON.parse(raw);
    if (parsed === null || typeof parsed !== "object") {
      throw new TypeError("Expected an object or array");
    }
    return parsed;
  } catch {
    // Quarantine rather than discard: boot clean, but keep the bad payload
    // around so a corruption bug stays diagnosable.
    quarantine(fullKey, raw);
    degradeReason = "corrupt";
    return fallbackValue;
  }
}

function quarantine(fullKey, raw) {
  try {
    window.localStorage.removeItem(fullKey);
    window.localStorage.setItem(
      `${QUARANTINE_KEY}:${Date.now()}`,
      JSON.stringify({ key: fullKey, raw: String(raw).slice(0, 2000) })
    );
  } catch {
    // Quarantine is best-effort. If it fails, booting clean still matters more.
  }
}

/**
 * @returns {{ok: boolean, reason?: string}} Callers surface failure to the
 * user; writes never throw.
 */
export function write(key, value) {
  const fullKey = `${NAMESPACE}:${key}`;

  if (!isAvailable()) {
    fallback.set(fullKey, value);
    return { ok: false, reason: "unavailable" };
  }

  try {
    window.localStorage.setItem(fullKey, JSON.stringify(value));
    return { ok: true };
  } catch (err) {
    fallback.set(fullKey, value);
    const quota =
      err instanceof DOMException &&
      (err.name === "QuotaExceededError" ||
        err.name === "NS_ERROR_DOM_QUOTA_REACHED");
    degradeReason = quota ? "full" : "unavailable";
    return { ok: false, reason: degradeReason };
  }
}

export function getDegradeReason() {
  return degradeReason;
}

export const DEGRADE_MESSAGES = {
  unavailable:
    "Your browser is blocking storage, so lists will be lost when you close this tab.",
  full: "Storage is full. Recent changes are held for this session only.",
  corrupt: "Saved lists could not be read and have been reset.",
};
