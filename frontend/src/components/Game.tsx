import { useState, useEffect, useCallback } from 'react';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import * as api from '../api';
import ClassSelection from './ClassSelection';
import StatusBar from './StatusBar';
import Actions from './Actions';
import TaskHouses from './TaskHouses';
import InviteSection from './InviteSection';
import EventLog from './EventLog';
import './Game.css';

interface GameProps {
  playerId: string;
  onDisconnect: () => void;
}

export interface LogEntry {
  id: number;
  message: string;
  type: 'info' | 'success' | 'error';
  timestamp: Date;
}

export default function Game({ playerId, onDisconnect }: GameProps) {
  const [progress, setProgress] = useState<api.Progress | null>(null);
  const [resources, setResources] = useState<api.Resource[]>([]);
  const [taskHouses, setTaskHouses] = useState<api.TaskHouse[]>([]);
  const [inviteStats, setInviteStats] = useState<api.InviteStats | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const log = useCallback((message: string, type: LogEntry['type'] = 'info') => {
    setLogs(prev => [{
      id: Date.now(),
      message,
      type,
      timestamp: new Date(),
    }, ...prev.slice(0, 99)]);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [progressRes, resourcesRes, taskHousesRes, inviteRes] = await Promise.all([
        api.getProgress(playerId),
        api.getResources(playerId),
        api.getTaskHouses(playerId),
        api.getInviteStats(playerId),
      ]);
      
      setProgress(progressRes.progress);
      setResources(resourcesRes.resources);
      setTaskHouses(taskHousesRes.taskHouses);
      setInviteStats(inviteRes);
    } catch (err: any) {
      log(`Error refreshing: ${err.message}`, 'error');
    }
  }, [playerId, log]);

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await refresh();
      setLoading(false);
      log('Game loaded!', 'success');
    };
    init();
  }, [refresh, log]);

  const handleSelectClass = async (playerClass: string) => {
    try {
      await api.selectClass(playerId, playerClass);
      log(`Selected class: ${playerClass}`, 'success');
      await refresh();
    } catch (err: any) {
      log(`Error selecting class: ${err.message}`, 'error');
    }
  };

  const handleGather = async () => {
    try {
      const result = await api.gatherResources(playerId, 25);
      log(`Gathered 25 ${result.resourceType}. Total: ${result.newAmount}`, 'success');
      await refresh();
    } catch (err: any) {
      log(`Error gathering: ${err.message}`, 'error');
    }
  };

  const handleStartLegendary = async () => {
    try {
      const result = await api.startLegendary(playerId);
      log(`Started legendary gather: ${result.itemName}`, 'success');
      await refresh();
    } catch (err: any) {
      log(`Error starting legendary: ${err.message}`, 'error');
    }
  };

  const handleMintLegendary = async () => {
    try {
      const txHash = '0x' + Math.random().toString(16).slice(2, 18);
      const result = await api.mintLegendary(playerId, txHash);
      log(`Minted Legendary NFT: ${result.nft.itemName}`, 'success');
      await refresh();
    } catch (err: any) {
      log(`Error minting: ${err.message}`, 'error');
    }
  };

  const handleRequestTeleport = async () => {
    try {
      await api.requestTeleport(playerId);
      log('Teleport requested!', 'success');
      await refresh();
    } catch (err: any) {
      log(`Error requesting teleport: ${err.message}`, 'error');
    }
  };

  const handleExecuteTeleport = async () => {
    try {
      const result = await api.executeTeleport(playerId);
      log(`Teleported to L${result.progress.currentLocation}!`, 'success');
      await refresh();
    } catch (err: any) {
      log(`Error executing teleport: ${err.message}`, 'error');
    }
  };

  const handleTaskHouseAction = async (action: string, taskHouseId: string) => {
    try {
      switch (action) {
        case 'submit':
          await api.submitToTaskHouse(playerId, taskHouseId);
          log(`Submitted resources to ${taskHouseId}`, 'success');
          break;
        case 'proof':
          const proof = 'https://twitter.com/proof_' + Date.now();
          await api.submitProof(playerId, taskHouseId, proof);
          log(`Submitted proof for ${taskHouseId}`, 'success');
          break;
        case 'confirm':
          await api.confirmTask(playerId, taskHouseId);
          log(`Task confirmed for ${taskHouseId}!`, 'success');
          break;
      }
      await refresh();
    } catch (err: any) {
      log(`Error with task house: ${err.message}`, 'error');
    }
  };

  if (loading) {
    return (
      <div className="section">
        <p>Loading game...</p>
      </div>
    );
  }

  // Show class selection if not selected
  if (progress && !progress.class) {
    return (
      <ClassSelection onSelectClass={handleSelectClass} />
    );
  }

  // Show WL congratulations
  if (progress?.wlGranted) {
    return (
      <div className="section wl-section">
        <h1>CONGRATULATIONS!</h1>
        <p className="wl-message">You've earned the WHITELIST!</p>
        <p>You completed all 5 locations and minted 5 Legendary NFTs.</p>
        <button className="btn danger" onClick={onDisconnect}>Disconnect</button>
      </div>
    );
  }

  const totalResources = resources.reduce((sum, r) => sum + r.amount, 0);

  return (
    <div className="game">
      <div className="section">
        <div className="game-header">
          <h2>Game Progress</h2>
          <div className="header-actions">
            <ConnectButton showBalance={false} />
          </div>
        </div>

        {progress && (
          <StatusBar 
            progress={progress} 
            totalResources={totalResources}
          />
        )}
      </div>

      {progress && (
        <>
          <Actions
            phase={progress.phase}
            onGather={handleGather}
            onStartLegendary={handleStartLegendary}
            onMintLegendary={handleMintLegendary}
            onRequestTeleport={handleRequestTeleport}
            onExecuteTeleport={handleExecuteTeleport}
            onRefresh={refresh}
          />

          <TaskHouses 
            taskHouses={taskHouses}
            onAction={handleTaskHouseAction}
          />

          {inviteStats && (
            <InviteSection 
              playerId={playerId}
              stats={inviteStats}
              onLog={log}
            />
          )}
        </>
      )}

      <EventLog logs={logs} />
    </div>
  );
}
