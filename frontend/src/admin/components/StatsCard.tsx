interface StatsCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  change?: number;
  icon?: string;
}

export function StatsCard({ title, value, subtitle, change, icon }: StatsCardProps) {
  return (
    <div className="stats-card">
      {icon && <div className="stats-icon">{icon}</div>}
      <div className="stats-content">
        <h3 className="stats-title">{title}</h3>
        <div className="stats-value">{value}</div>
        {subtitle && <div className="stats-subtitle">{subtitle}</div>}
        {change !== undefined && (
          <div className={`stats-change ${change >= 0 ? 'positive' : 'negative'}`}>
            {change >= 0 ? '↑' : '↓'} {Math.abs(change)}%
          </div>
        )}
      </div>
    </div>
  );
}
