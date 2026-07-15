// hash.js — deterministic FNV-1a (32-bit) over a stable JSON string.
//
// Pure and side-effect free: no Date.now(), no randomness. The same object
// (with keys serialised in a stable order) always yields the same digest.

// Recursively rebuild an object/array with its keys sorted, so that JSON
// serialisation is order-independent and therefore stable across runs.
function stableStringify(value) {
  if (Array.isArray(value)) {
    return '[' + value.map(stableStringify).join(',') + ']'
  }
  if (value && typeof value === 'object') {
    const keys = Object.keys(value).sort()
    return (
      '{' +
      keys.map((k) => JSON.stringify(k) + ':' + stableStringify(value[k])).join(',') +
      '}'
    )
  }
  return JSON.stringify(value)
}

// FNV-1a 32-bit. Returns an 8-char lowercase hex string, prefixed for display.
export function fnv1a(input) {
  const str = typeof input === 'string' ? input : stableStringify(input)
  let hash = 0x811c9dc5 // FNV offset basis
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i)
    // hash *= 16777619 (FNV prime), kept in 32-bit unsigned range.
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

export { stableStringify }
