import axios from 'axios'

const baseURL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? 'http://localhost:3000' : window.location.origin)

const client = axios.create({
  baseURL,
  timeout: 15000
})

export function errorMessage(err, fallback = 'Request failed') {
  return err?.response?.data?.error || err?.message || fallback
}

export const api = {
  getBots: () => client.get('/bots'),
  getHealth: () => client.get('/health'),
  start: (payload) => client.post('/start', payload),
  startProfiles: () => client.post('/start-profiles'),
  startProfile: (id, usernames) => client.post(`/profiles/${encodeURIComponent(id)}/start`, usernames ? { usernames } : {}),
  stop: (id) => client.post('/stop', { id }),
  stopAll: () => client.post('/stop-all'),
  restart: (id) => client.post('/restart', { id }),
  restartAll: () => client.post('/restart-all'),
  command: (id, cmd) => client.post('/command', { id, cmd }),
  getLogs: (limit = 100) => client.get('/logs', { params: { limit } }),
  getBotLogs: (id, limit = 100) => client.get(`/bots/${encodeURIComponent(id)}/logs`, { params: { limit } }),
  getProfiles: () => client.get('/profiles'),
  createProfile: (data) => client.post('/profiles', data),
  updateProfile: (id, data) => client.put(`/profiles/${encodeURIComponent(id)}`, data),
  deleteProfile: (id) => client.delete(`/profiles/${encodeURIComponent(id)}`)
}

export default client
