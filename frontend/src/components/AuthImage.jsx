import { useEffect, useState } from 'react'
import { loadFile, photoPath } from '../utils/photoCache'

export default function AuthImage({ photoId, path, alt, className, style }) {
  const source = path ?? photoPath(photoId)
  const [loaded, setLoaded] = useState({ source: null, src: null })

  useEffect(() => {
    let active = true
    loadFile(source).then((src) => active && setLoaded({ source, src })).catch(() => {})
    return () => { active = false }
  }, [source])

  if (loaded.source !== source) {
    return <div className={`photo-placeholder ${className ?? ''}`} style={style}><div className="spinner-border spinner-border-sm" /></div>
  }
  return <img src={loaded.src} alt={alt} className={className} style={style} draggable={false} />
}
