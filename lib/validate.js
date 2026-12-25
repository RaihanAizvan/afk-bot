// Pure validation & normalization for bot configs and server profiles.

const ALLOWED_AUTH = new Set(['offline', 'microsoft'])
const USERNAME_RE = /^[a-zA-Z0-9_]+$/

function uid(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
}

function safeBotId(username) {
  const base = String(username || 'bot')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 16) || 'bot'
  return `${base}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
}

function validateUsername(value) {
  const username = String(value ?? '').trim()
  if (!username) return { error: 'Username is required' }
  if (!USERNAME_RE.test(username)) return { error: `Invalid username "${username}" (letters, numbers, underscores only)` }
  if (username.length < 3 || username.length > 16) return { error: `Username "${username}" must be 3-16 characters` }
  return { value: username }
}

function validateConfig(body) {
  const host = String(body?.host || '').trim()
  const username = String(body?.username || '').trim()
  const port = body?.port === undefined || body?.port === '' ? 25565 : Number(body.port)
  const version = body?.version ? String(body.version).trim() : ''
  const auth = body?.auth ? String(body.auth).trim() : 'offline'
  const viewDistance = body?.viewDistance === undefined || body?.viewDistance === ''
    ? undefined
    : Number(body.viewDistance)

  if (!host) return { error: 'Host is required' }
  if (host.length > 253) return { error: 'Host is too long' }
  const user = validateUsername(username)
  if (user.error) return { error: user.error }
  if (!Number.isInteger(port) || port < 1 || port > 65535) return { error: 'Port must be a number between 1 and 65535' }
  if (version.length > 32) return { error: 'Version is too long' }
  if (!ALLOWED_AUTH.has(auth)) return { error: 'Auth must be offline or microsoft' }
  if (viewDistance !== undefined && (!Number.isInteger(viewDistance) || viewDistance < 2 || viewDistance > 32)) {
    return { error: 'View distance must be between 2 and 32' }
  }

  return {
    value: {
      host,
      username: user.value,
      port,
      version: version || undefined,
      auth,
      viewDistance: viewDistance || undefined
    }
  }
}

// Migrate legacy single-username profiles into roster format without data loss.
function normalizeProfile(raw, maxBotsPerProfile = 20) {
  if (!raw || typeof raw !== 'object') return null
  const candidates = Array.isArray(raw.bots) && raw.bots.length
    ? raw.bots
    : [raw.username]
  const seen = new Set()
  const bots = []
  for (const item of candidates) {
    const name = String(item ?? '').trim()
    if (!name) continue
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    bots.push(name)
    if (bots.length >= maxBotsPerProfile) break
  }
  if (!bots.length) return null
  return { ...raw, bots, username: bots[0] }
}

function validateProfile(body, existing, maxBotsPerProfile = 20) {
  const name = String(body?.name ?? existing?.name ?? '').trim()
  if (!name) return { error: 'Profile name is required' }
  if (name.length > 40) return { error: 'Profile name must be 40 characters or fewer' }

  const rawBots = Array.isArray(body?.bots)
    ? body.bots
    : body?.username !== undefined
      ? [body.username]
      : (existing?.bots || [existing?.username])

  const seen = new Set()
  const bots = []
  for (const item of Array.isArray(rawBots) ? rawBots : []) {
    const check = validateUsername(item)
    if (check.error) return { error: check.error }
    const key = check.value.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    bots.push(check.value)
  }

  if (!bots.length) return { error: 'At least one bot username is required' }
  if (bots.length > maxBotsPerProfile) {
    return { error: `A profile can hold at most ${maxBotsPerProfile} bots` }
  }

  const base = validateConfig({
    host: body?.host ?? existing?.host,
    username: bots[0],
    port: body?.port ?? existing?.port,
    version: body?.version ?? existing?.version,
    auth: body?.auth ?? existing?.auth,
    viewDistance: body?.viewDistance ?? existing?.viewDistance
  })
  if (base.error) return { error: base.error }

  const { username: _ignored, ...rest } = base.value
  return { value: { name, ...rest, bots, username: bots[0] } }
}

module.exports = {
  uid,
  safeBotId,
  validateUsername,
  validateConfig,
  validateProfile,
  normalizeProfile
}
