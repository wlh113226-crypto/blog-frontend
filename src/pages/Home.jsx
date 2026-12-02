import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ApiError } from '../components/Notice.jsx'
import PostCard from '../components/PostCard.jsx'
import { listPosts } from '../services/postService.js'

export default function Home() {
  const [params, setParams] = useSearchParams()
  const category = params.get('category')
  const tag = params.get('tag')
  const q = params.get('q')
  const page = Number(params.get('page') || 1)

  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    setData(null)
    setError(null)
    listPosts({ page, category, tag, search: q }).then(setData).catch(setError)
  }, [category, tag, q, page])

  const goToPage = (n) => {
    const next = new URLSearchParams(params)
    n > 1 ? next.set('page', n) : next.delete('page')
    setParams(next)
    window.scrollTo({ top: 0 })
  }

  if (error) return <ApiError error={error} />

  const heading = q ? `Results for "${q}"` : category ? `Category: ${category}` : tag ? `Tag: ${tag}` : 'Latest posts'

  return (
    <>
      <h1 className="page-title">{heading}</h1>

      {!data && <p className="muted">Loading posts…</p>}

      {data && data.docs.length === 0 && (
        <div className="notice">
          <h2>No posts found</h2>
          <p>
            {q || category || tag ? (
              <Link to="/">Show all posts</Link>
            ) : (
              <>Publish a post in the admin panel and it will appear here.</>
            )}
          </p>
        </div>
      )}

      {data && (
        <ol className="entries">
          {data.docs.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </ol>
      )}

      {data && (data.hasPrevPage || data.hasNextPage) && (
        <nav className="pager" aria-label="Pagination">
          <button disabled={!data.hasPrevPage} onClick={() => goToPage(page - 1)}>
            Newer posts
          </button>
          <span className="muted">
            Page {data.page} of {data.totalPages}
          </span>
          <button disabled={!data.hasNextPage} onClick={() => goToPage(page + 1)}>
            Older posts
          </button>
        </nav>
      )}
    </>
  )
}