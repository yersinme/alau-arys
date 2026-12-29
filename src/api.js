// Работа с mokky.dev
// Ресурсы (создаются в панели mokky, тип "Array"): products, settings, orders
export const API_URL = 'https://255c7cc963331898.mokky.dev'

async function req(path, opts = {}) {
  const res = await fetch(API_URL + path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  })
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`)
    err.status = res.status
    throw err
  }
  return res.status === 204 ? null : res.json()
}

export const api = {
  list: (r) => req(`/${r}`),
  create: (r, body) => req(`/${r}`, { method: 'POST', body }),
  update: (r, id, body) => req(`/${r}/${id}`, { method: 'PATCH', body }),
  remove: (r, id) => req(`/${r}/${id}`, { method: 'DELETE' }),
}

// Локальный кэш, чтобы сайт работал даже без сети / до создания ресурсов
export const cache = {
  get(key, fallback) {
    try { const v = localStorage.getItem('alau_' + key); return v ? JSON.parse(v) : fallback } catch { return fallback }
  },
  set(key, value) {
    try { localStorage.setItem('alau_' + key, JSON.stringify(value)) } catch {}
  },
}
