import { useState } from 'react'
import { Bookmark, Plus, Pencil, Trash2, Play, Server, Hash, Layers, Users, AlertTriangle } from 'lucide-react'
import { api, errorMessage } from '../services/api'
import Modal from './Modal'
import BotRosterEditor from './BotRosterEditor'
import { useToast } from './toastContext'
import { validateRoster } from '../utils/roster'

const blank = { name: '', host: '', port: '25565', bots: [], version: '', auth: 'offline', viewDistance: '' }

function ProfileEditor({ open, profile, onClose, onSaved }) {
  const [form, setForm] = useState(profile ? {
    name: profile.name,
    host: profile.host,
    port: String(profile.port || 25565),
    bots: Array.isArray(profile.bots) ? profile.bots : [profile.username],
    version: profile.version || '',
    auth: profile.auth || 'offline',
    viewDistance: profile.viewDistance ? String(profile.viewDistance) : ''
  } : blank)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const toast = useToast()

  const set = (key) => (e) => setForm((p) => ({ ...p, [key]: e.target.value }))

  const save = async (e) => {
    e.preventDefault()
    setError('')
    const roster = validateRoster(form.bots)
    if (roster.error) return setError(roster.error)
    setSaving(true)
    const payload = {
      name: form.name.trim(),
      host: form.host.trim(),
      port: Number(form.port),
      bots: roster.names,
      version: form.version.trim() || undefined,
      auth: form.auth,
      viewDistance: form.viewDistance === '' ? undefined : Number(form.viewDistance)
    }
    try {
      const res = profile
        ? await api.updateProfile(profile.id, payload)
        : await api.createProfile(payload)
      onSaved(res.data, Boolean(profile))
      toast(profile ? `Profile "${res.data.name}" updated` : `Profile "${res.data.name}" created`, 'success')
      onClose()
    } catch (err) {
      const msg = errorMessage(err, 'Failed to save profile')
      setError(msg)
      toast(msg, 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={profile ? 'Edit profile' : 'New profile'}
      subtitle="Click Add Bot for each instance, give it a custom name, and deploy the whole cluster in one click."
      maxWidth="max-w-2xl"
    >
      <form onSubmit={save} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">Profile Name</label>
          <input autoFocus value={form.name} onChange={set('name')} maxLength={40} placeholder="Iron Farm" className="field px-3 py-2.5 text-[13px]" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2 space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">Server Address</label>
            <div className="relative">
              <Server size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600" />
              <input value={form.host} onChange={set('host')} placeholder="play.example.com" className="field py-2.5 pl-9 pr-3 text-[13px]" />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">Port</label>
            <div className="relative">
              <Hash size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600" />
              <input value={form.port} onChange={set('port')} inputMode="numeric" className="field py-2.5 pl-9 pr-3 text-[13px] font-mono" />
            </div>
          </div>
        </div>

        <BotRosterEditor bots={form.bots} onChange={(bots) => setForm((p) => ({ ...p, bots }))} />

        <div className="grid grid-cols-4 gap-3">
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">Auth</label>
            <select value={form.auth} onChange={set('auth')} className="field px-2 py-2 text-[12px]">
              <option value="offline">Offline</option>
              <option value="microsoft">Microsoft</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">Version</label>
            <input value={form.version} onChange={set('version')} maxLength={32} placeholder="auto" className="field px-2 py-2 text-[12px] font-mono" />
          </div>
          <div className="col-span-2 space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">View Distance</label>
            <input value={form.viewDistance} onChange={set('viewDistance')} inputMode="numeric" placeholder="auto (2-32)" className="field px-3 py-2 text-[12px] font-mono" />
          </div>
        </div>

        {error && <p className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">{error}</p>}

        <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.06]">
          <button type="button" onClick={onClose} className="btn btn-ghost px-4 py-2 text-xs">Cancel</button>
          <button type="submit" disabled={saving} className="btn btn-primary px-5 py-2 text-xs">
            {saving ? <span className="spinner" /> : <Plus size={13} />} {profile ? 'Save Changes' : 'Create Profile'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default function ProfilesView({ profiles, onProfilesChange }) {
  const [editing, setEditing] = useState(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [busyId, setBusyId] = useState('')
  const [deployingAll, setDeployingAll] = useState(false)
  const toast = useToast()

  const totalBots = profiles.reduce((sum, p) => sum + (p.bots?.length || 1), 0)

  const openCreate = () => {
    setEditing(null)
    setEditorOpen(true)
  }
  const openEdit = (profile) => {
    setEditing(profile)
    setEditorOpen(true)
  }

  const onSaved = (saved, wasEdit) => {
    if (wasEdit) onProfilesChange(profiles.map((p) => (p.id === saved.id ? saved : p)))
    else onProfilesChange([...profiles, saved])
  }

  const deploy = async (profile) => {
    setBusyId(profile.id)
    try {
      const res = await api.startProfile(profile.id)
      const { started = [], errors = [] } = res.data
      toast(`Deploying ${started.length} bot(s) from "${profile.name}"`, started.length ? 'success' : 'info')
      if (errors.length) toast(errors.join(' • '), 'error')
    } catch (err) {
      toast(errorMessage(err, 'Failed to deploy profile'), 'error')
    } finally {
      setBusyId('')
    }
  }

  const deployAll = async () => {
    setDeployingAll(true)
    try {
      const res = await api.startProfiles()
      const { started = [], errors = [] } = res.data
      toast(started.length ? `Deployed ${started.length} bot(s) from all profiles` : 'No bots started', started.length ? 'success' : 'info')
      if (errors.length) toast(errors.join(' • '), 'error')
    } catch (err) {
      toast(errorMessage(err, 'Failed to deploy profiles'), 'error')
    } finally {
      setDeployingAll(false)
    }
  }

  const remove = async () => {
    if (!confirmDelete) return
    const target = confirmDelete
    setBusyId(target.id)
    try {
      await api.deleteProfile(target.id)
      onProfilesChange(profiles.filter((p) => p.id !== target.id))
      toast(`Profile "${target.name}" deleted`, 'success')
      setConfirmDelete(null)
    } catch (err) {
      toast(errorMessage(err, 'Failed to delete profile'), 'error')
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Saved Profiles</h2>
          <p className="text-sm text-slate-500 mt-1">
            {profiles.length} server{profiles.length === 1 ? '' : 's'} · {totalBots} custom-named bot instances. Deploy a whole cluster with one click.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={deployAll} disabled={!profiles.length || deployingAll} className="btn btn-ghost px-4 py-2 text-xs">
            {deployingAll ? <span className="spinner" /> : <Layers size={14} />} Deploy All Rosters
          </button>
          <button onClick={openCreate} className="btn btn-primary px-4 py-2 text-xs">
            <Plus size={14} /> New Profile
          </button>
        </div>
      </div>

      {profiles.length === 0 ? (
        <div className="panel flex flex-col items-center justify-center py-20 text-center">
          <div className="rounded-2xl bg-accent-500/10 border border-accent-500/20 p-4 mb-4">
            <Bookmark size={24} className="text-accent-400" />
          </div>
          <p className="text-sm font-semibold text-white">No profiles yet</p>
          <p className="text-xs text-slate-500 mt-1 max-w-sm">Save a server with 10 custom-named bot instances and deploy them all in a single click.</p>
          <button onClick={openCreate} className="btn btn-primary px-4 py-2 text-xs mt-5">
            <Plus size={13} /> Create your first profile
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {profiles.map((p) => {
            const roster = Array.isArray(p.bots) && p.bots.length ? p.bots : [p.username]
            return (
              <div key={p.id} className="panel p-5 flex flex-col animate-fade-up">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-accent-500/10 border border-accent-500/20 flex items-center justify-center shrink-0">
                      <Bookmark size={15} className="text-accent-400" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-white truncate">{p.name}</h3>
                      <p className="text-[11px] text-slate-500 font-mono truncate">{p.host}:{p.port || 25565}</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono rounded-md border border-accent-500/25 bg-accent-500/10 text-accent-300 px-2 py-0.5 shrink-0">
                    <Users size={10} /> {roster.length}
                  </span>
                </div>

                {/* Roster preview */}
                <div className="mt-4 pt-4 border-t border-white/[0.05]">
                  <p className="text-[9px] uppercase tracking-wider text-slate-600 mb-2">Bot Roster</p>
                  <div className="flex flex-wrap gap-1.5">
                    {roster.slice(0, 8).map((name, i) => (
                      <span key={`${name}-${i}`} className="rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 text-[10px] font-mono text-slate-300">
                        {name}
                      </span>
                    ))}
                    {roster.length > 8 && (
                      <span className="rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 text-[10px] font-mono text-slate-500">
                        +{roster.length - 8} more
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-white/[0.05] text-[11px]">
                  <div>
                    <p className="text-[9px] uppercase tracking-wider text-slate-600">Version</p>
                    <p className="text-slate-300 font-mono mt-0.5">{p.version || 'auto'}</p>
                  </div>
                  <div>
                    <p className="text-[9px] uppercase tracking-wider text-slate-600">Auth</p>
                    <p className="text-slate-300 font-mono mt-0.5">{p.auth || 'offline'}</p>
                  </div>
                  <div>
                    <p className="text-[9px] uppercase tracking-wider text-slate-600">View dist.</p>
                    <p className="text-slate-300 font-mono mt-0.5">{p.viewDistance || 'auto'}</p>
                  </div>
                </div>

                <div className="flex gap-2 mt-5 pt-3 border-t border-white/[0.05]">
                  <button onClick={() => deploy(p)} disabled={busyId === p.id} className="btn btn-primary flex-1 py-2 text-[11px]">
                    {busyId === p.id ? <span className="spinner" /> : <Play size={12} />}
                    Deploy {roster.length} bot{roster.length === 1 ? '' : 's'}
                  </button>
                  <button onClick={() => openEdit(p)} title="Edit profile" className="btn btn-ghost px-3 py-2">
                    <Pencil size={13} />
                  </button>
                  <button onClick={() => setConfirmDelete(p)} title="Delete profile" className="btn btn-danger px-3 py-2">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <ProfileEditor
        key={editing?.id || 'new'}
        open={editorOpen}
        profile={editing}
        onClose={() => setEditorOpen(false)}
        onSaved={onSaved}
      />

      <Modal open={Boolean(confirmDelete)} onClose={() => setConfirmDelete(null)} title="Delete profile" subtitle="This cannot be undone." maxWidth="max-w-sm">
        <div className="flex items-start gap-3 text-sm text-slate-300">
          <AlertTriangle size={18} className="text-rose-400 shrink-0 mt-0.5" />
          <p>Delete <strong className="text-white">{confirmDelete?.name}</strong>? Active bots already running from this profile will not be affected.</p>
        </div>
        <div className="flex justify-end gap-2 mt-6">
          <button onClick={() => setConfirmDelete(null)} className="btn btn-ghost px-4 py-2 text-xs">Cancel</button>
          <button onClick={remove} disabled={busyId === confirmDelete?.id} className="btn btn-danger px-4 py-2 text-xs">
            <Trash2 size={13} /> Delete
          </button>
        </div>
      </Modal>
    </div>
  )
}
