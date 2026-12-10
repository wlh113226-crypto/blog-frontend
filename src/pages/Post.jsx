import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { formatDate, get, mediaUrl } from '../api'
import Comments from '../components/Comments.jsx'
import { ApiError } from '../components/Notice.jsx'
import RichText from '../components/RichText.jsx'

export default function Post() {
  const { slug } = useParams()
  const [post, setPost] = useState(undefined) // undefined = loading, null = not found
  const [error, setError] = useState(null)

  useEffect(() => {
    setPost(undefined)
    setError(null)
    get('posts', { 'where[slug][equals]': slug, depth: 2, limit: 1 })
      .then((d) => setPost(d.docs[0] ?? null))
      .catch(setError)
  }, [slug])

  useEffect(() => {
    if (post) document.title = `${post.meta?.title || post.title} – Small Hours`
    return () => {
      document.title = 'Small Hours'
    }
  }, [post])

  if (error) return <ApiError error={error} />
  if (post === undefined) return <p className="muted">Loading post…</p>
  if (post === null)
    return (
      <div className="notice">
        <h1>Post not found</h1>
        <p>
          It may have been unpublished or moved. <Link to="/">Back to all posts</Link>
        </p>
      </div>
    )

  const hero = mediaUrl(post.heroImage, 'hero')

  return (
    <article className="post">
      <p className="back">
        <Link to="/">All posts</Link>
      </p>
      <h1 className="post-title">{post.title}</h1>
      <p className="meta post-meta">
        <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
        {post.readingTime ? <span>{post.readingTime} min read</span> : null}
        {post.author?.name ? <span>by {post.author.name}</span> : null}
      </p>

      {hero && (
        <figure className="hero">
          <img src={hero} alt={post.heroImage.alt || ''} />
          {post.heroImage.caption && <figcaption>{post.heroImage.caption}</figcaption>}
        </figure>
      )}

      <RichText data={post.content} />

      {(post.categories?.length > 0 || post.tags?.length > 0) && (
        <p className="taxonomy">
          {post.categories?.map((c) => (
            <Link key={c.id} to={`/?category=${c.slug}`}>
              {c.name}
            </Link>
          ))}
          {post.tags?.map((t) => (
            <Link key={t.id} to={`/?tag=${t.slug}`} className="tag">
              #{t.name}
            </Link>
          ))}
        </p>
      )}

      {post.author?.bio && (
        <aside className="author">
          <strong>{post.author.name}</strong>
          <p>{post.author.bio}</p>
        </aside>
      )}

      <Comments postId={post.id} allowed={post.allowComments !== false} />
    </article>
  )
}
