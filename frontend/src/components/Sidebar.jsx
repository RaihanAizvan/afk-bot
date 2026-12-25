import { LayoutDashboard, ScrollText, Bookmark, Plus, X, Cpu, Activity } from 'lucide-react'

const NAV = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, hint: 'Fleet status' },
  { id: 'events', label: 'Event Stream', icon: ScrollText, hint: 'Live logs' },
  { id: 'profiles', label: 'Profiles', icon: Bookmark, hint: 'Saved configs' }
]

function formatUptime(seconds) {
  if (!seconds && seconds !== 0) return '—'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  return h ? `${h}h ${m}m` : m ? `${m}m ${s}s` : `${s}s`
}

export default function Sidebar({ active, onNavigate, connected, uptime, botsOnline, botsTotal, profilesCount, maxBots, mobileOpen, onClose, onQuickDeploy }) {
  const content = (
    <div className="flex flex-col h-full bg-[#090d16] border-r border-hairline">
      {/* Brand */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-hairline shrink-0">
        <div className="flex items-center gap-3">
          <div className="relative w-8 h-8 rounded-lg bg-gradient-to-br from-accent-400 to-accent-700 flex items-center justify-center shadow-glow">
            <svg width="16" height="14" viewBox="0 0 76 65" fill="none" aria-hidden="true">
              <path d="M37.5274 0L75.0548 65H0L37.5274 0Z" fill="white" fillOpacity="0.95" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-bold text-white tracking-tight leading-none">afk-bot</p>
            <p className="text-[10px] text-slate-500 tracking-[0.14em] uppercase mt-1">Control Console</p>
          </div>
        </div>
        <button onClick={onClose} className="lg:hidden text-slate-500 hover:text-white" aria-label="Close menu">
          <X size={18} />
        </button>
      </div>

      {/* Quick deploy */}
      <div className="px-4 pt-5 pb-3">
        <button
          onClick={() => { onQuickDeploy(); onClose() }}
          className="btn btn-primary w-full py-2.5 text-xs uppercase tracking-[0.12em]"
        >
          <Plus size={15} strokeWidth={2.6} /> Quick Deploy
        </button>
      </div>

      {/* Navigation */}
      <nav className="px-3 py-2 space-y-1" aria-label="Main navigation">
        <p className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-600">Workspace</p>
        {NAV.map((item) => {
          const Icon = item.icon
          const selected = active === item.id
          return (
            <button
              key={item.id}
              onClick={() => { onNavigate(item.id); onClose() }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all ${
                selected
                  ? 'bg-accent-500/12 text-white border border-accent-500/25 shadow-[inset_2px_0_0_#3b76f6]'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <Icon size={16} className={selected ? 'text-accent-400' : 'text-slate-500'} />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium leading-tight">{item.label}</p>
                <p className="text-[10px] text-slate-600 mt-0.5">{item.hint}</p>
              </div>
              {item.id === 'profiles' && profilesCount > 0 && (
                <span className="text-[10px] font-mono text-slate-500 bg-white/[0.05] rounded px-1.5 py-0.5">{profilesCount}</span>
              )}
            </button>
          )
        })}
      </nav>

      <div className="flex-1" />

      {/* System footer */}
      <div className="p-4 border-t border-hairline space-y-3">
        <div className="panel-inset p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">Backend</span>
            <span className={`inline-flex items-center gap-1.5 text-[10px] font-medium ${connected ? 'text-emerald-400' : 'text-rose-400'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-emerald-400 status-pulse' : 'bg-rose-400'}`} />
              {connected ? 'Connected' : 'Offline'}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5"><Cpu size={12} className="text-slate-600" /> Bots</span>
            <span className="font-mono text-slate-200">{botsOnline}/{botsTotal} online</span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5"><Activity size={12} className="text-slate-600" /> Uptime</span>
            <span className="font-mono text-slate-200">{formatUptime(uptime)}</span>
          </div>
          <div className="pt-1.5 border-t border-white/[0.05] flex items-center justify-between text-[10px] text-slate-600">
            <span>Capacity</span>
            <span className="font-mono">{botsTotal}/{maxBots}</span>
          </div>
        </div>
        <p className="text-[10px] text-slate-600 text-center">Offline-mode • Authorized use only</p>
      </div>
    </div>
  )

  return (
    <>
      <aside className="hidden lg:block w-[248px] shrink-0 sticky top-0 h-screen">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-[80] lg:hidden flex">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
          <div className="relative w-[270px] max-w-[85vw] h-full">{content}</div>
        </div>
      )}
    </>
  )
}
