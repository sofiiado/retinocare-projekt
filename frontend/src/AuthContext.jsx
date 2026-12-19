import { useCallback, useEffect, useState } from 'react'
import api from './api/client'
import { AuthContext } from './hooks/useAuth'
import { clearPhotoCache } from './utils/photoCache'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('token')))

  useEffect(() => {
    if (!localStorage.getItem('token')) return
    api.get('/auth/me')
      .then((res) => setUser(res.data))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false))
  }, [])

  const loginWithToken = useCallback(async (token) => {
    localStorage.setItem('token', token)
    const me = await api.get('/auth/me')
    setUser(me.data)
    return me.data
  }, [])

  const finishLogin = useCallback(async (data) => (
    data.mfa_required ? { mfaToken: data.mfa_token } : { user: await loginWithToken(data.access_token) }
  ), [loginWithToken])

  async function login(email, password) {
    const form = new URLSearchParams()
    form.append('username', email)
    form.append('password', password)
    const res = await api.post('/auth/login', form)
    return finishLogin(res.data)
  }

  function logout() {
    localStorage.removeItem('token')
    clearPhotoCache()
    setUser(null)
  }

  const updateUser = useCallback((changes) => setUser((u) => (u ? { ...u, ...changes } : u)), [])

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithToken, finishLogin, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  )
}
