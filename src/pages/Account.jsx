import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { API, formatDate, get, post } from '../api'
import { useAuth } from '../auth.jsx'

function Profile() {
  const { user, updateProfile } = useAuth()
  const [form, setForm] = useState({ name: user.name || '', bio: user.bio || '' })
  const [status, setStatus] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    setStatus({ state: 'saving' })
    try {
      await updateProfile({ name: form.name.trim(), bio: form.bio })
      setStatus({ state: 'saved' })
    } catch (err) {
      setStatus({ state: 'error', message: err.message })
    }
  }

  return (
    <form onSubmit={submit} className="form">
      <h2>Profile</h2>
      <label>
        Name
        <input required maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </label>
      <label>
        Email
        <input value={user.email} readOnly aria-readonly="true" className="readonly" />
      </label>
      <label>
        <span>About you <span className="hint">(optional)</span></span>
        <textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
      </label>
      <button type="submit" className="primary" disabled={status?.state === 'saving'}>
        {status?.state === 'saving' ? 'Saving…' : 'Save profile'}
      </button>
      {status?.state === 'saved' && (
        <p className="ok" role="status">
          Profile saved.
        </p>
      )}
      {status?.state === 'error' && (
        <p className="err" role="alert">
          Your profile wasn't saved: {status.message}
        </p>
      )}
    </form>
  )
}

function Password() {
  const { changePassword } = useAuth()
  const [password, setPassword] = useState('')
  const [status, setStatus] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    setStatus({ state: 'saving' })
    try {
      await changePassword(password)
      setPassword('')
      setStatus({ state: 'saved' })
    } catch (err) {
      setStatus({ state: 'error', message: err.message })
    }
  }

  return (
    <form onSubmit={submit} className="form">
      <h2>Password</h2>
      <label>
        <span>New password <span className="hint">(at least 8 characters)</span></span>
        <input
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <button type="submit" className="primary" disabled={status?.state === 'saving'}>
        {status?.state === 'saving' ? 'Changing…' : 'Change password'}
      </button>
      {status?.state === 'saved' && (
        <p className="ok" role="status">
          Password changed.
        </p>
      )}
      {status?.state === 'error' && (
        <p className="err" role="alert">
          Your password wasn't changed: {status.message}
        </p>
      )}
    </form>
  )
}

function BecomeAuthor({ userId }) {
  const [app, setApp] = useState(undefined) // undefined = loading, null = never applied
  const [reason, setReason] = useState('')
  const [status, setStatus] = useState(null)

  useEffect(() => {
    get('author-applications', { 'where[applicant][equals]': userId, sort: '-createdAt', limit: 1, depth: 0 })
      .then((d) => setApp(d.docs[0] ?? null))
      .catch(() => setApp(null))
  }, [userId])

  const submit = async (e) => {
    e.preventDefault()
    setStatus({ state: 'saving' })
    try {
      const res = await post('author-applications', { reason: reason.trim() })
      setApp(res.doc)
      setStatus(null)
    } catch (err) {
      setStatus({ state: 'error', message: err.message })
    }
  }

  if (app === undefined) return null

  if (app?.status === 'pending')
    return (
      <section>
        <h2>Become an author</h2>
        <p>Your application was sent on {formatDate(app.createdAt)} and is waiting for review.</p>
      </section>
    )

  if (app?.status === 'approved')
    return (
      <section>
        <h2>Become an author</h2>
        <p className="ok">You've been approved as an author!</p>
        {app.reviewNote && <p>{app.reviewNote}</p>}
        <button type="button" className="primary" onClick={() => window.location.reload()}>
          Start writing
        </button>
      </section>
    )

  return (
    <form onSubmit={submit} className="form">
      <h2>Become an author</h2>
      {app?.status === 'rejected' && (
        <p className="muted">
          Your last application wasn't approved.
          {app.reviewNote && <> {app.reviewNote}</>} You're welcome to apply again.
        </p>
      )}
      <label>
        <span>Why would you like to write here? <span className="hint">(at least 20 characters)</span></span>
        <textarea required minLength={20} maxLength={1000} rows={4} value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      <button type="submit" className="primary" disabled={status?.state === 'saving'}>
        {status?.state === 'saving' ? 'Sending…' : 'Apply to become an author'}
      </button>
      {status?.state === 'error' && (
        <p className="err" role="alert">
          Your application wasn't sent: {status.message}
        </p>
      )}
    </form>
  )
}

function MyComments({ userId }) {
  const [comments, setComments] = useState(null)

  useEffect(() => {
    get('comments', { 'where[user][equals]': userId, sort: '-createdAt', limit: 50, depth: 1 })
      .then((d) => setComments(d.docs))
      .catch(() => setComments([]))
  }, [userId])

  return (
    <section>
      <h2>Your comments</h2>
      {comments === null && <p className="muted">Loading…</p>}
      {comments?.length === 0 && (
        <p className="muted">
          You haven't commented yet. Open a post and write one at the bottom. <Link to="/">Browse posts</Link>
        </p>
      )}
      <ul className="my-comments">
        {comments?.map((c) => (
          <li key={c.id}>
            <p className="comment-head">
              {c.post?.slug ? <Link to={`/post/${c.post.slug}`}>{c.post.title}</Link> : <span>A removed post</span>}
              <time dateTime={c.createdAt}>{formatDate(c.createdAt)}</time>
              {c.status === 'rejected' ? (
                <span className="pending">Not approved</span>
              ) : (
                !c.approved && <span className="pending">Waiting for approval</span>
              )}
            </p>
            <p className="comment-body">{c.body}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function Account() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  if (user === undefined) return <p className="muted">Loading your account…</p>
  if (!user) return <Navigate to="/login" state={{ from: '/account' }} replace />

  const isStaff = user.role !== 'reader'

  return (
    <div className="narrow account">
      <h1 className="form-title">Your account</h1>
      <p className="muted">
        Signed in as {user.email}
        {isStaff && <> with the {user.role} role.</>}
        {isStaff && (
          <>
            {' '}
            <a href={`${API}/admin`}>Open the admin panel</a>
          </>
        )}
      </p>
      <Profile />
      <Password />
      {!isStaff && <BecomeAuthor userId={user.id} />}
      <MyComments userId={user.id} />
      <p>
        <button
          className="secondary"
          onClick={async () => {
            await logout()
            navigate('/')
          }}
        >
          Sign out
        </button>
      </p>
    </div>
  )
}
