import { KEY_ACCESS_UNRESTRICTED } from "@/shared/constants/keyAccess.js";
import { normalizeAllowList, normalizeConnectionPins } from "@/shared/utils/keyAccess.js";

// The catalog can add or remove several targets in a single action.
export function updateSelection(allow, models, selected) {
  const values = models.map((model) => model.value);
  if (selected) return normalizeAllowList([...allow, ...values]);
  const removed = new Set(values.map((value) => value.toLowerCase()));
  return allow.filter((entry) => !removed.has(entry.toLowerCase()));
}

// Keep the selection in the draft while switching modes. Save an empty
// restricted list as deny-all; do not rewrite access on metadata-only edits.
export function accessPatch(original, draft) {
  original ||= KEY_ACCESS_UNRESTRICTED;
  const access = {
    restricted: draft.restricted,
    allow: draft.restricted ? draft.allow : KEY_ACCESS_UNRESTRICTED.allow,
  };
  const previousPins = normalizeConnectionPins(original.connections);
  const nextPins = normalizeConnectionPins(draft.connections);
  const pinsChanged = Object.keys(previousPins).length !== Object.keys(nextPins).length
    || Object.entries(nextPins).some(([provider, ids]) => {
      const previousIds = previousPins[provider] || [];
      return previousIds.length !== ids.length || ids.some((id) => !previousIds.includes(id));
    });
  if (pinsChanged) access.connections = nextPins;
  const unchanged = original.restricted === access.restricted
    && original.allow.length === access.allow.length
    && original.allow.every((entry, i) => entry === access.allow[i]);
  return unchanged && !pinsChanged ? {} : { access };
}

export function keyEditPatch(key, { name, note, access, limit, expiresAt }) {
  // A model-only edit must not reset a budget changed in another tab.
  const patch = accessPatch(key.access, access);
  if (name !== (key.name || "")) patch.name = name.trim();
  if (note !== (key.note || "")) patch.note = note.trim();
  if (limit?.type !== key.limit?.type || limit?.value !== key.limit?.value || limit?.reset !== key.limit?.reset) {
    patch.limit = limit;
  }
  if (expiresAt !== (key.expiresAt || null)) patch.expiresAt = expiresAt;
  return patch;
}
