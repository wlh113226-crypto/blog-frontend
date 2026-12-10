import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatDate, get, post } from '../api'
import { useAuth } from '../auth.jsx'

function Comment({ comment, replies, onReply, onPin }) {
  return (
    <li className={`comment${comment.pinned ? ' pinned' : ''}`}>
      <p className="comment-head">
        {comment.pinned && <span className="pin-badge">📌 Pinned</span>}
        <strong>{comment.authorName}</strong>
        <time dateTime={comment.createdAt}>{formatDate(comment.createdAt)}</time>
        {comment.approved === false && <span className="pending">Waiting for approval</span>}
      </p>
      <p className="comment-body">{comment.body}</p>
      <div className="comment-actions">
        {onReply && (
          <button className="link-button" onClick={() => onReply(comment)}>
            Reply
          </button>
        )}
        {onPin && (
          <button className="link-button" onClick={() => onPin(comment)}>
            {comment.pinned ? 'Unpin' : 'Pin to top'}
          </button>
        )}
      </div>
      {replies.length > 0 && (
        <ul className="replies">
          {replies.map((r) => (
            <Comment key={r.id} comment={r} replies={[]} />
          ))}
        </ul>
      )}
    </li>
  )
}

export default function Comments({ postId, allowed, postAuthorId }) {
  const { user } = useAuth()
  const [comments, setComments] = useState([])
  const [replyTo, setReplyTo] = useState(null)
<<<<<<< Updated upstream
=======
  const [mine, setMine] = useState([])
  const [pinError, setPinError] = useState(null) // comments this visitor just sent; others can't see them until approved
>>>>>>> Stashed changes
  const [form, setForm] = useState({ authorName: '', authorEmail: '', body: '' })
  const [status, setStatus] = useState({ state: 'idle' }) // idle | sending | sent | error

  const load = useCallback(() => {
    get('comments', {
      'where[post][equals]': postId,
      sort: 'createdAt',
      limit: 100,
      depth: 0,
    })
      .then((d) => setComments(d.docs))
      .catch(() => setComments([]))
  }, [postId])

  // Reload when someone signs in or out, because signed-in users can also see their own pending comments
  useEffect(load, [load, user?.id])

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setStatus({ state: 'sending' })
    try {
<<<<<<< Updated upstream
      // Signed-in users comment under their account; the server fills in their name and email
      const who = user ? { authorName: user.name, authorEmail: user.email } : form
      await post('comments', { ...who, body: form.body, post: postId, parent: replyTo?.id })
=======
      // Signed-in users comment under their account; guests may leave name and email blank
      // (the server then files the comment under "Guest")
      const who = user
        ? { authorName: user.name, authorEmail: user.email }
        : { authorName: form.authorName.trim() || undefined, authorEmail: form.authorEmail.trim() || undefined }
      const res = await post('comments', { ...who, body: form.body, post: postId, parent: replyTo?.id })
      // Show the sender their own comment straight away, marked as waiting for approval
      setMine((m) => [...m, { ...res.doc, postId, parent: replyTo?.id ?? null, authorName: who.authorName || 'Guest', approved: false, status: 'pending' }])
>>>>>>> Stashed changes
      setForm({ ...form, body: '' })
      setReplyTo(null)
      setStatus({ state: 'sent' })
      load()
    } catch (err) {
      setStatus({ state: 'error', message: err.message })
    }
  }

<<<<<<< Updated upstream
  const top = comments.filter((c) => !c.parent)
  const repliesOf = (id) => comments.filter((c) => c.parent === id)
=======
  // The post's author (and staff) can pin comments to the top
  const canPin = Boolean(user && (user.role === 'admin' || user.role === 'editor' || (postAuthorId && user.id === postAuthorId)))

  const togglePin = async (c) => {
    setPinError(null)
    try {
      await post(`comments/${c.id}/pin`, { pinned: !c.pinned })
      load()
    } catch (err) {
      setPinError(err.message)
    }
  }

  // Rejected comments are hidden on the site
  const visible = comments.filter((c) => c.status !== 'rejected')
  const all = [...visible, ...mine.filter((m) => m.postId === postId && !comments.some((c) => c.id === m.id))]
  // Pinned comments first; the rest stay in the order they were written
  const top = all.filter((c) => !c.parent).sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)))
  const repliesOf = (id) => all.filter((c) => c.parent === id)
>>>>>>> Stashed changes

  return (
    <section className="comments" aria-labelledby="comments-title">
      <h2 id="comments-title">Comments{comments.length > 0 ? ` (${comments.length})` : ''}</h2>

      {top.length === 0 && <p className="muted">No comments yet. Be the first to write one.</p>}
      <ul className="comment-list">
        {top.map((c) => (
          <Comment
            key={c.id}
            comment={c}
            replies={repliesOf(c.id)}
            onReply={allowed ? setReplyTo : null}
            onPin={canPin && c.approved ? togglePin : null}
          />
        ))}
      </ul>
      {pinError && (
        <p className="err" role="alert">
          {pinError}
        </p>
      )}

      {!allowed ? (
        <p className="muted">Comments are turned off for this post.</p>
      ) : (
        <form onSubmit={submit} className="comment-form">
          <h3>{replyTo ? `Reply to ${replyTo.authorName}` : 'Write a comment'}</h3>
          {replyTo && (
            <button type="button" className="link-button" onClick={() => setReplyTo(null)}>
              Cancel reply
            </button>
          )}
          {user ? (
            <p className="muted as-user">
              Commenting as <strong>{user.name}</strong>
            </p>
          ) : (
            <>
              <p className="muted as-user">
                Have an account? <Link to="/login" state={{ from: window.location.pathname }}>Sign in</Link> to comment
                under your name.
              </p>
              <div className="row">
                <label>
                  Name
                  <input required maxLength={80} value={form.authorName} onChange={set('authorName')} />
                </label>
                <label>
                  <span>
                    Email <span className="hint">(not shown)</span>
                  </span>
                  <input required type="email" value={form.authorEmail} onChange={set('authorEmail')} />
                </label>
              </div>
            </>
          )}
          <label>
            Comment
            <textarea required rows={4} maxLength={2000} value={form.body} onChange={set('body')} />
          </label>
          <button type="submit" className="primary" disabled={status.state === 'sending'}>
            {status.state === 'sending' ? 'Posting…' : 'Post comment'}
          </button>
          {status.state === 'sent' && (
            <p className="ok" role="status">
              Thanks. Your comment will appear once it has been approved.
            </p>
          )}
          {status.state === 'error' && (
            <p className="err" role="alert">
              Your comment wasn't posted: {status.message}
            </p>
          )}
        </form>
      )}
    </section>
  )
}
