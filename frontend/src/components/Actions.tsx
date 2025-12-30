interface ActionsProps {
  phase: string;
  onGather: () => void;
  onStartLegendary: () => void;
  onMintLegendary: () => void;
  onRequestTeleport: () => void;
  onExecuteTeleport: () => void;
  onRefresh: () => void;
}

export default function Actions({
  phase,
  onGather,
  onStartLegendary,
  onMintLegendary,
  onRequestTeleport,
  onExecuteTeleport,
  onRefresh,
}: ActionsProps) {
  const isLegendaryPhase = phase === 'LEGENDARY_PENDING';
  const isResourcePhase = phase === 'RESOURCE_GRIND' || phase === 'TASK_HOUSES_IN_PROGRESS';
  const isExitReady = phase === 'LOCATION_READY_TO_EXIT';

  return (
    <div className="section">
      <h2>Actions</h2>
      <div className="actions-row">
        <button 
          className="btn" 
          onClick={onGather}
          disabled={!isResourcePhase}
        >
          Gather Resources
        </button>
        
        <button 
          className="btn secondary" 
          onClick={onStartLegendary}
          disabled={!isLegendaryPhase}
        >
          Start Legendary
        </button>
        
        <button 
          className="btn secondary" 
          onClick={onMintLegendary}
          disabled={!isLegendaryPhase}
        >
          Mint Legendary NFT
        </button>
        
        <button 
          className="btn" 
          onClick={onRequestTeleport}
          disabled={!isExitReady}
        >
          Request Teleport
        </button>
        
        <button 
          className="btn" 
          onClick={onExecuteTeleport}
          disabled={!isExitReady}
        >
          Execute Teleport
        </button>
        
        <button className="btn small" onClick={onRefresh}>
          Refresh
        </button>
      </div>
    </div>
  );
}
