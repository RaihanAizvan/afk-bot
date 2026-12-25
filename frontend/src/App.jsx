import { useEffect, useState } from 'react'
import { ChevronRight, Square, RotateCcw } from 'lucide-react'
import BotForm from './components/BotForm'
import BotCard from './components/BotCard'
import Logs from './components/Logs'
import socket from './services/socket'
import { api, errorMessage } from './services/api'

export default function App() {
  const [bots, setBots] = useState([])
  const [profiles, setProfiles] = useState([])
  const [initialLogs, setInitialLogs] = useState([])
  const [connected, setConnected] = useState(socket.connected)
  const [bulkBusy, setBulkBusy] = useState(false)
  const [bulkError, setBulkError] = useState('')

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

    return () => {
      socket.off('bots', onBots)
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
    }
  }, [])

  const bulkAction = async (fn, label) => {
    setBulkBusy(true)
    setBulkError('')
    try {
      await fn()
    } catch (err) {
      setBulkError(errorMessage(err, label))
    } finally {
      setBulkBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-black text-white selection:bg-blue-500/30 font-sans">
      <nav className="border-b border-neutral-800 bg-black/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <svg width="26" height="26" viewBox="0 0 76 65" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M37.5274 0L75.0548 65H0L37.5274 0Z" fill="white"/>
            </svg>
            <div className="h-5 w-[1px] bg-neutral-800 mx-2" />
            <h1 className="text-sm font-medium tracking-tight text-neutral-300 flex items-center gap-2">
              afk-bot <ChevronRight size={14} className="text-neutral-600" />
              <span className="text-white font-semibold">Console</span>
            </h1>
          </div>
          <div className="flex gap-4 items-center text-sm">
            <span className={`inline-flex items-center gap-2 text-xs ${connected ? 'text-emerald-400' : 'text-neutral-500'}`}>
              <span className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-400' : 'bg-neutral-600'}`} />
              {connected ? 'Live' : 'Offline'}
            </span>
            <span className="text-xs text-neutral-500">{bots.length} bot{bots.length === 1 ? '' : 's'}</span>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-8">
            <header className="mb-6 flex flex-wrap justify-between items-end gap-4">
              <div>
                <h2 className="text-2xl font-bold tracking-tight">Deployments</h2>
                <p className="text-neutral-500 text-sm mt-1">Manage Minecraft AFK bots and monitor live status.</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => bulkAction(api.restartAll, 'Restart all failed')}
                  disabled={bulkBusy || !bots.length}
                  className="inline-flex items-center gap-1.5 text-xs text-neutral-300 border border-neutral-800 bg-neutral-900/40 px-3 py-1.5 rounded-md hover:border-neutral-600 hover:text-white disabled:opacity-40"
                >
                  <RotateCcw size={12} /> Restart all
                </button>
                <button
                  onClick={() => bulkAction(api.stopAll, 'Stop all failed')}
                  disabled={bulkBusy || !bots.length}
                  className="inline-flex items-center gap-1.5 text-xs text-red-300 border border-red-500/30 bg-red-500/10 px-3 py-1.5 rounded-md hover:bg-red-500/20 disabled:opacity-40"
                >
                  <Square size={12} /> Stop all
                </button>
              </div>
            </header>

            {bulkError && <p className="mb-4 text-xs text-red-400">{bulkError}</p>}

            <div className="space-y-4">
              {bots.length === 0 ? (
                <div className="border border-neutral-800 rounded-lg p-16 flex flex-col items-center justify-center bg-neutral-900/30 text-center">
                  <p className="text-neutral-300 text-sm font-medium">No active bots</p>
                  <p className="text-neutral-500 text-sm mt-1">Use the configurator to deploy a bot or load a saved profile.</p>
                </div>
              ) : (
                bots.map((b) => <BotCard key={b.id} bot={b} />)
              )}
            </div>
          </div>

          <div className="lg:col-span-4 space-y-8">
            <section>
              <h3 className="text-xs font-bold uppercase tracking-widest text-neutral-500 mb-4 px-1">Configurator</h3>
              <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-6">
                <BotForm profiles={profiles} onProfilesChange={setProfiles} />
              </div>
            </section>

            <section>
              <h3 className="text-xs font-bold uppercase tracking-widest text-neutral-500 mb-4 px-1">Global Events</h3>
              <Logs initialLogs={initialLogs} />
            </section>
          </div>
        </div>
      </main>
    </div>
  )
}
