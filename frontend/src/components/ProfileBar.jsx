import { useState } from 'react'
import { Bookmark, BookmarkPlus, Play, Trash2 } from 'lucide-react'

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
    <div className="space-y-3 pb-4 border-b border-neutral-800">
      <div className="flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-wider font-bold text-neutral-500 flex items-center gap-1.5">
          <Bookmark size={12} /> Profiles
        </span>
        <span className="text-[10px] text-neutral-600">{profiles.length} saved</span>
      </div>

      <div className="flex gap-2">
        <select
          value={selectedId || ''}
          onChange={(e) => onSelect(e.target.value)}
          className="flex-1 min-w-0 bg-black border border-neutral-800 rounded-md px-2 py-1.5 text-xs text-neutral-200 outline-none focus:border-neutral-500"
        >
          <option value="">Load a profile...</option>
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
            className="px-2 bg-red-500/10 border border-red-500/30 text-red-300 rounded-md hover:bg-red-500/20 disabled:opacity-50"
          >
            <Trash2 size={13} />
          </button>
        )}
      </div>

      {saving ? (
        <form onSubmit={submit} className="flex gap-2">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Profile name..."
            maxLength={40}
            className="flex-1 min-w-0 bg-black border border-neutral-800 rounded-md px-2 py-1.5 text-xs outline-none focus:border-neutral-500"
          />
          <button
            type="submit"
            disabled={!name.trim() || busy}
            className="px-3 bg-white text-black text-[11px] font-semibold rounded-md disabled:opacity-50"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => { setSaving(false); setName('') }}
            className="px-2 text-[11px] text-neutral-400 hover:text-white"
          >
            Cancel
          </button>
        </form>
      ) : (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSaving(true)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 text-[11px] text-neutral-300 border border-neutral-800 rounded-md py-1.5 hover:border-neutral-600 hover:text-white"
          >
            <BookmarkPlus size={12} /> Save current as profile
          </button>
          <button
            type="button"
            onClick={onDeployAll}
            disabled={!profiles.length || busy}
            title="Start one bot per saved profile"
            className="inline-flex items-center gap-1 text-[11px] text-neutral-300 border border-neutral-800 rounded-md px-2.5 py-1.5 hover:border-neutral-600 hover:text-white disabled:opacity-40"
          >
            <Play size={11} /> All
          </button>
        </div>
      )}
    </div>
  )
}
