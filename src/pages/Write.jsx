import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { formatDate, get, mediaUrl, patch, post, uploadMedia } from '../api'
import { useAuth } from '../auth.jsx'
import { isEmpty } from '../editor/convert.js'
import PostEditor from '../editor/PostEditor.jsx'

const EMPTY = { title: '', excerpt: '', hero: null, categories: [], tags: '', allowComments: true, content: null }

/** Turn "news, tools" into tag ids, creating any tags that don't exist yet. */
async function resolveTags(text) {
  const names = [...new Set(text.split(',').map((t) => t.trim()).filter(Boolean))]
  const ids = []
  for (const name of names) {
    const found = await get('tags', { 'where[name][equals]': name, limit: 1, depth: 0 })
    ids.push(found.docs[0] ? found.docs[0].id : (await post('tags', { name })).doc.id)
  }
  return ids
}

function Editor({ id: initialId }) {
  const navigate = useNavigate()
  const [postId, setPostId] = useState(initialId || null)
  const [form, setForm] = useState(initialId ? null : EMPTY)
  const [meta, setMeta] = useState({ slug: null, status: 'draft', updatedAt: null })
  const [categories, setCategories] = useState([])
  const [allTags, setAllTags] = useState([])
  const [loadError, setLoadError] = useState(null)
  const [busy, setBusy] = useState(null) // 'draft' | 'publish' | 'image' | null
  const [message, setMessage] = useState(null) // { kind: 'ok' | 'err', text }
  // The editor reports its content on every change; keep the latest copy in a ref
  // so typing doesn't re-render the whole page
  const contentRef = useRef(null)

  useEffect(() => {
    get('categories', { limit: 100, sort: 'name', depth: 0 }).then((d) => setCategories(d.docs)).catch(() => {})
    get('tags', { limit: 200, sort: 'name', depth: 0 }).then((d) => setAllTags(d.docs)).catch(() => {})
  }, [])

  useEffect(() => {
    if (!initialId) return
    get(`posts/${initialId}`, { draft: true, depth: 1 })
      .then((p) => {
        setForm({
          title: p.title || '',
          excerpt: p.excerpt || '',
          hero: p.heroImage && typeof p.heroImage === 'object' ? p.heroImage : null,
          categories: (p.categories || []).map((c) => (typeof c === 'object' ? c.id : c)),
          tags: (p.tags || []).map((t) => (typeof t === 'object' ? t.name : t)).join(', '),
          allowComments: p.allowComments !== false,
          content: p.content || null,
        })
        setMeta({ slug: p.slug, status: p._status || 'draft', updatedAt: p.updatedAt })
      })
      .catch((e) => setLoadError(e))
  }, [initialId])

  if (loadError)
    return (
      <div className="notice" role="alert">
        <h1>Can't open this post</h1>
        <p>{loadError.message}. You can only edit your own posts unless you are an editor or admin.</p>
        <p>
          <Link to="/account">Back to your account</Link>
        </p>
      </div>
    )
  if (!form) return <p className="muted">Loading post…</p>

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const onContent = (json) => {
    contentRef.current = json
  }

  const toggleCategory = (cid) =>
    setForm({
      ...form,
      categories: form.categories.includes(cid) ? form.categories.filter((c) => c !== cid) : [...form.categories, cid],
    })

  const addImage = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy('image')
    setMessage(null)
    try {
      setForm({ ...form, hero: await uploadMedia(file, form.title || file.name) })
    } catch (err) {
      setMessage({ kind: 'err', text: err.message })
    }
    setBusy(null)
  }

  const save = async (publish) => {
    const doc = contentRef.current ?? form.content
    if (!form.title.trim()) return setMessage({ kind: 'err', text: 'Add a title before saving.' })
    if (publish && isEmpty(doc)) return setMessage({ kind: 'err', text: 'Write something in the post before publishing.' })

    setBusy(publish ? 'publish' : 'draft')
    setMessage(null)
    try {
      const body = {
        title: form.title.trim(),
        excerpt: form.excerpt,
        heroImage: form.hero ? form.hero.id : null,
        categories: form.categories,
        tags: await resolveTags(form.tags),
        allowComments: form.allowComments,
        content: doc ?? undefined,
        _status: publish ? 'published' : 'draft',
        ...(meta.slug ? { slug: meta.slug } : {}),
      }
      const params = publish ? undefined : { draft: true }
      const res = postId ? await patch(`posts/${postId}`, body, params) : await post('posts', body, params)
      const saved = res.doc
      setPostId(saved.id)
      setMeta({ slug: saved.slug, status: saved._status, updatedAt: saved.updatedAt })
      if (publish) return navigate(`/post/${saved.slug}`)
      if (!postId) navigate(`/write/${saved.id}`, { replace: true })
      setMessage({ kind: 'ok', text: 'Draft saved.' })
    } catch (err) {
      setMessage({ kind: 'err', text: `The post wasn't saved: ${err.message}` })
    }
    setBusy(null)
  }

  const published = meta.status === 'published'

  return (
    <div className="write">
      <p className="back">
        <Link to="/account">Your account</Link>
      </p>
      <h1 className="write-heading">{postId ? 'Edit post' : 'Write a post'}</h1>
      {postId && (
        <p className="muted write-status">
          <span className={`pending ${published ? 'live' : ''}`}>{published ? 'Published' : 'Draft'}</span>
          {meta.updatedAt && <> Last saved {formatDate(meta.updatedAt)}.</>}
          {published && meta.slug && (
            <>
              {' '}
              <Link to={`/post/${meta.slug}`}>View post</Link>
            </>
          )}
        </p>
      )}

      <label className="visually-hidden" htmlFor="post-title">
        Title
      </label>
      <input id="post-title" className="write-title" placeholder="Enter title here" value={form.title} onChange={set('title')} maxLength={200} />

      <PostEditor initialValue={form.content} onChange={onContent} />

      <div className="form write-fields">
        <label>
          <span>
            Excerpt <span className="hint">(short summary shown on the home page, up to 300 characters)</span>
          </span>
          <textarea rows={3} maxLength={300} value={form.excerpt} onChange={set('excerpt')} />
        </label>

        <div className="field-block">
          <span className="field-label">Cover image</span>
          {form.hero && (
            <figure className="cover-preview">
              <img src={mediaUrl(form.hero, 'card')} alt={form.hero.alt || ''} />
              <button type="button" className="link-button" onClick={() => setForm({ ...form, hero: null })}>
                Remove image
              </button>
            </figure>
          )}
          <label className="file-pick secondary">
            {busy === 'image' ? 'Uploading…' : form.hero ? 'Replace image' : 'Choose image'}
            <input type="file" accept="image/*" onChange={addImage} disabled={busy === 'image'} className="visually-hidden" />
          </label>
        </div>

        {categories.length > 0 && (
          <fieldset className="field-block">
            <legend className="field-label">Categories</legend>
            <div className="chips">
              {categories.map((c) => (
                <label key={c.id} className="chip">
                  <input type="checkbox" checked={form.categories.includes(c.id)} onChange={() => toggleCategory(c.id)} />
                  {c.name}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <label>
          <span>
            Tags <span className="hint">(separate with commas; new tags are created for you)</span>
          </span>
          <input value={form.tags} onChange={set('tags')} list="tag-options" placeholder="writing, process" />
          <datalist id="tag-options">
            {allTags.map((t) => (
              <option key={t.id} value={t.name} />
            ))}
          </datalist>
        </label>

        <label className="inline-check">
          <input type="checkbox" checked={form.allowComments} onChange={(e) => setForm({ ...form, allowComments: e.target.checked })} />
          Allow comments
        </label>
      </div>

      <div className="write-actions">
        <button type="button" className="secondary" onClick={() => save(false)} disabled={busy !== null}>
          {busy === 'draft' ? 'Saving…' : 'Save draft'}
        </button>
        <button type="button" className="primary" onClick={() => save(true)} disabled={busy !== null}>
          {busy === 'publish' ? 'Publishing…' : published ? 'Update post' : 'Publish'}
        </button>
      </div>
      {message && (
        <p className={message.kind === 'ok' ? 'ok' : 'err'} role={message.kind === 'ok' ? 'status' : 'alert'}>
          {message.text}
        </p>
      )}
    </div>
  )
}

export default function Write() {
  const { id } = useParams()
  const { user } = useAuth()

  if (user === undefined) return <p className="muted">Loading…</p>
  if (!user) return <Navigate to="/login" state={{ from: id ? `/write/${id}` : '/write' }} replace />
  if (user.role === 'reader')
    return (
      <div className="notice">
        <h1>Writing is for authors</h1>
        <p>Your account can read and comment. Ask the site admin to give you the author role if you want to write posts.</p>
        <p>
          <Link to="/account">Back to your account</Link>
        </p>
      </div>
    )

  // key: opening a different post starts a fresh editor
  return <Editor key={id || 'new'} id={id} />
}
