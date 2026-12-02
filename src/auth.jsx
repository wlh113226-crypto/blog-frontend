import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { get, getToken, patch, post, setToken } from './api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  // undefined = still checking, null = signed out, object = signed in
  const [user, setUser] = useState(getToken() ? undefined : null)

  // On first load, check that the saved token still works
  useEffect(() => {
    if (!getToken()) return
    get('users/me', { depth: 0 })
      .then((d) => setUser(d.user ?? null))
      .catch(() => {
        setToken(null)
        setUser(null)
      })
  }, [])

  const login = useCallback(async (email, password) => {
    const res = await post('users/login', { email, password })
    setToken(res.token)
    setUser(res.user)
    return res.user
  }, [])

  const register = useCallback(
    async (name, email, password) => {
      await post('users', { name, email, password })
      return login(email, password)
    },
    [login],
  )

  const logout = useCallback(async () => {
    try {
      await post('users/logout', {})
    } catch {
      /* the token is dropped locally either way */
    }
    setToken(null)
    setUser(null)
  }, [])

  const updateProfile = useCallback(
    async (fields) => {
      const res = await patch(`users/${user.id}`, fields)
      setUser((u) => ({ ...u, ...res.doc }))
    },
    [user],
  )

  const changePassword = useCallback(
    async (password) => {
      await patch(`users/${user.id}`, { password })
      // Changing the password signs out other sessions, so sign in again with the new one
      await login(user.email, password)
    },
    [user, login],
  )

  const value = useMemo(
    () => ({ user, login, register, logout, updateProfile, changePassword }),
    [user, login, register, logout, updateProfile, changePassword],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
