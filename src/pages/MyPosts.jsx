import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { formatDate, get } from '../api'
import { useAuth } from '../auth.jsx'

export default function MyPosts() {
  const { user } = useAuth()
  const [posts, setPosts] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!user || user.role === 'reader') return
    // draft=true returns the newest version of each post, so unpublished edits show up too
    get('posts', { 'where[author][equals]': user.id, draft: true, sort: '-updatedAt', limit: 100, depth: 0 })
      .then((d) => setPosts(d.docs))
      .catch(setError)
  }, [user])

  if (user === undefined) return <p className="muted">Loading…</p>
  if (!user) return <Navigate to="/login" state={{ from: '/my-posts' }} replace />
  if (user.role === 'reader')
    return (
      <div className="notice">
        <h1>Writing is for authors</h1>
        <p>Reader accounts can comment but not write posts. Ask an admin to make you an author.</p>
      </div>
    )

  return (
    <div className="narrow my-posts">
      <h1 className="form-title">Your posts</h1>
      <p>
        <Link to="/write" className="primary button-link">
          Write a new post
        </Link>
      </p>

      {error && <p className="err" role="alert">{error.message}</p>}
      {!posts && !error && <p className="muted">Loading…</p>}
      {posts?.length === 0 && <p className="muted">You haven't written anything yet.</p>}

      <ul className="post-rows">
        {posts?.map((p) => (
          <li key={p.id}>
            <div>
              <Link to={`/write/${p.id}`}>{p.title || 'Untitled'}</Link>
              <p className="meta">
                <span className={p._status === 'published' ? 'badge live' : 'badge'}>
                  {p._status === 'published' ? 'Published' : 'Draft'}
                </span>
                <span>Edited {formatDate(p.updatedAt)}</span>
              </p>
            </div>
            {p._status === 'published' && p.slug && <Link to={`/post/${p.slug}`}>View</Link>}
          </li>
        ))}
      </ul>
    </div>
  )
}
