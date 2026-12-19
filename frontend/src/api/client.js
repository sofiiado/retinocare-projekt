import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config.url.includes('/auth/login')) {
      localStorage.removeItem('token')
      window.location.href = '/login'
    }
    const reason = err.response?.headers?.['x-reason']
    const redirect = {
      'mfa-setup-required': '/setup-2fa',
      'password-change-required': '/change-password',
      'privacy-consent-required': '/consent',
    }[reason]
    if (redirect && window.location.pathname !== redirect) {
      window.location.href = redirect
    }
    return Promise.reject(err)
  },
)

export default api
