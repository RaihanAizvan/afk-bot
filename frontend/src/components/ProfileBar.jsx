import { useState } from 'react'
import { Bookmark, BookmarkPlus, Play, Trash2, Check, X } from 'lucide-react'

export default function ProfileBar({ profiles, selectedId, onSelect, onSave, onDelete, onDeployAll, busy }) {
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')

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
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} — {p.username}@{p.host}:{p.port}
            </option>
          ))}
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
            <BookmarkPlus size={12} /> Save current as profile
          </button>
          <button
            type="button"
            onClick={onDeployAll}
            disabled={!profiles.length || busy}
            title="Start one bot per saved profile"
            className="btn btn-ghost px-2.5 py-1.5 text-[11px]"
          >
            <Play size={11} /> All
          </button>
        </div>
      )}
    </div>
  )
}
