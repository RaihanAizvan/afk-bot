import { useState } from 'react'
import { Bookmark, BookmarkPlus, Play, Trash2, Check, X, Users } from 'lucide-react'

export default function ProfileBar({ profiles, selectedId, selectedProfile, onSelect, onSave, onDelete, onDeployAll, onDeployProfile, busy }) {
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const roster = selectedProfile
    ? (Array.isArray(selectedProfile.bots) && selectedProfile.bots.length ? selectedProfile.bots : [selectedProfile.username])
    : []

  const submit = async (e) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    const ok = await onSave(trimmed)
    if (ok) {
      setName('')
      setSaving(false)
    }
  }

  return (
    <div className="space-y-3 pb-5 border-b border-white/[0.06]">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500 flex items-center gap-1.5">
          <Bookmark size={12} className="text-accent-400" /> Quick Profiles
        </span>
        <span className="text-[10px] font-mono text-slate-600">{profiles.length} saved</span>
      </div>

      <div className="flex gap-2">
        <select
          value={selectedId || ''}
          onChange={(e) => onSelect(e.target.value)}
          className="field flex-1 min-w-0 px-3 py-2 text-xs"
        >
          <option value="">Load a saved profile...</option>
          {profiles.map((p) => {
            const count = p.bots?.length || 1
            return (
              <option key={p.id} value={p.id}>
                {p.name} — {count} bot{count === 1 ? '' : 's'} @ {p.host}:{p.port}
              </option>
            )
          })}
        </select>
        {selectedId && (
          <button
            type="button"
            onClick={() => onDelete(selectedId)}
            disabled={busy}
            title="Delete selected profile"
            className="btn btn-danger px-2.5"
          >
            <Trash2 size={13} />
          </button>
        )}
      </div>

      {/* Roster preview & one-click deploy for multi-bot profiles */}
      {roster.length > 1 && (
        <div className="panel-inset p-3 space-y-2.5 animate-fade-up">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <Users size={11} className="text-accent-400" /> {roster.length} bot roster
            </span>
            <button
              type="button"
              onClick={() => onDeployProfile(selectedProfile.id)}
              disabled={busy}
              className="btn btn-primary px-2.5 py-1 text-[10px]"
            >
              <Play size={10} /> Deploy all {roster.length}
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            {roster.slice(0, 12).map((name, i) => (
              <span key={`${name}-${i}`} className="rounded border border-white/[0.07] bg-white/[0.03] px-1.5 py-0.5 text-[10px] font-mono text-slate-300">
                {name}
              </span>
            ))}
            {roster.length > 12 && <span className="text-[10px] text-slate-500 px-1">+{roster.length - 12}</span>}
          </div>
        </div>
      )}

      {saving ? (
        <form onSubmit={submit} className="flex gap-1.5 animate-fade-up">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Profile name..."
            maxLength={40}
            className="field flex-1 min-w-0 px-2.5 py-1.5 text-xs"
          />
          <button type="submit" disabled={!name.trim() || busy} className="btn btn-primary px-3 py-1.5 text-[11px]">
            <Check size={12} /> Save
          </button>
          <button type="button" onClick={() => { setSaving(false); setName('') }} className="btn btn-ghost px-2 py-1.5" aria-label="Cancel">
            <X size={12} />
          </button>
        </form>
      ) : (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSaving(true)}
            className="btn btn-ghost flex-1 py-1.5 text-[11px] font-medium"
          >
            <BookmarkPlus size={12} /> Save form as new profile
          </button>
          <button
            type="button"
            onClick={onDeployAll}
            disabled={!profiles.length || busy}
            title="Start every bot in every saved profile"
            className="btn btn-ghost px-2.5 py-1.5 text-[11px]"
          >
            <Play size={11} /> All
          </button>
        </div>
      )}
    </div>
  )
}
