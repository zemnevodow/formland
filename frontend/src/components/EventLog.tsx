import type { LogEntry } from './Game';

interface EventLogProps {
  logs: LogEntry[];
}

export default function EventLog({ logs }: EventLogProps) {
  return (
    <div className="section">
      <h2>Event Log</h2>
      <div className="log">
        {logs.map(entry => (
          <div key={entry.id} className={`log-entry ${entry.type}`}>
            [{entry.timestamp.toLocaleTimeString()}] {entry.message}
          </div>
        ))}
        {logs.length === 0 && (
          <div className="log-entry info">No events yet</div>
        )}
      </div>
    </div>
  );
}
