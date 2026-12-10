import { Suspense, lazy, useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { get } from './api'
import { useAuth } from './auth.jsx'
import Account from './pages/Account.jsx'
import Home from './pages/Home.jsx'
import Login from './pages/Login.jsx'
import Post from './pages/Post.jsx'
import Register from './pages/Register.jsx'
// The editor is large, so it is only downloaded when someone opens the write page
const Write = lazy(() => import('./pages/Write.jsx'))

function SearchIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}

/** Write and account links in the top bar. Only shown on desktop, where there is no bottom bar. */
function Actions() {
  const { user } = useAuth()
  const canWrite = user && user.role !== 'reader'
  return (
    <div className="topbar-actions">
      {canWrite && (
        <Link to="/write" className="write-link">
          Write
        </Link>
      )}
      <NavLink to={user ? '/account' : '/login'}>{user ? user.name || 'Me' : 'Sign in'}</NavLink>
    </div>
  )
}

function TopBar({ categories }) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const onHome = pathname === '/'
  const active = onHome ? params.get('category') : null
  const [q, setQ] = useState(params.get('q') || '')
  const [searching, setSearching] = useState(Boolean(params.get('q')))

  const submit = (e) => {
    e.preventDefault()
    navigate(q.trim() ? `/?q=${encodeURIComponent(q.trim())}` : '/')
    if (!q.trim()) setSearching(false)
  }

  return (
    <header className="topbar">
      <div className="topbar-row">
        <Link to="/" className="brand">
          Small Hours
        </Link>
        {/* Phone: an icon that opens the field. Desktop: the field is always visible (see feed.css) */}
        <form onSubmit={submit} role="search" className={`topbar-search${searching ? ' open' : ''}`}>
          <label htmlFor="q" className="visually-hidden">
            Search posts
          </label>
          <input id="q" type="search" placeholder="Search posts" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        {!searching && (
          <button
            className="icon-btn"
            aria-label="Search posts"
            onClick={() => {
              setSearching(true)
              setTimeout(() => document.getElementById('q')?.focus(), 0)
            }}
          >
            <SearchIcon />
          </button>
        )}
        <Actions />
      </div>

      {onHome && (
        <nav className="tabs" aria-label="Categories">
          <Link to="/" className={!active ? 'on' : ''}>
            Recommended
          </Link>
          {categories.map((c) => (
            <Link key={c.id} to={`/?category=${c.slug}`} className={active === c.slug ? 'on' : ''}>
              {c.name}
            </Link>
          ))}
        </nav>
      )}
    </header>
  )
}

function BottomNav() {
  const { user } = useAuth()
  const canWrite = user && user.role !== 'reader'
  return (
    <nav className="bottom-nav" aria-label="Main">
      <NavLink to="/" end>
        Home
      </NavLink>
      {canWrite && (
        <Link to="/write" className="plus" aria-label="Write a post">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </Link>
      )}
      <NavLink to={user ? '/account' : '/login'}>{user ? 'Me' : 'Sign in'}</NavLink>
    </nav>
  )
}

export default function App() {
  const [categories, setCategories] = useState([])

  useEffect(() => {
    get('categories', { limit: 100, sort: 'name', depth: 0 })
      .then((d) => setCategories(d.docs))
      .catch(() => setCategories([]))
  }, [])

  return (
    <div className="app">
      <TopBar categories={categories} />
      <main className="page">
        <Suspense fallback={<p className="muted">Loading…</p>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/post/:slug" element={<Post />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/account" element={<Account />} />
            <Route path="/write" element={<Write />} />
            <Route path="/write/:id" element={<Write />} />
            <Route
              path="*"
              element={
                <div className="notice">
                  <h1>Page not found</h1>
                  <p>
                    <Link to="/">Go back to all posts</Link>
                  </p>
                </div>
              }
            />
          </Routes>
        </Suspense>
      </main>
      <BottomNav />
    </div>
  )
}
