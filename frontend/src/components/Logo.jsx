import { Link } from 'react-router-dom'

export default function Logo({ to = '/' }) {
  return (
    <Link className="rc-brand" to={to}>
      <span className="rc-logo"><i className="bi bi-droplet-half" /></span>
      <span className="rc-brand-text">RetinoCare</span>
    </Link>
  )
}
