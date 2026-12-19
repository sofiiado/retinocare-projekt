export default function StatCard({ icon, label, value, hint, tone = 'primary' }) {
  return (
    <div className="rc-card stat-card">
      <div className={`stat-icon tone-${tone}`}><i className={`bi bi-${icon}`} /></div>
      <div className="flex-grow-1">
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        {hint && <div className="stat-hint">{hint}</div>}
      </div>
    </div>
  )
}
