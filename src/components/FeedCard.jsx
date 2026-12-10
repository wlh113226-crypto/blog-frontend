import { Link } from 'react-router-dom'
import { mediaUrl } from '../api'

// Soft backgrounds for posts that have no cover image
const COVERS = [
  ['#dfe5ff', '#b9c6ff'],
  ['#ffe3d6', '#ffc2a6'],
  ['#d9f1e4', '#a9dcc2'],
  ['#f3e1f7', '#dcb7ea'],
  ['#fff3c4', '#ffe088'],
]

const hash = (text) => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

/** Height of the cover as height ÷ width, kept between 3:4 landscape and 4:3 portrait. */
export function coverRatio(post) {
  const m = post.heroImage
  if (m?.width && m?.height) return Math.min(Math.max(m.height / m.width, 0.75), 1.4)
  return 0.9 + (hash(post.title || '') % 4) * 0.1 // text covers vary a little so the grid still staggers
}

function Avatar({ user }) {
  const src = mediaUrl(user?.avatar, 'thumbnail')
  if (src) return <img className="avatar" src={src} alt="" loading="lazy" />
  return (
    <span className="avatar avatar-fallback" aria-hidden="true">
      {(user?.name || '?').slice(0, 1).toUpperCase()}
    </span>
  )
}

export default function FeedCard({ post }) {
  const cover = mediaUrl(post.heroImage, 'card')
  const [from, to] = COVERS[hash(post.title || '') % COVERS.length]
  const ratio = coverRatio(post)

  return (
    <article className="card">
      <Link to={`/post/${post.slug}`} className="card-link">
        <div className="card-cover" style={{ aspectRatio: `1 / ${ratio}`, background: `linear-gradient(160deg, ${from}, ${to})` }}>
          {cover ? (
            <img src={cover} alt={post.heroImage.alt || ''} loading="lazy" />
          ) : (
            <p className="card-excerpt">{post.excerpt || post.title}</p>
          )}
        </div>
        <h2 className="card-title">{post.title}</h2>
      </Link>
      <footer className="card-foot">
        <Avatar user={post.author} />
        <span className="card-author">{post.author?.name || 'Unknown'}</span>
        {post.readingTime ? <span className="card-read">{post.readingTime} min</span> : null}
      </footer>
    </article>
  )
}
