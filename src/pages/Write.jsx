import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { del, get, mediaUrl, patch, post, uploadImage } from '../api'
import { useAuth } from '../auth.jsx'
import RichEditor from '../components/RichEditor.jsx'
import RichText from '../components/RichText.jsx'
import { depopulate, emptyDocument, hasContent } from '../lib/lexical.js'

const EMPTY = { title: '', excerpt: '', categories: [], tags: '', allowComments: true }

/** Find each tag by name, creating the ones that don't exist yet. Returns tag ids. */
async function resolveTags(names) {
  const ids = []
  for (const name of names) {
    const found = await get('tags', { 'where[name][equals]': name, limit: 1, depth: 0 })
    if (found.docs[0]) ids.push(found.docs[0].id)
    else ids.push((await post('tags', { name })).doc.id)
  }
  return ids
}

export default function Write() {
  const { id } = useParams() // present when editing
  const { user } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState(EMPTY)
  const [content, setContent] = useState(null) // Lexical JSON, kept up to date by the editor
  const [initialContent, setInitialContent] = useState(null) // what the editor starts with
  const [categories, setCategories] = useState([])
  const [hero, setHero] = useState(null) // existing media doc
  const [file, setFile] = useState(null) // newly chosen image
  const [heroAlt, setHeroAlt] = useState('')
  const [preview, setPreview] = useState(false)
  const [loading, setLoading] = useState(Boolean(id))
  const [status, setStatus] = useState(null)
  const [saved, setSaved] = useState(null) // { slug, published }

  useEffect(() => {
    get('categories', { limit: 100, sort: 'name', depth: 0 })
      .then((d) => setCategories(d.docs))
      .catch(() => {})
  }, [])

  // Editing: load the newest version, including drafts
  useEffect(() => {
    if (!id) return
    get(`posts/${id}`, { draft: true, depth: 1 })
      .then((p) => {
        setForm({
          title: p.title || '',
          excerpt: p.excerpt || '',
          categories: (p.categories || []).map((c) => c.id),
          tags: (p.tags || []).map((t) => t.name).join(', '),
          allowComments: p.allowComments !== false,
        })
        // Saved images arrive as full media objects; keep the post's content in the shape we send back
        const saved = depopulate(p.content) || null
        setInitialContent(p.content || null)
        setContent(saved)
        setHero(p.heroImage || null)
        setHeroAlt(p.heroImage?.alt || '')
        setSaved({ slug: p.slug, published: p._status === 'published' })
      })
      .catch((e) => setStatus({ state: 'error', message: e.message }))
      .finally(() => setLoading(false))
  }, [id])

  const filePreview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => filePreview && URL.revokeObjectURL(filePreview), [filePreview])

  if (user === undefined || loading) return <p className="muted">Loading…</p>
  if (!user) return <Navigate to="/login" state={{ from: id ? `/write/${id}` : '/write' }} replace />
  if (user.role === 'reader')
    return (
      <div className="notice">
        <h1>Writing is for authors</h1>
        <p>Your account is a reader account. Ask an admin to change your role to author if you'd like to publish posts.</p>
      </div>
    )

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const toggleCategory = (cid) =>
    setForm({
      ...form,
      categories: form.categories.includes(cid) ? form.categories.filter((c) => c !== cid) : [...form.categories, cid],
    })

  const save = async (publish) => {
    if (!form.title.trim()) return setStatus({ state: 'error', message: 'Add a title first.' })
    if (publish && !hasContent(content)) return setStatus({ state: 'error', message: 'Write something before publishing.' })
    if (file && !heroAlt.trim()) return setStatus({ state: 'error', message: 'Describe the cover image (alt text) so everyone can read your post.' })

    setStatus({ state: 'saving', publish })
    try {
      let heroId = hero?.id ?? null
      if (file) {
        const media = await uploadImage(file, heroAlt.trim())
        heroId = media.id
      }
      const tagNames = form.tags.split(',').map((t) => t.trim()).filter(Boolean)
      const tagIds = await resolveTags([...new Set(tagNames)])

      const body = {
        title: form.title.trim(),
        excerpt: form.excerpt.trim(),
        content: content || emptyDocument(),
        heroImage: heroId,
        categories: form.categories,
        tags: tagIds,
        allowComments: form.allowComments,
        _status: publish ? 'published' : 'draft',
      }

      // draft=true skips required-field checks so half-finished posts can be saved
      const res = id
        ? await patch(`posts/${id}`, body, { draft: publish ? undefined : true })
        : await post('posts', body, { draft: publish ? undefined : true })

      const doc = res.doc
      setFile(null)
      setHero(typeof doc.heroImage === 'object' ? doc.heroImage : hero)
      setSaved({ slug: doc.slug, published: doc._status === 'published' })
      setStatus({ state: 'saved', publish })
      if (!id) navigate(`/write/${doc.id}`, { replace: true })
    } catch (err) {
      setStatus({ state: 'error', message: err.message })
    }
  }

  const remove = async () => {
    if (!window.confirm('Delete this post for good?')) return
    try {
      await del(`posts/${id}`)
      navigate('/my-posts')
    } catch (err) {
      setStatus({ state: 'error', message: err.message })
    }
  }

  const busy = status?.state === 'saving'
  const heroSrc = filePreview || mediaUrl(hero, 'card')

  return (
    <div className="write">
      <p className="back">
        <Link to="/my-posts">Your posts</Link>
      </p>
      <h1 className="form-title">{id ? 'Edit post' : 'Write a post'}</h1>

      <div className="form write-form">
        <label>
          Title
          <input value={form.title} maxLength={200} onChange={set('title')} placeholder="A clear, specific headline" />
        </label>

        <label>
          <span>
            Summary <span className="hint">(shown on the post list, max 300 characters)</span>
          </span>
          <textarea rows={2} maxLength={300} value={form.excerpt} onChange={set('excerpt')} />
        </label>

        <div className="field">
          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={!preview} className={!preview ? 'on' : ''} onClick={() => setPreview(false)}>
              Write
            </button>
            <button type="button" role="tab" aria-selected={preview} className={preview ? 'on' : ''} onClick={() => setPreview(true)}>
              Preview
            </button>
          </div>
          {/* The editor stays mounted while previewing so nothing is lost */}
          <div hidden={preview}>
            <RichEditor initial={initialContent} onChange={setContent} />
          </div>
          {preview && (
            <div className="preview">
              {hasContent(content) ? <RichText data={content} /> : <p className="muted">Nothing to preview yet.</p>}
            </div>
          )}
        </div>

        <fieldset>
          <legend>Cover image</legend>
          {heroSrc && <img className="cover-preview" src={heroSrc} alt="" />}
          <input
            type="file"
            accept="image/*"
            aria-label="Choose a cover image"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          {(file || hero) && (
            <label>
              Image description <span className="hint">(alt text, required for new images)</span>
              <input value={heroAlt} onChange={(e) => setHeroAlt(e.target.value)} />
            </label>
          )}
          {hero && !file && (
            <button type="button" className="link-button" onClick={() => { setHero(null); setHeroAlt('') }}>
              Remove cover image
            </button>
          )}
        </fieldset>

        {categories.length > 0 && (
          <fieldset>
            <legend>Categories</legend>
            <div className="checks">
              {categories.map((c) => (
                <label key={c.id} className="check">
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
          <input value={form.tags} onChange={set('tags')} placeholder="react, notes, travel" />
        </label>

        <label className="check">
          <input
            type="checkbox"
            checked={form.allowComments}
            onChange={(e) => setForm({ ...form, allowComments: e.target.checked })}
          />
          Allow comments
        </label>

        <div className="actions">
          <button type="button" className="primary" disabled={busy} onClick={() => save(true)}>
            {busy && status.publish ? 'Publishing…' : saved?.published ? 'Update post' : 'Publish'}
          </button>
          <button type="button" className="secondary" disabled={busy} onClick={() => save(false)}>
            {busy && !status.publish ? 'Saving…' : 'Save draft'}
          </button>
          {id && (
            <button type="button" className="link-button danger" onClick={remove}>
              Delete
            </button>
          )}
        </div>

        {status?.state === 'saved' && (
          <p className="ok" role="status">
            {status.publish ? 'Published. ' : 'Draft saved. '}
            {saved?.published && saved.slug && <Link to={`/post/${saved.slug}`}>View the post</Link>}
          </p>
        )}
        {status?.state === 'error' && (
          <p className="err" role="alert">
            Not saved: {status.message}
          </p>
        )}
        {saved && !saved.published && id && (
          <p className="hint">Saving a draft doesn't change what the public sees. Press Publish when you're ready.</p>
        )}
      </div>
    </div>
  )
}
