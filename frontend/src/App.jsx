import { useEffect, useMemo, useRef, useState } from 'react'
import { Menu, Radio, Square, RotateCcw, Cpu, CircleCheck, AlertTriangle, Bookmark, ChevronRight, Sparkles } from 'lucide-react'
import Sidebar from './components/Sidebar'
import StatCard from './components/StatCard'
import BotCard from './components/BotCard'
import BotForm from './components/BotForm'
import Logs from './components/Logs'
import ProfilesView from './components/ProfilesView'
import { useToast } from './components/toastContext'
import socket from './services/socket'
import { api, errorMessage } from './services/api'

const VIEW_TITLES = {
  overview: 'Overview',
  events: 'Event Stream',
  profiles: 'Profiles'
}

export default function App() {
  const [view, setView] = useState('overview')
  const [bots, setBots] = useState([])
  const [profiles, setProfiles] = useState([])
  const [initialLogs, setInitialLogs] = useState([])
  const [connected, setConnected] = useState(socket.connected)
  const [health, setHealth] = useState(null)
  const [botFilter, setBotFilter] = useState('all')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [bulkBusy, setBulkBusy] = useState(false)
  const configuratorRef = useRef(null)
  const toast = useToast()

  useEffect(() => {
    socket.connect()

    const onBots = (data) => setBots(Array.isArray(data) ? data : [])
    const onConnect = () => setConnected(true)
    const onDisconnect = () => setConnected(false)

    socket.on('bots', onBots)
    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)

    api.getBots().then((res) => {
      if (Array.isArray(res.data)) setBots(res.data)
    }).catch(() => {})

    api.getProfiles().then((res) => {
      if (Array.isArray(res.data)) setProfiles(res.data)
    }).catch(() => {})

    api.getLogs(100).then((res) => {
      if (Array.isArray(res.data)) setInitialLogs(res.data)
    }).catch(() => {})

    api.getHealth().then((res) => setHealth(res.data)).catch(() => {})

    const healthTimer = setInterval(() => {
      api.getHealth().then((res) => setHealth(res.data)).catch(() => {})
    }, 15000)

    return () => {
      clearInterval(healthTimer)
      socket.off('bots', onBots)
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
    }
  }, [])

  const stats = useMemo(() => {
    const online = bots.filter((b) => b.status === 'online').length
    const attention = bots.filter((b) => b.status !== 'online').length
    return { total: bots.length, online, attention }
  }, [bots])

  const visibleBots = useMemo(() => {
    if (botFilter === 'online') return bots.filter((b) => b.status === 'online')
    if (botFilter === 'other') return bots.filter((b) => b.status !== 'online')
    return bots
  }, [bots, botFilter])

  const bulkAction = async (fn, successLabel, errorLabel) => {
    setBulkBusy(true)
    try {
      await fn()
      toast(successLabel, 'success')
    } catch (err) {
      toast(errorMessage(err, errorLabel), 'error')
    } finally {
      setBulkBusy(false)
    }
  }

  const quickDeploy = () => {
    setView('overview')
    setTimeout(() => {
      configuratorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      configuratorRef.current?.querySelector('input')?.focus({ preventScroll: true })
    }, 60)
  }

  return (
    <div className="flex min-h-screen bg-canvas">
      <Sidebar
        active={view}
        onNavigate={setView}
        connected={connected}
        uptime={health?.uptime}
        botsOnline={stats.online}
        botsTotal={stats.total}
        profilesCount={profiles.length}
        maxBots={health?.maxBots || 10}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        onQuickDeploy={quickDeploy}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="h-16 sticky top-0 z-40 border-b border-hairline bg-[#07090f]/85 backdrop-blur-xl px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden btn btn-ghost p-2" aria-label="Open menu">
              <Menu size={18} />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 truncate">
              <span className="hidden sm:inline">Workspace</span>
              <ChevronRight size={13} className="hidden sm:inline text-slate-700" />
              <span className="text-slate-200 font-semibold">{VIEW_TITLES[view]}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className={`hidden sm:inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium ${
              connected ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300' : 'border-rose-500/25 bg-rose-500/10 text-rose-300'
            }`}>
              <Radio size={11} className={connected ? 'text-emerald-400' : 'text-rose-400'} />
              {connected ? 'Live socket' : 'Disconnected'}
            </span>
            <div className="hidden md:flex items-center gap-1.5 text-[11px] font-mono text-slate-500 bg-white/[0.03] border border-white/[0.06] rounded-lg px-2.5 py-1.5">
              <Cpu size={12} className="text-slate-600" />
              {stats.online}/{stats.total} online
            </div>
          </div>
        </header>

        {/* Main content */}
        <main className="flex-1 relative">
          {view === 'overview' && (
            <div className="relative">
              <div className="ambient-grid absolute inset-x-0 top-0 h-64 pointer-events-none" />
              <div className="relative max-w-[1600px] mx-auto px-4 sm:px-8 py-8 space-y-8">
                {/* Hero */}
                <div className="flex flex-wrap items-end justify-between gap-5">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-400 mb-2">
                      <Sparkles size={11} /> Fleet Command
                    </div>
                    <h1 className="text-3xl font-bold tracking-tight text-white">Bot Deployments</h1>
                    <p className="text-sm text-slate-500 mt-1.5">Real-time control and telemetry for your Minecraft bot fleet.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => bulkAction(api.restartAll, 'All bots restarting', 'Restart all failed')}
                      disabled={bulkBusy || !bots.length}
                      className="btn btn-ghost px-3.5 py-2 text-xs"
                    >
                      <RotateCcw size={13} className={bulkBusy ? 'animate-spin' : ''} /> Restart all
                    </button>
                    <button
                      onClick={() => bulkAction(api.stopAll, 'All bots stopped', 'Stop all failed')}
                      disabled={bulkBusy || !bots.length}
                      className="btn btn-danger px-3.5 py-2 text-xs"
                    >
                      <Square size={12} /> Stop all
                    </button>
                  </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                  <StatCard label="Total Bots" value={stats.total} sublabel={`Capacity ${health?.maxBots || 10}`} icon={Cpu} tone="accent" active={botFilter === 'all'} onClick={() => setBotFilter('all')} />
                  <StatCard label="Online" value={stats.online} sublabel="Connected to server" icon={CircleCheck} tone="emerald" active={botFilter === 'online'} onClick={() => setBotFilter('online')} />
                  <StatCard label="Attention" value={stats.attention} sublabel="Connecting / offline / error" icon={AlertTriangle} tone="amber" active={botFilter === 'other'} onClick={() => setBotFilter('other')} />
                  <StatCard label="Profiles" value={profiles.length} sublabel="Saved configurations" icon={Bookmark} tone="slate" onClick={() => setView('profiles')} />
                </div>

                {/* Workspace grid */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                  <section className="xl:col-span-8 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-semibold text-white tracking-tight">Active Instances</h2>
                        <span className="font-mono text-[11px] text-slate-600">({visibleBots.length})</span>
                      </div>
                      <div className="flex items-center gap-1 rounded-lg border border-white/[0.07] bg-white/[0.02] p-0.5">
                        {[
                          { id: 'all', label: 'All' },
                          { id: 'online', label: 'Online' },
                          { id: 'other', label: 'Other' }
                        ].map((f) => (
                          <button
                            key={f.id}
                            onClick={() => setBotFilter(f.id)}
                            className={`px-2.5 py-1 rounded-md text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                              botFilter === f.id ? 'bg-accent-500/20 text-accent-300' : 'text-slate-500 hover:text-slate-300'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {visibleBots.length === 0 ? (
                      <div className="panel flex flex-col items-center justify-center py-20 text-center">
                        <div className="rounded-2xl bg-accent-500/10 border border-accent-500/20 p-4 mb-4">
                          <Cpu size={24} className="text-accent-400" />
                        </div>
                        <p className="text-sm font-semibold text-white">
                          {bots.length === 0 ? 'No active bots' : 'No bots in this view'}
                        </p>
                        <p className="text-xs text-slate-500 mt-1 max-w-sm">
                          {bots.length === 0
                            ? 'Deploy a new instance or load a saved profile from the configurator to get started.'
                            : 'Switch the filter above to see other instances.'}
                        </p>
                        {bots.length === 0 && (
                          <button onClick={quickDeploy} className="btn btn-primary px-4 py-2 text-xs mt-5">
                            Deploy your first bot
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {visibleBots.map((b) => <BotCard key={b.id} bot={b} />)}
                      </div>
                    )}
                  </section>

                  <aside className="xl:col-span-4 space-y-6">
                    <section ref={configuratorRef} className="panel overflow-hidden">
                      <div className="px-6 py-4 border-b border-hairline bg-white/[0.015]">
                        <h3 className="text-sm font-semibold text-white tracking-tight">Configurator</h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">Provision new instances or deploy saved profiles.</p>
                      </div>
                      <div className="p-6">
                        <BotForm profiles={profiles} onProfilesChange={setProfiles} />
                      </div>
                    </section>

                    <section>
                      <Logs initialLogs={initialLogs} className="h-[400px]" title="Global Events" />
                    </section>
                  </aside>
                </div>
              </div>
            </div>
          )}

          {view === 'events' && (
            <div className="max-w-[1600px] mx-auto px-4 sm:px-8 py-8 space-y-6 animate-fade-up">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-white">Event Stream</h1>
                  <p className="text-sm text-slate-500 mt-1">Live chat, system events, and game info across every bot.</p>
                </div>
                <span className="text-[11px] font-mono text-slate-500 bg-white/[0.03] border border-white/[0.06] rounded-lg px-3 py-1.5">
                  {initialLogs.length} buffered on connect
                </span>
              </div>
              <Logs initialLogs={initialLogs} className="h-[calc(100vh-230px)] min-h-[520px]" title="All Bot Events" />
            </div>
          )}

          {view === 'profiles' && (
            <div className="max-w-[1600px] mx-auto px-4 sm:px-8 py-8">
              <ProfilesView profiles={profiles} onProfilesChange={setProfiles} />
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
