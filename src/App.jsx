import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { get } from './api'
import { useAuth } from './auth.jsx'
import Account from './pages/Account.jsx'
import Home from './pages/Home.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import MyPosts from './pages/MyPosts.jsx'
import Write from './pages/Write.jsx'
import Post from './pages/Post.jsx'

function AccountMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  if (user === undefined) return <div className="account-menu" aria-hidden="true" />

  if (!user)
    return (
      <div className="account-menu">
        <Link to="/login">Sign in</Link>
        <Link to="/register">Create account</Link>
      </div>
    )

  return (
    <div className="account-menu">
      <p className="signed-in">
        Signed in as <strong>{user.name}</strong>
      </p>
      {user.role !== 'reader' && (
        <>
          <Link to="/write">Write a post</Link>
          <Link to="/my-posts">Your posts</Link>
        </>
      )}
      <Link to="/account">Your account</Link>
      <button
        className="link-button"
        onClick={async () => {
          await logout()
          navigate('/')
        }}
      >
        Sign out
      </button>
    </div>
  )
}

function Sidebar({ categories }) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [q, setQ] = useState(params.get('q') || '')
  const active = location.pathname === '/' ? params.get('category') : null

  useEffect(() => {
    if (location.pathname === '/') setQ(params.get('q') || '')
  }, [location.pathname, params])

  const search = (e) => {
    e.preventDefault()
    navigate(q.trim() ? `/?q=${encodeURIComponent(q.trim())}` : '/')
  }

  return (
    <aside className="sidebar">
      <Link to="/" className="brand">
        Small Hours
      </Link>
      <p className="tagline">Notes on building things, slowly.</p>

      <form onSubmit={search} role="search" className="search">
        <label htmlFor="q" className="visually-hidden">
          Search posts
        </label>
        <input id="q" type="search" placeholder="Search posts" value={q} onChange={(e) => setQ(e.target.value)} />
      </form>

      <nav aria-label="Categories" className="categories">
        <NavLink to="/" end className={!active && location.pathname === '/' && !params.get('q') ? 'on' : ''}>
          All posts
        </NavLink>
        {categories.map((c) => (
          <Link key={c.id} to={`/?category=${c.slug}`} className={active === c.slug ? 'on' : ''}>
            {c.name}
          </Link>
        ))}
      </nav>

      <AccountMenu />
    </aside>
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
    <div className="shell">
      <Sidebar categories={categories} />
      <main className="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/post/:slug" element={<Post />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/account" element={<Account />} />
          <Route path="/write" element={<Write />} />
          <Route path="/write/:id" element={<Write />} />
          <Route path="/my-posts" element={<MyPosts />} />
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
      </main>
    </div>
  )
}
