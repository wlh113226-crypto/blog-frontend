import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { get } from '../api'
import FeedCard, { coverRatio } from '../components/FeedCard.jsx'
import { ApiError } from '../components/Notice.jsx'

const PAGE_SIZE = 10

/**
 * Two-column staggered feed: each post goes into whichever column is currently shorter,
 * so the newest posts stay near the top of both columns and the columns end up the same height.
 */
function splitColumns(posts, count) {
  const columns = Array.from({ length: count }, () => [])
  const heights = Array(count).fill(0)
  for (const post of posts) {
    const i = heights.indexOf(Math.min(...heights))
    columns[i].push(post)
    heights[i] += coverRatio(post) + 0.5 // cover + title and author rows
  }
  return columns
}

// Phone and tablet: 2 columns. Desktop: 4, and 5 on very wide screens. Keep in step with feed.css.
const WIDTHS = [
  ['(min-width: 96rem)', 5],
  ['(min-width: 64rem)', 4],
]

function useColumnCount() {
  const read = () => WIDTHS.find(([query]) => window.matchMedia(query).matches)?.[1] ?? 2
  const [count, setCount] = useState(read)
  useEffect(() => {
    const lists = WIDTHS.map(([query]) => window.matchMedia(query))
    const update = () => setCount(read())
    lists.forEach((l) => l.addEventListener('change', update))
    return () => lists.forEach((l) => l.removeEventListener('change', update))
  }, [])
  return count
}

export default function Home() {
  const columnCount = useColumnCount()
  const [params] = useSearchParams()
  const category = params.get('category')
  const tag = params.get('tag')
  const q = params.get('q')

  const [posts, setPosts] = useState([])
  const [page, setPage] = useState(1)
  const [hasNext, setHasNext] = useState(false)
  const [status, setStatus] = useState('loading') // loading | idle
  const [error, setError] = useState(null)
  const sentinel = useRef(null)

  // New filter or search: start again from the first page
  useEffect(() => {
    setPage(1)
  }, [category, tag, q])

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    setError(null)
    get('posts', {
      depth: 2, // also loads the author's avatar
      limit: PAGE_SIZE,
      page,
      sort: '-publishedAt',
      'where[categories.slug][equals]': category,
      'where[tags.slug][equals]': tag,
      'where[title][like]': q,
    })
      .then((d) => {
        if (cancelled) return
        setPosts((prev) => (page === 1 ? d.docs : [...prev, ...d.docs]))
        setHasNext(d.hasNextPage)
        setStatus('idle')
      })
      .catch((e) => !cancelled && setError(e))
    return () => {
      cancelled = true
    }
  }, [category, tag, q, page])

  // Load the next page when the bottom of the feed scrolls into view
  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasNext || status !== 'idle') return
    const observer = new IntersectionObserver((entries) => entries[0].isIntersecting && setPage((p) => p + 1), {
      rootMargin: '400px',
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasNext, status, posts.length])

  if (error) return <ApiError error={error} />

  const columns = splitColumns(posts, columnCount)
  const note = q ? `Results for "${q}"` : tag ? `Tag: ${tag}` : null

  return (
    <>
      {note && (
        <p className="feed-note">
          {note} <Link to="/">Clear</Link>
        </p>
      )}

      {status === 'loading' && posts.length === 0 && <p className="muted feed-note">Loading posts…</p>}

      {status === 'idle' && posts.length === 0 && (
        <div className="notice">
          <h2>No posts found</h2>
          <p>{q || category || tag ? <Link to="/">Show all posts</Link> : 'Publish a post in the admin panel and it will appear here.'}</p>
        </div>
      )}

      <div className="feed" style={{ gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))` }}>
        {columns.map((column, i) => (
          <div className="feed-col" key={i}>
            {column.map((post) => (
              <FeedCard key={post.id} post={post} />
            ))}
          </div>
        ))}
      </div>

      <div ref={sentinel} className="feed-end">
        {hasNext ? (
          <button className="secondary" onClick={() => setPage((p) => p + 1)} disabled={status === 'loading'}>
            {status === 'loading' ? 'Loading…' : 'Load more'}
          </button>
        ) : (
          posts.length > 0 && <span className="muted">You've reached the end</span>
        )}
      </div>
    </>
  )
}
