export default function StatCard({ label, value, sublabel, icon: Icon, tone = 'accent', active = false, onClick }) {
  const tones = {
    accent: { icon: 'text-accent-400', bar: 'bg-accent-500', ring: 'hover:border-accent-500/40' },
    emerald: { icon: 'text-emerald-400', bar: 'bg-emerald-500', ring: 'hover:border-emerald-500/40' },
    amber: { icon: 'text-amber-400', bar: 'bg-amber-500', ring: 'hover:border-amber-500/40' },
    slate: { icon: 'text-slate-400', bar: 'bg-slate-500', ring: 'hover:border-slate-500/40' }
  }
  const t = tones[tone] || tones.accent
  const Tag = onClick ? 'button' : 'div'

  return (
    <Tag
      onClick={onClick}
      className={`panel relative overflow-hidden p-4 text-left transition-colors ${onClick ? `cursor-pointer ${t.ring}` : ''} ${active ? 'border-accent-500/50 shadow-glow' : ''}`}
    >
      <div className={`absolute top-0 left-0 right-0 h-[2px] ${t.bar} opacity-70`} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-white tabular-nums">{value}</p>
          {sublabel && <p className="mt-0.5 text-[11px] text-slate-500 truncate">{sublabel}</p>}
        </div>
        {Icon && (
          <div className="rounded-lg bg-white/[0.04] border border-white/[0.06] p-2 shrink-0">
            <Icon size={16} className={t.icon} />
          </div>
        )}
      </div>
    </Tag>
  )
}
