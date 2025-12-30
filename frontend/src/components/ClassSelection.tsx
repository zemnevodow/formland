interface ClassSelectionProps {
  onSelectClass: (playerClass: string) => void;
}

export default function ClassSelection({ onSelectClass }: ClassSelectionProps) {
  return (
    <div className="section">
      <h2>Choose Your Class</h2>
      <p className="hint">This choice is permanent and determines your resources and minigames.</p>
      
      <div className="class-buttons">
        <button className="btn class-btn" onClick={() => onSelectClass('FISHER')}>
          <span className="class-icon">&#127907;</span>
          <span className="class-name">Fisher</span>
        </button>
        
        <button className="btn class-btn" onClick={() => onSelectClass('BREWER')}>
          <span className="class-icon">&#127866;</span>
          <span className="class-name">Brewer</span>
        </button>
        
        <button className="btn class-btn" onClick={() => onSelectClass('MINER')}>
          <span className="class-icon">&#9935;</span>
          <span className="class-name">Miner</span>
        </button>
      </div>
    </div>
  );
}
