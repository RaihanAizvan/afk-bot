const mineflayer = require('mineflayer')
const express = require('express')
const cors = require('cors')
const http = require('http')
const path = require('path')
const fs = require('fs')
const { Server } = require('socket.io')

const app = express()
const server = http.createServer(app)

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE"]
  },
  transports: ['polling', 'websocket']
})

app.use(cors())
app.use(express.json({ limit: '64kb' }))

const PORT = Number(process.env.PORT || 3000)
const MAX_BOTS = Number(process.env.MAX_BOTS || 10)
const MAX_PROFILES = Number(process.env.MAX_PROFILES || 50)
const RECONNECT_DELAY_MS = Number(process.env.RECONNECT_DELAY_MS || 5000)
const LOG_BUFFER_SIZE = Number(process.env.LOG_BUFFER_SIZE || 200)
const DATA_DIR = path.join(__dirname, 'data')
const PROFILES_FILE = path.join(DATA_DIR, 'profiles.json')

// ---- STATE ----
const bots = {} // id → { bot, status, config, reconnectTimeout, shouldReconnect }
const botLogs = new Map() // id → LogEntry[]
const globalLogs = [] // LogEntry[]
let profiles = []

// ---- PROFILE STORE ----
function loadProfiles() {
  try {
    if (!fs.existsSync(PROFILES_FILE)) return []
    const data = JSON.parse(fs.readFileSync(PROFILES_FILE, 'utf8'))
    return Array.isArray(data.profiles) ? data.profiles.slice(0, MAX_PROFILES) : []
  } catch (err) {
    console.error(`Failed to load profiles: ${err.message}`)
    return []
  }
}

function saveProfiles() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true })
    const tmp = `${PROFILES_FILE}.tmp`
    fs.writeFileSync(tmp, JSON.stringify({ profiles }, null, 2))
    fs.renameSync(tmp, PROFILES_FILE)
  } catch (err) {
    console.error(`Failed to save profiles: ${err.message}`)
    throw err
  }
}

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

const ALLOWED_AUTH = new Set(['offline', 'microsoft'])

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
  if (!username) return { error: 'Username is required' }
  if (!/^[a-zA-Z0-9_]+$/.test(username)) return { error: 'Username may only contain letters, numbers, and underscores' }
  if (username.length < 3 || username.length > 16) return { error: 'Username must be 3-16 characters' }
  if (!Number.isInteger(port) || port < 1 || port > 65535) return { error: 'Port must be a number between 1 and 65535' }
  if (version.length > 32) return { error: 'Version is too long' }
  if (!ALLOWED_AUTH.has(auth)) return { error: 'Auth must be offline or microsoft' }
  if (viewDistance !== undefined && (!Number.isInteger(viewDistance) || viewDistance < 2 || viewDistance > 32)) {
    return { error: 'View distance must be between 2 and 32' }
  }

  return {
    value: {
      host,
      username,
      port,
      version: version || undefined,
      auth,
      viewDistance: viewDistance || undefined
    }
  }
}

function validateProfile(body, existing) {
  const name = String(body?.name ?? existing?.name ?? '').trim()
  if (!name) return { error: 'Profile name is required' }
  if (name.length > 40) return { error: 'Profile name must be 40 characters or fewer' }
  const { error, value } = validateConfig({
    host: body?.host ?? existing?.host,
    username: body?.username ?? existing?.username,
    port: body?.port ?? existing?.port,
    version: body?.version ?? existing?.version,
    auth: body?.auth ?? existing?.auth,
    viewDistance: body?.viewDistance ?? existing?.viewDistance
  })
  if (error) return { error }
  return { value: { name, ...value } }
}

const { parseMsg } = require('./lib/chat')

// ---- LOG ----
function pushLog(entry) {
  globalLogs.push(entry)
  if (globalLogs.length > LOG_BUFFER_SIZE) globalLogs.splice(0, globalLogs.length - LOG_BUFFER_SIZE)

  if (!botLogs.has(entry.id)) {
    if (botLogs.size >= 50) botLogs.delete(botLogs.keys().next().value)
    botLogs.set(entry.id, [])
  }
  const list = botLogs.get(entry.id)
  list.push(entry)
  if (list.length > LOG_BUFFER_SIZE) list.splice(0, list.length - LOG_BUFFER_SIZE)
}

function log(id, message, type = 'system', components = null) {
  const text = typeof message === 'string' ? message : JSON.stringify(message)
  if (!text || !text.trim()) return

  const entry = {
    id,
    type,
    message: text,
    time: new Date().toLocaleTimeString()
  }
  if (components && components.length) entry.components = components

  pushLog(entry)
  io.emit(`log:${id}`, entry)
  io.emit('log', entry)
  console.log(`[${entry.time}] [${id}] ${text}`)
}

// ---- BROADCAST ----
function nowTime() {
  return new Date().toLocaleTimeString()
}

function getState() {
  return Object.keys(bots).map((id) => {
    const entry = bots[id]
    const pos = entry.bot?.entity?.position
    return {
      id,
      status: entry.status,
      username: entry.config.username,
      host: entry.config.host,
      port: entry.config.port || 25565,
      health: typeof entry.bot?.health === 'number' ? entry.bot.health : 20,
      food: typeof entry.bot?.food === 'number' ? entry.bot.food : 20,
      pos: pos ? { x: Math.round(pos.x), y: Math.round(pos.y), z: Math.round(pos.z) } : { x: 0, y: 0, z: 0 }
    }
  })
}

let lastBroadcast = 0
let broadcastTimer = null
function broadcast(immediate = false) {
  const emit = () => {
    lastBroadcast = Date.now()
    broadcastTimer = null
    io.emit('bots', getState())
  }

  if (immediate) {
    if (broadcastTimer) {
      clearTimeout(broadcastTimer)
      broadcastTimer = null
    }
    emit()
    return
  }

  const wait = Math.max(0, 500 - (Date.now() - lastBroadcast))
  if (wait === 0) emit()
  else if (!broadcastTimer) broadcastTimer = setTimeout(emit, wait)
}

// ---- CLEANUP ----
function cleanupBot(id) {
  const entry = bots[id]
  if (!entry) return

  if (entry.reconnectTimeout) clearTimeout(entry.reconnectTimeout)
  if (entry.bot) {
    entry.bot.removeAllListeners()
    try { entry.bot.quit() } catch {}
  }
  delete bots[id]
}

// ---- CREATE BOT ----
function createBot(id, config, opts = {}) {
  const preserveReconnect = opts.preserveReconnect === true
  const existing = bots[id]

  if (existing) {
    if (existing.reconnectTimeout) {
      clearTimeout(existing.reconnectTimeout)
      existing.reconnectTimeout = null
    }
    if (existing.bot) {
      existing.bot.removeAllListeners()
      try { existing.bot.quit() } catch {}
    }
  }

  log(id, `Creating bot ${config.username} -> ${config.host}:${config.port || 25565}...`)

  const bot = mineflayer.createBot({
    host: config.host,
    port: Number(config.port) || 25565,
    username: config.username,
    auth: config.auth || 'offline',
    version: config.version || false,
    viewDistance: config.viewDistance || undefined,
    checkTimeoutInterval: 60_000
  })

  bots[id] = {
    bot,
    status: 'connecting',
    config,
    shouldReconnect: preserveReconnect ? (existing?.shouldReconnect ?? true) : true,
    reconnectTimeout: null
  }

  broadcast(true)

  bot.once('spawn', () => {
    if (!bots[id]) return
    bots[id].status = 'online'
    log(id, 'Joined server')
    broadcast(true)
  })

  bot.on('message', (jsonMsg) => {
    if (!bots[id]) return
    const msg = parseMsg(jsonMsg)
    const text = msg.text || (typeof jsonMsg?.toString === 'function' ? jsonMsg.toString() : '')
    if (text && text.trim()) log(id, text.trim(), msg.type, msg.components)
  })

  bot.on('actionBar', (msg) => {
    if (!bots[id]) return
    const text = typeof msg?.toString === 'function' ? msg.toString() : String(msg)
    if (text.trim()) log(id, text, 'game_info')
  })

  bot.on('title', (title) => {
    if (!bots[id]) return
    const text = typeof title?.toString === 'function' ? title.toString() : String(title)
    if (text.trim()) log(id, text, 'system')
  })

  bot.once('end', (reason) => {
    const entry = bots[id]
    if (!entry) return

    log(id, `Disconnected${reason ? `: ${reason}` : ''}`)
    entry.status = 'offline'
    broadcast(true)

    if (entry.shouldReconnect) {
      log(id, `Reconnecting in ${Math.round(RECONNECT_DELAY_MS / 1000)}s...`)
      entry.reconnectTimeout = setTimeout(() => {
        const current = bots[id]
        if (!current || !current.shouldReconnect) return
        createBot(id, current.config, { preserveReconnect: true })
      }, RECONNECT_DELAY_MS)
    } else {
      cleanupBot(id)
      broadcast(true)
    }
  })

  bot.once('error', (err) => {
    const entry = bots[id]
    if (!entry) return
    entry.status = 'error'
    log(id, `Error: ${err?.message || err}`)
    broadcast(true)
  })

  bot.on('kicked', (reason) => {
    if (!bots[id]) return
    const text = typeof reason === 'string' ? reason : JSON.stringify(reason)
    log(id, `Kicked: ${text}`, 'system')
  })

  bot.on('health', () => {
    if (bots[id]) broadcast()
  })
  bot.on('move', () => {
    if (bots[id]) broadcast() // throttled
  })
}

function stopBot(id, reason = 'Stopped manually') {
  const entry = bots[id]
  if (!entry) return false
  entry.shouldReconnect = false
  if (entry.reconnectTimeout) {
    clearTimeout(entry.reconnectTimeout)
    entry.reconnectTimeout = null
  }
  cleanupBot(id)
  log(id, reason)
  return true
}

function restartBot(id) {
  const entry = bots[id]
  if (!entry) return false
  const config = entry.config
  entry.shouldReconnect = false
  if (entry.reconnectTimeout) {
    clearTimeout(entry.reconnectTimeout)
    entry.reconnectTimeout = null
  }
  if (entry.bot) {
    entry.bot.removeAllListeners()
    try { entry.bot.quit() } catch {}
  }
  createBot(id, config)
  log(id, 'Restarted manually')
  return true
}

function startFromConfig(body, id = undefined) {
  if (Object.keys(bots).length >= MAX_BOTS) {
    return { status: 429, body: { error: `Bot limit reached (${MAX_BOTS})` } }
  }

  let config = body
  if (body?.profileId) {
    const profile = profiles.find((p) => p.id === body.profileId)
    if (!profile) return { status: 404, body: { error: 'Profile not found' } }
    config = profile
  }

  const { error, value } = validateConfig(config)
  if (error) return { status: 400, body: { error } }

  const botId = id || safeBotId(value.username)
  createBot(botId, value)
  return { status: 201, body: { msg: 'Bot starting...', id: botId } }
}

// ---- ROUTES ----
app.post('/start', (req, res) => {
  const result = startFromConfig(req.body || {})
  res.status(result.status).json(result.body)
})

app.post('/start-profiles', (req, res) => {
  const started = []
  const errors = []
  for (const profile of profiles) {
    if (Object.keys(bots).length >= MAX_BOTS) {
      errors.push(`Bot limit reached (${MAX_BOTS})`)
      break
    }
    const result = startFromConfig(profile)
    if (result.status === 201) started.push(result.body.id)
    else errors.push(`${profile.name}: ${result.body.error}`)
  }
  res.json({ msg: `Started ${started.length} profile bot(s)`, started, errors })
})

app.post('/stop', (req, res) => {
  const id = String(req.body?.id || '')
  if (!stopBot(id)) return res.status(404).json({ error: 'Bot not found' })
  broadcast(true)
  res.json({ msg: 'Bot stopped', id })
})

app.post('/stop-all', (req, res) => {
  const ids = Object.keys(bots)
  ids.forEach((id) => stopBot(id))
  broadcast(true)
  log('system', `Stopped all bots (${ids.length})`)
  res.json({ msg: 'All bots stopped', stopped: ids.length })
})

app.post('/restart', (req, res) => {
  const id = String(req.body?.id || '')
  if (!restartBot(id)) return res.status(404).json({ error: 'Bot not found' })
  broadcast(true)
  res.json({ msg: 'Bot restarting...', id })
})

app.post('/restart-all', (req, res) => {
  const ids = Object.keys(bots)
  ids.forEach((id) => restartBot(id))
  broadcast(true)
  log('system', `Restarted all bots (${ids.length})`)
  res.json({ msg: 'All bots restarted', restarted: ids.length })
})

app.post('/command', (req, res) => {
  const id = String(req.body?.id || '')
  const cmd = String(req.body?.cmd || '').trim()
  const entry = bots[id]

  if (!entry) return res.status(404).json({ error: 'Bot not found' })
  if (!cmd) return res.status(400).json({ error: 'Command is required' })
  if (cmd.length > 256) return res.status(400).json({ error: 'Command is too long (max 256 chars)' })
  if (!entry.bot || entry.status !== 'online') {
    return res.status(409).json({ error: 'Bot is not online' })
  }

  try {
    entry.bot.chat(cmd)
    log(id, `Command: ${cmd}`, 'system')
    res.json({ msg: 'Command sent' })
  } catch (err) {
    res.status(500).json({ error: err?.message || 'Failed to send command' })
  }
})

app.get('/bots', (req, res) => {
  res.json(getState())
})

app.get('/logs', (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 100, LOG_BUFFER_SIZE)
  res.json(globalLogs.slice(-limit))
})

app.get('/bots/:id/logs', (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 100, LOG_BUFFER_SIZE)
  res.json((botLogs.get(req.params.id) || []).slice(-limit))
})

// ---- PROFILES ----
app.get('/profiles', (req, res) => {
  res.json(profiles)
})

app.post('/profiles', (req, res) => {
  if (profiles.length >= MAX_PROFILES) {
    return res.status(429).json({ error: `Profile limit reached (${MAX_PROFILES})` })
  }
  const { error, value } = validateProfile(req.body || {})
  if (error) return res.status(400).json({ error })

  const profile = { id: uid('profile'), ...value }
  profiles.push(profile)
  saveProfiles()
  res.status(201).json(profile)
})

app.put('/profiles/:id', (req, res) => {
  const index = profiles.findIndex((p) => p.id === req.params.id)
  if (index === -1) return res.status(404).json({ error: 'Profile not found' })

  const { error, value } = validateProfile(req.body || {}, profiles[index])
  if (error) return res.status(400).json({ error })

  profiles[index] = { ...profiles[index], ...value }
  saveProfiles()
  res.json(profiles[index])
})

app.delete('/profiles/:id', (req, res) => {
  const index = profiles.findIndex((p) => p.id === req.params.id)
  if (index === -1) return res.status(404).json({ error: 'Profile not found' })
  profiles.splice(index, 1)
  saveProfiles()
  res.json({ msg: 'Profile deleted' })
})

app.get('/health', (req, res) => {
  res.status(200).json({
    ok: true,
    bots: Object.keys(bots).length,
    maxBots: MAX_BOTS,
    profiles: profiles.length,
    uptime: process.uptime()
  })
})

// Serve built frontend (single-service deploy)
const frontendDist = path.join(__dirname, 'frontend', 'dist')
const frontendIndex = path.join(frontendDist, 'index.html')
if (fs.existsSync(frontendIndex)) {
  app.use(express.static(frontendDist))
  app.get(/^\/(?!api).*/, (req, res, next) => {
    if (req.path.startsWith('/socket.io')) return next()
    res.sendFile(frontendIndex)
  })
} else {
  app.get('/', (req, res) => {
    res.send('afk-bot backend running')
  })
}

// ---- SOCKET ----
io.on('connection', (socket) => {
  socket.emit('bots', getState())
})

// ---- START ----
profiles = loadProfiles()
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on ${PORT} (${profiles.length} saved profile(s))`)
})

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down...`)
  for (const id of Object.keys(bots)) {
    const entry = bots[id]
    if (entry) entry.shouldReconnect = false
    cleanupBot(id)
  }
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 3000).unref()
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
