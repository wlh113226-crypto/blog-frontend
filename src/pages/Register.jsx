import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'

export default function Register() {
  const { user, register } = useAuth()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  // Signing up also signs the person in, which sends them straight to their account
  if (user) return <Navigate to="/account" replace />

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await register(form.name.trim(), form.email, form.password)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="narrow">
      <h1 className="form-title">Create an account</h1>
      <p className="muted">An account lets you comment under your own name and keep track of your comments.</p>
      <form onSubmit={submit} className="form">
        <label>
          Name
          <input required maxLength={80} autoComplete="name" value={form.name} onChange={set('name')} />
        </label>
        <label>
          Email
          <input type="email" required autoComplete="email" value={form.email} onChange={set('email')} />
        </label>
        <label>
          <span>Password <span className="hint">(at least 8 characters)</span></span>
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={form.password}
            onChange={set('password')}
          />
        </label>
        <button type="submit" className="primary" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
      </form>
      <p className="muted">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </div>
  )
}
