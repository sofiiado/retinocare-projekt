export default function EmptyState({ icon = 'inbox', title, children, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><i className={`bi bi-${icon}`} /></div>
      <h6>{title}</h6>
      {children && <p>{children}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}
