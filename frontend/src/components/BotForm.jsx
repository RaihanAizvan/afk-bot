import { useState } from 'react'
import { Server, User, Hash, Layers, SlidersHorizontal, Rocket, CheckCircle2, AlertCircle, Minus, Plus } from 'lucide-react'
import { api, errorMessage } from '../services/api'
import ProfileBar from './ProfileBar'
import { useToast } from './toastContext'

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

function Field({ label, icon: Icon, hint, children }) {
  return (
    <div className="space-y-1.5">
      <label className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500 ml-0.5">{label}</label>
      <div className="relative">
        {Icon && <Icon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600 pointer-events-none" />}
        {children}
      </div>
      {hint && <p className="text-[10px] text-slate-600 ml-0.5">{hint}</p>}
    </div>
  )
}

export default function BotForm({ profiles, onProfilesChange }) {
  const [config, setConfig] = useState(initialConfig)
  const [selectedProfileId, setSelectedProfileId] = useState('')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const toast = useToast()

  const onChange = (key) => (e) => {
    setConfig((prev) => ({ ...prev, [key]: e.target.value }))
    if (key !== 'count') setSelectedProfileId('')
    setError('')
    setNotice('')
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
      username: (Array.isArray(p.bots) && p.bots[0]) || p.username,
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
        bots: [value.username],
        auth: config.auth,
        version: config.version.trim() || undefined,
        viewDistance: value.viewDistance
      })
      onProfilesChange([...profiles, res.data])
      setSelectedProfileId(res.data.id)
      setNotice(`Saved profile "${res.data.name}".`)
      toast(`Profile "${res.data.name}" saved`, 'success')
      return true
    } catch (e) {
      const msg = errorMessage(e, 'Failed to save profile')
      setError(msg)
      toast(msg, 'error')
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
      toast('Profile deleted', 'success')
    } catch (e) {
      const msg = errorMessage(e, 'Failed to delete profile')
      setError(msg)
      toast(msg, 'error')
    } finally {
      setBusy(false)
    }
  }

  const deployProfileRoster = async (id) => {
    const profile = profiles.find((p) => p.id === id)
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const res = await api.startProfile(id)
      const { started = [], errors = [] } = res.data
      setNotice(`Started ${started.length} bot(s) from "${profile?.name || 'profile'}".`)
      if (errors.length) setError(errors.join(' • '))
      toast(started.length ? `Deploying ${started.length} bot(s) from "${profile?.name || 'profile'}"` : 'No bots started', started.length ? 'success' : 'info')
    } catch (e) {
      const msg = errorMessage(e, 'Failed to deploy profile roster')
      setError(msg)
      toast(msg, 'error')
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
      toast(started.length ? `Deployed ${started.length} bot(s) from profiles` : 'No bots started', started.length ? 'success' : 'info')
    } catch (e) {
      const msg = errorMessage(e, 'Failed to deploy profiles')
      setError(msg)
      toast(msg, 'error')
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
        const text = `Deployed ${successCount} bot${successCount === 1 ? '' : 's'}${failures.length ? ` (${failures.length} failed)` : ''}`
        setNotice(text)
        toast(text, 'success')
      }
      if (failures.length) {
        setError(failures[0])
        toast(failures[0], 'error')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-5">
      <ProfileBar
        profiles={profiles}
        selectedId={selectedProfileId}
        selectedProfile={profiles.find((p) => p.id === selectedProfileId)}
        onSelect={loadProfile}
        onSave={saveProfile}
        onDelete={deleteProfile}
        onDeployAll={deployAllProfiles}
        onDeployProfile={deployProfileRoster}
        busy={busy}
      />

      <div className="space-y-4">
        <Field label="Server Address" icon={Server}>
          <input
            className="field py-2.5 pl-9 pr-3 text-[13px]"
            placeholder="play.example.com"
            value={config.host}
            onChange={onChange('host')}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Port" icon={Hash}>
            <input
              className="field py-2.5 pl-9 pr-3 text-[13px] font-mono"
              value={config.port}
              onChange={onChange('port')}
              inputMode="numeric"
            />
          </Field>
          <Field label="Username" icon={User}>
            <input
              className="field py-2.5 pl-9 pr-3 text-[13px]"
              placeholder="Bot"
              value={config.username}
              onChange={onChange('username')}
              maxLength={16}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </Field>
        </div>

        <Field label="Instance Count" icon={Layers} hint="Names are suffixed automatically when count > 1.">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfig((p) => ({ ...p, count: Math.max(1, (Number(p.count) || 1) - 1) }))}
              className="btn btn-ghost w-9 h-9 shrink-0"
              aria-label="Decrease count"
            >
              <Minus size={13} />
            </button>
            <input
              type="number"
              className="field py-2 text-center text-[13px] font-mono"
              value={config.count}
              min="1"
              max="10"
              onChange={onChange('count')}
            />
            <button
              type="button"
              onClick={() => setConfig((p) => ({ ...p, count: Math.min(10, (Number(p.count) || 1) + 1) }))}
              className="btn btn-ghost w-9 h-9 shrink-0"
              aria-label="Increase count"
            >
              <Plus size={13} />
            </button>
          </div>
        </Field>

        <div>
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 hover:text-slate-200 transition-colors"
          >
            <SlidersHorizontal size={12} className="text-accent-400/80" /> Advanced options
            <span className={`transition-transform ${showAdvanced ? 'rotate-180' : ''}`}>▾</span>
          </button>

          {showAdvanced && (
            <div className="grid grid-cols-3 gap-3 mt-3 p-3 panel-inset animate-fade-up">
              <Field label="Version">
                <input value={config.version} onChange={onChange('version')} placeholder="auto" maxLength={32} className="field px-2.5 py-1.5 text-[11px] font-mono" />
              </Field>
              <Field label="Auth">
                <select value={config.auth} onChange={onChange('auth')} className="field px-2 py-1.5 text-[11px]">
                  <option value="offline">Offline</option>
                  <option value="microsoft">Microsoft</option>
                </select>
              </Field>
              <Field label="View dist.">
                <input value={config.viewDistance} onChange={onChange('viewDistance')} placeholder="auto" inputMode="numeric" className="field px-2.5 py-1.5 text-[11px] font-mono" />
              </Field>
            </div>
          )}
        </div>
      </div>

      {error && (
        <p className="flex items-start gap-2 text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2.5">
          <AlertCircle size={13} className="mt-0.5 shrink-0" /> {error}
        </p>
      )}
      {notice && !error && (
        <p className="flex items-start gap-2 text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-2.5">
          <CheckCircle2 size={13} className="mt-0.5 shrink-0" /> {notice}
        </p>
      )}

      <div className="pt-1">
        <button
          onClick={startDeployment}
          disabled={loading || busy}
          className="btn btn-primary w-full py-3 text-xs uppercase tracking-[0.16em]"
        >
          {loading ? <span className="spinner" /> : <Rocket size={14} />}
          {loading ? 'Deploying...' : 'Deploy Bot Cluster'}
        </button>
        <p className="text-[10px] text-slate-600 text-center mt-3">
          Offline-mode by default. Use only on servers where you have permission.
        </p>
      </div>
    </div>
  )
}
