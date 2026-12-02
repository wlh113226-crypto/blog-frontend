import { API } from '../api'

export function ApiError({ error }) {
  return (
    <div className="notice" role="alert">
      <h1>Can't load the blog</h1>
      <p>{error.message}.</p>
      <p>
        Check that the backend is running at <code>{API}</code> (run <code>npm run dev</code> in the backend folder)
        and that this site's address is listed in its <code>FRONTEND_URLS</code>.
      </p>
    </div>
  )
}
