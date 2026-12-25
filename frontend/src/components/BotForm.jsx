import { useState } from 'react'
import { Plus, Server, User, Hash, Layers, SlidersHorizontal } from 'lucide-react'
import { api, errorMessage } from '../services/api'
import ProfileBar from './ProfileBar'

const USERNAME_RE = /^[a-zA-Z0-9_]+$/

const initialConfig = {
  host: '',
  port: '25565',
  username: 'Bot',
  count: 1,
  version: '',
  auth: 'offline',
  viewDistance: ''
}

export default function BotForm({ profiles, onProfilesChange }) {
  const [config, setConfig] = useState(initialConfig)
  const [selectedProfileId, setSelectedProfileId] = useState('')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const onChange = (key) => (e) => {
    setConfig((prev) => ({ ...prev, [key]: e.target.value }))
    if (key !== 'count') setSelectedProfileId('')
  }

  const validate = () => {
    const host = config.host.trim()
    const username = config.username.trim()
    const port = Number(config.port)
    const viewDistance = config.viewDistance === '' ? undefined : Number(config.viewDistance)

    if (!host) return { error: 'Server address is required.' }
    if (host.length > 253) return { error: 'Server address is too long.' }
    if (!username) return { error: 'Username is required.' }
    if (!USERNAME_RE.test(username)) return { error: 'Username may only contain letters, numbers, and underscores.' }
    if (username.length < 3 || username.length > 16) return { error: 'Username must be 3-16 characters.' }
    if (!Number.isInteger(port) || port < 1 || port > 65535) return { error: 'Port must be between 1 and 65535.' }
    if (viewDistance !== undefined && (!Number.isInteger(viewDistance) || viewDistance < 2 || viewDistance > 32)) {
      return { error: 'View distance must be between 2 and 32.' }
    }
    return { value: { host, port, username, viewDistance } }
  }

  const loadProfile = (id) => {
    setSelectedProfileId(id)
    setError('')
    setNotice('')
    const p = profiles.find((item) => item.id === id)
    if (!p) return
    setConfig({
      host: p.host,
      port: String(p.port || 25565),
      username: p.username,
      count: 1,
      version: p.version || '',
      auth: p.auth || 'offline',
      viewDistance: p.viewDistance ? String(p.viewDistance) : ''
    })
    setNotice(`Loaded profile "${p.name}".`)
  }

  const saveProfile = async (name) => {
    setError('')
    setNotice('')
    const { error: err, value } = validate()
    if (err) {
      setError(err)
      return false
    }
    setBusy(true)
    try {
      const res = await api.createProfile({
        name,
        host: value.host,
        port: value.port,
        username: value.username,
        auth: config.auth,
        version: config.version.trim() || undefined,
        viewDistance: value.viewDistance
      })
      onProfilesChange([...profiles, res.data])
      setSelectedProfileId(res.data.id)
      setNotice(`Saved profile "${res.data.name}".`)
      return true
    } catch (e) {
      setError(errorMessage(e, 'Failed to save profile'))
      return false
    } finally {
      setBusy(false)
    }
  }

  const deleteProfile = async (id) => {
    setError('')
    setNotice('')
    setBusy(true)
    try {
      await api.deleteProfile(id)
      onProfilesChange(profiles.filter((p) => p.id !== id))
      setSelectedProfileId('')
      setNotice('Profile deleted.')
    } catch (e) {
      setError(errorMessage(e, 'Failed to delete profile'))
    } finally {
      setBusy(false)
    }
  }

  const deployAllProfiles = async () => {
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const res = await api.startProfiles()
      const { started = [], errors = [] } = res.data
      setNotice(started.length ? `Started ${started.length} profile bot(s).` : 'No bots started from profiles.')
      if (errors.length) setError(errors.join(' • '))
    } catch (e) {
      setError(errorMessage(e, 'Failed to deploy profiles'))
    } finally {
      setBusy(false)
    }
  }

  const startDeployment = async () => {
    setError('')
    setNotice('')
    const { error: err, value } = validate()
    if (err) return setError(err)

    const count = Math.max(1, Math.min(10, Number(config.count) || 1))
    setLoading(true)
    const failures = []
    let successCount = 0

    try {
      for (let i = 0; i < count; i++) {
        const suffix = count > 1 ? `_${i + 1}` : ''
        const base = value.username.slice(0, Math.max(3, 16 - suffix.length))
        const finalName = `${base}${suffix}`
        try {
          await api.start({
            host: value.host,
            port: value.port,
            username: finalName,
            auth: config.auth,
            version: config.version.trim() || undefined,
            viewDistance: value.viewDistance
          })
          successCount += 1
        } catch (e) {
          failures.push(errorMessage(e, `Failed to start ${finalName}`))
        }
      }

      if (successCount > 0) {
        setNotice(`Started ${successCount} bot${successCount === 1 ? '' : 's'}${failures.length ? ` (${failures.length} failed)` : ''}.`)
      }
      if (failures.length) setError(failures[0])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-5">
      <ProfileBar
        profiles={profiles}
        selectedId={selectedProfileId}
        onSelect={loadProfile}
        onSave={saveProfile}
        onDelete={deleteProfile}
        onDeployAll={deployAllProfiles}
        busy={busy}
      />

      <div className="space-y-4">
        <div className="space-y-2">
          <label className="text-[11px] uppercase tracking-wider font-bold text-neutral-500 ml-1">Server Address</label>
          <div className="relative group">
            <Server className="absolute left-3 top-2.5 text-neutral-600 group-focus-within:text-white transition-colors" size={16} />
            <input
              className="w-full bg-black border border-neutral-800 rounded-md py-2 pl-10 pr-4 text-sm outline-none focus:border-neutral-500 transition-all placeholder:text-neutral-700"
              placeholder="e.g. play.example.com"
              value={config.host}
              onChange={onChange('host')}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-[11px] uppercase tracking-wider font-bold text-neutral-500 ml-1">Port</label>
            <div className="relative">
              <Hash className="absolute left-3 top-2.5 text-neutral-600" size={16} />
              <input
                className="w-full bg-black border border-neutral-800 rounded-md py-2 pl-10 pr-4 text-sm outline-none focus:border-neutral-500 transition-all"
                value={config.port}
                onChange={onChange('port')}
                inputMode="numeric"
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-[11px] uppercase tracking-wider font-bold text-neutral-500 ml-1">Username</label>
            <div className="relative">
              <User className="absolute left-3 top-2.5 text-neutral-600" size={16} />
              <input
                className="w-full bg-black border border-neutral-800 rounded-md py-2 pl-10 pr-4 text-sm outline-none focus:border-neutral-500 transition-all"
                placeholder="Bot"
                value={config.username}
                onChange={onChange('username')}
                maxLength={16}
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
              />
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[11px] uppercase tracking-wider font-bold text-neutral-500 ml-1">Instance Count</label>
          <div className="relative">
            <Layers className="absolute left-3 top-2.5 text-neutral-600" size={16} />
            <input
              type="number"
              className="w-full bg-black border border-neutral-800 rounded-md py-2 pl-10 pr-4 text-sm outline-none focus:border-neutral-500 transition-all"
              value={config.count}
              min="1"
              max="10"
              onChange={onChange('count')}
            />
          </div>
          <p className="text-[10px] text-neutral-600 ml-1">Names are suffixed when count &gt; 1.</p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="inline-flex items-center gap-1.5 text-[11px] text-neutral-400 hover:text-white"
        >
          <SlidersHorizontal size={12} /> Advanced options {showAdvanced ? '▴' : '▾'}
        </button>

        {showAdvanced && (
          <div className="grid grid-cols-3 gap-3 border border-neutral-800 rounded-md p-3 bg-black/40">
            <div className="space-y-1">
              <label className="text-[10px] uppercase tracking-wider text-neutral-500">Version</label>
              <input
                value={config.version}
                onChange={onChange('version')}
                placeholder="auto"
                maxLength={32}
                className="w-full bg-black border border-neutral-800 rounded px-2 py-1.5 text-xs outline-none focus:border-neutral-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] uppercase tracking-wider text-neutral-500">Auth</label>
              <select
                value={config.auth}
                onChange={onChange('auth')}
                className="w-full bg-black border border-neutral-800 rounded px-2 py-1.5 text-xs text-neutral-200 outline-none focus:border-neutral-500"
              >
                <option value="offline">Offline</option>
                <option value="microsoft">Microsoft</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] uppercase tracking-wider text-neutral-500">View dist.</label>
              <input
                value={config.viewDistance}
                onChange={onChange('viewDistance')}
                placeholder="auto"
                inputMode="numeric"
                className="w-full bg-black border border-neutral-800 rounded px-2 py-1.5 text-xs outline-none focus:border-neutral-500"
              />
            </div>
          </div>
        )}
      </div>

      {error && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-md px-3 py-2">{error}</p>}
      {notice && !error && <p className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-md px-3 py-2">{notice}</p>}

      <div className="pt-2 border-t border-neutral-800">
        <button
          onClick={startDeployment}
          disabled={loading || busy}
          className="w-full bg-white text-black font-bold py-2.5 rounded-md text-xs uppercase tracking-widest hover:bg-neutral-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
        >
          {loading ? (
            <div className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full animate-spin" />
          ) : (
            <>
              <Plus size={14} strokeWidth={3} />
              Deploy
            </>
          )}
        </button>
        <p className="text-[10px] text-neutral-600 text-center mt-3">
          Offline-mode by default. Use only on servers where you have permission.
        </p>
      </div>
    </div>
  )
}
