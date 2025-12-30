import type { TaskHouse } from '../api';

interface TaskHousesProps {
  taskHouses: TaskHouse[];
  onAction: (action: string, taskHouseId: string) => void;
}

export default function TaskHouses({ taskHouses, onAction }: TaskHousesProps) {
  return (
    <div className="section">
      <h2>Task Houses</h2>
      <div className="task-houses">
        {taskHouses.map(({ taskHouse: th, playerState: ps }) => {
          const isCompleted = ps.taskConfirmed;
          const canSubmit = !ps.resourcesSubmitted && !isCompleted;
          const canProof = ps.resourcesSubmitted && !ps.proofSubmitted && !isCompleted;
          const canConfirm = ps.proofSubmitted && !isCompleted;
          
          let statusText = 'Need resources';
          let statusIcon = '&#128230;';
          if (isCompleted) {
            statusText = 'Completed';
            statusIcon = '&#9989;';
          } else if (ps.proofSubmitted) {
            statusText = 'Awaiting confirm';
            statusIcon = '&#9203;';
          } else if (ps.resourcesSubmitted) {
            statusText = 'Need proof';
            statusIcon = '&#128221;';
          }

          return (
            <div 
              key={th.id} 
              className={`task-house ${isCompleted ? 'completed' : ''}`}
            >
              <h4>{th.id}</h4>
              <div 
                className="status"
                dangerouslySetInnerHTML={{ __html: `${statusIcon} ${statusText}` }}
              />
              
              <div className="task-house-actions">
                <button 
                  className="btn small"
                  onClick={() => onAction('submit', th.id)}
                  disabled={!canSubmit}
                >
                  Submit Resources
                </button>
                
                <button 
                  className="btn small secondary"
                  onClick={() => onAction('proof', th.id)}
                  disabled={!canProof}
                >
                  Submit Proof
                </button>
                
                <button 
                  className="btn small"
                  onClick={() => onAction('confirm', th.id)}
                  disabled={!canConfirm}
                >
                  Confirm
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
