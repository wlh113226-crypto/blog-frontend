export const API = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '')

// The sign-in token is kept in localStorage so people stay signed in after a refresh
const TOKEN_KEY = 'smallhours_token'
let token = null
try {
  token = localStorage.getItem(TOKEN_KEY)
} catch {
  /* storage can be blocked; sign-in then lasts until the tab closes */
}

export const getToken = () => token

export function setToken(value) {
  token = value || null
  try {
    token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* ignore */
  }
}

function headers(extra = {}) {
  return { ...(token ? { Authorization: `JWT ${token}` } : {}), ...extra }
}

async function request(method, path, { params, body } = {}) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params || {})) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value))
  }
  const qs = query.toString()
  const res = await fetch(`${API}/api/${path}${qs ? `?${qs}` : ''}`, {
    method,
    headers: headers(body ? { 'Content-Type': 'application/json' } : {}),
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const detail = data?.errors?.[0]?.data?.errors?.[0]?.message || data?.errors?.[0]?.message
    const error = new Error(detail || `The API returned ${res.status} for /api/${path}`)
    error.status = res.status
    throw error
  }
  return data
}

/** GET /api/<path>?<params>. Bracket keys such as "where[slug][equals]" work as-is. */
export const get = (path, params) => request('GET', path, { params })
export const post = (path, body, params) => request('POST', path, { body, params })
export const patch = (path, body, params) => request('PATCH', path, { body, params })

/** Upload an image to the media library. Returns the new media document. */
export async function uploadMedia(file, alt) {
  const form = new FormData()
  form.append('_payload', JSON.stringify({ alt: alt || file.name }))
  form.append('file', file)
  const res = await fetch(`${API}/api/media`, { method: 'POST', headers: headers(), body: form })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.errors?.[0]?.message || `The image upload failed (${res.status})`)
  return data.doc
}

/** Media URLs come back relative; make them absolute and prefer a resized version. */
export function mediaUrl(media, size) {
  if (!media || typeof media !== 'object') return null
  const url = (size && media.sizes?.[size]?.url) || media.url
  if (!url) return null
  return url.startsWith('http') ? url : `${API}${url}`
}

export function formatDate(iso) {
  if (!iso) return ''
  return new Intl.DateTimeFormat('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(iso),
  )
}
