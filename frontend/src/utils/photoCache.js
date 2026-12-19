import api from '../api/client'

const cache = new Map()

export const photoPath = (id) => `/photos/${id}/file`

export function loadFile(path) {
  if (!cache.has(path)) {
    const promise = api.get(path, { responseType: 'blob' }).then((r) => URL.createObjectURL(r.data))
    promise.catch(() => cache.delete(path))
    cache.set(path, promise)
  }
  return cache.get(path)
}

export const loadPhoto = (id) => loadFile(photoPath(id))

function forget(path) {
  cache.get(path)?.then((url) => URL.revokeObjectURL(url)).catch(() => {})
  cache.delete(path)
}

export const forgetPhoto = (id) => forget(photoPath(id))

export function clearPhotoCache() {
  for (const path of [...cache.keys()]) forget(path)
}
