import { Link } from 'react-router-dom'
import { formatDate, mediaUrl } from '../api'

/** One row in the post list on the home page. */
export default function PostCard({ post }) {
  const thumb = mediaUrl(post.heroImage, 'card')
  return (
    <li className="entry">
      <time className="entry-date" dateTime={post.publishedAt}>
        {formatDate(post.publishedAt)}
      </time>
      <div className="entry-body">
        <h2>
          <Link to={`/post/${post.slug}`}>{post.title}</Link>
        </h2>
        {post.excerpt && <p className="excerpt">{post.excerpt}</p>}
        <p className="meta">
          {post.readingTime ? <span>{post.readingTime} min read</span> : null}
          {post.author?.name ? <span>by {post.author.name}</span> : null}
        </p>
      </div>
      {thumb && <img className="entry-thumb" src={thumb} alt={post.heroImage.alt || ''} loading="lazy" />}
    </li>
  )
}