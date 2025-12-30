import type { Progress } from '../api';

interface StatusBarProps {
  progress: Progress;
  totalResources: number;
}

export default function StatusBar({ progress, totalResources }: StatusBarProps) {
  return (
    <div className="status-bar">
      <div className="status-item">
        <div className="label">Class</div>
        <div className="value">{progress.class || '-'}</div>
      </div>
      
      <div className="status-item">
        <div className="label">Location</div>
        <div className="value">L{progress.currentLocation}</div>
      </div>
      
      <div className="status-item">
        <div className="label">Phase</div>
        <div className="value">
          <span className={`phase-indicator phase-${progress.phase}`}>
            {progress.phase.replace(/_/g, ' ')}
          </span>
        </div>
      </div>
      
      <div className="status-item">
        <div className="label">Resources</div>
        <div className="value">{totalResources}</div>
      </div>
      
      <div className="status-item">
        <div className="label">Task Houses</div>
        <div className="value">{progress.taskHousesCompleted}/4</div>
      </div>
      
      <div className="status-item">
        <div className="label">Legendary NFTs</div>
        <div className="value">{progress.totalLegendaryNFTs}</div>
      </div>
      
      <div className="status-item">
        <div className="label">WL Status</div>
        <div className="value">{progress.wlGranted ? 'GRANTED' : 'Not yet'}</div>
      </div>
    </div>
  );
}
