export const MAX_ROSTER = 20
export const USERNAME_RE = /^[a-zA-Z0-9_]+$/

export function checkUsername(name) {
  const trimmed = String(name ?? '').trim()
  if (!trimmed) return 'Name is required'
  if (!USERNAME_RE.test(trimmed)) return 'Letters, numbers, and underscores only'
  if (trimmed.length < 3 || trimmed.length > 16) return 'Must be 3-16 characters'
  return ''
}

export function validateRoster(bots, max = MAX_ROSTER) {
  if (!Array.isArray(bots) || bots.length === 0) return { error: 'Add at least one bot instance with the Add Bot button.' }
  if (bots.length > max) return { error: `Maximum ${max} bot instances.` }
  const seen = new Set()
  for (let i = 0; i < bots.length; i++) {
    const name = String(bots[i] ?? '').trim()
    const err = checkUsername(name)
    if (err) return { error: `Instance ${i + 1}: ${err}.` }
    const key = name.toLowerCase()
    if (seen.has(key)) return { error: `Duplicate instance name "${name}".` }
    seen.add(key)
  }
  return { names: bots.map((b) => b.trim()) }
}

export function suggestName(bots, base = 'Bot') {
  const taken = new Set(bots.map((b) => String(b || '').trim().toLowerCase()))
  const cleanBase = USERNAME_RE.test(base) ? base : 'Bot'
  for (let i = 1; i <= 999; i++) {
    const suffix = `_${i}`
    const prefix = cleanBase.slice(0, 16 - suffix.length)
    const candidate = `${prefix}${suffix}`
    if (!taken.has(candidate.toLowerCase())) return candidate
  }
  return ''
}
