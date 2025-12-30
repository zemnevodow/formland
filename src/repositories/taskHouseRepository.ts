import { PrismaClient, TaskHouse as PrismaTaskHouse, PlayerTaskHouseState as PrismaState, Task as PrismaTask } from '@prisma/client';
import { TaskHouse, PlayerTaskHouseState, ResourceRequirement } from '../domain/taskHouse';

/**
 * Simplified Task interface for DB storage
 */
export interface DbTask {
  id: string;
  name: string;
  description: string;
  taskType: string;
  targetUrl: string;
}

/**
 * Convert Prisma TaskHouse to Domain
 */
function taskHouseToDomain(prisma: PrismaTaskHouse): TaskHouse {
  return {
    id: prisma.id,
    locationId: prisma.locationId,
    index: prisma.index,
    name: prisma.name,
    description: prisma.description,
    taskId: prisma.taskId || null,
    resourceRequirements: (prisma.resourceRequirements as unknown as ResourceRequirement[]) || [],
    enabled: true,
  };
}

/**
 * Convert Prisma State to Domain
 */
function stateToDomain(prisma: PrismaState): PlayerTaskHouseState {
  return {
    playerId: prisma.playerId,
    taskHouseId: prisma.taskHouseId,
    resourcesSubmitted: prisma.resourcesSubmitted,
    taskActivated: prisma.taskActivated,
    proofSubmitted: prisma.proofSubmitted,
    proofHash: prisma.proofHash || null,
    taskConfirmed: prisma.taskConfirmed,
    completedAt: prisma.completedAt || null,
  };
}

export class TaskHouseRepository {
  constructor(private prisma: PrismaClient) {}

  // ============================================================
  // TASK HOUSES
  // ============================================================

  /**
   * Create or update task house
   */
  async upsertTaskHouse(taskHouse: TaskHouse): Promise<TaskHouse> {
    const result = await this.prisma.taskHouse.upsert({
      where: { id: taskHouse.id },
      update: {
        name: taskHouse.name,
        description: taskHouse.description,
        taskId: taskHouse.taskId || null,
        resourceRequirements: taskHouse.resourceRequirements as any,
      },
      create: {
        id: taskHouse.id,
        locationId: taskHouse.locationId,
        index: taskHouse.index,
        name: taskHouse.name,
        description: taskHouse.description,
        taskId: taskHouse.taskId || null,
        resourceRequirements: taskHouse.resourceRequirements as any,
      },
    });

    return taskHouseToDomain(result);
  }

  /**
   * Find task houses by location
   */
  async findByLocation(locationId: number): Promise<TaskHouse[]> {
    const results = await this.prisma.taskHouse.findMany({
      where: { locationId },
      orderBy: { index: 'asc' },
    });

    return results.map(taskHouseToDomain);
  }

  /**
   * Find task house by ID
   */
  async findById(id: string): Promise<TaskHouse | null> {
    const result = await this.prisma.taskHouse.findUnique({
      where: { id },
    });

    return result ? taskHouseToDomain(result) : null;
  }

  // ============================================================
  // PLAYER TASK HOUSE STATES
  // ============================================================

  /**
   * Create or get player task house state
   */
  async getOrCreateState(playerId: string, taskHouseId: string): Promise<PlayerTaskHouseState> {
    const existing = await this.prisma.playerTaskHouseState.findUnique({
      where: {
        playerId_taskHouseId: { playerId, taskHouseId },
      },
    });

    if (existing) {
      return stateToDomain(existing);
    }

    const created = await this.prisma.playerTaskHouseState.create({
      data: {
        playerId,
        taskHouseId,
        resourcesSubmitted: false,
        taskActivated: false,
        proofSubmitted: false,
        taskConfirmed: false,
      },
    });

    return stateToDomain(created);
  }

  /**
   * Get all states for a player
   */
  async findStatesByPlayerId(playerId: string): Promise<PlayerTaskHouseState[]> {
    const results = await this.prisma.playerTaskHouseState.findMany({
      where: { playerId },
    });

    return results.map(stateToDomain);
  }

  /**
   * Get states for player at specific location
   */
  async findStatesByPlayerAndLocation(playerId: string, locationId: number): Promise<PlayerTaskHouseState[]> {
    const results = await this.prisma.playerTaskHouseState.findMany({
      where: {
        playerId,
        taskHouse: { locationId },
      },
    });

    return results.map(stateToDomain);
  }

  /**
   * Update state - submit resources
   */
  async markResourcesSubmitted(playerId: string, taskHouseId: string): Promise<PlayerTaskHouseState> {
    const result = await this.prisma.playerTaskHouseState.upsert({
      where: {
        playerId_taskHouseId: { playerId, taskHouseId },
      },
      update: {
        resourcesSubmitted: true,
        taskActivated: true,
      },
      create: {
        playerId,
        taskHouseId,
        resourcesSubmitted: true,
        taskActivated: true,
        proofSubmitted: false,
        taskConfirmed: false,
      },
    });

    return stateToDomain(result);
  }

  /**
   * Update state - submit proof
   */
  async markProofSubmitted(playerId: string, taskHouseId: string, proofHash: string): Promise<PlayerTaskHouseState> {
    const result = await this.prisma.playerTaskHouseState.update({
      where: {
        playerId_taskHouseId: { playerId, taskHouseId },
      },
      data: {
        proofSubmitted: true,
        proofHash,
      },
    });

    return stateToDomain(result);
  }

  /**
   * Update state - confirm task
   */
  async markTaskConfirmed(playerId: string, taskHouseId: string): Promise<PlayerTaskHouseState> {
    const result = await this.prisma.playerTaskHouseState.update({
      where: {
        playerId_taskHouseId: { playerId, taskHouseId },
      },
      data: {
        taskConfirmed: true,
        completedAt: new Date(),
      },
    });

    return stateToDomain(result);
  }

  /**
   * Clear states for player (when moving to new location)
   */
  async clearStatesForPlayer(playerId: string): Promise<void> {
    await this.prisma.playerTaskHouseState.deleteMany({
      where: { playerId },
    });
  }

  // ============================================================
  // TASKS
  // ============================================================

  /**
   * Create task
   */
  async createTask(task: DbTask): Promise<DbTask> {
    const result = await this.prisma.task.create({
      data: {
        id: task.id,
        name: task.name,
        description: task.description,
        taskType: task.taskType,
        targetUrl: task.targetUrl,
      },
    });

    return {
      id: result.id,
      name: result.name,
      description: result.description,
      taskType: result.taskType,
      targetUrl: result.targetUrl,
    };
  }

  /**
   * Find task by ID
   */
  async findTaskById(id: string): Promise<DbTask | null> {
    const result = await this.prisma.task.findUnique({
      where: { id },
    });

    if (!result) return null;

    return {
      id: result.id,
      name: result.name,
      description: result.description,
      taskType: result.taskType,
      targetUrl: result.targetUrl,
    };
  }

  /**
   * Assign task to task house
   */
  async assignTaskToTaskHouse(taskHouseId: string, taskId: string): Promise<void> {
    await this.prisma.taskHouse.update({
      where: { id: taskHouseId },
      data: { taskId },
    });
  }

  // ============================================================
  // CLEANUP
  // ============================================================

  /**
   * Delete all (for tests)
   */
  async deleteAll(): Promise<void> {
    await this.prisma.playerTaskHouseState.deleteMany();
    await this.prisma.taskHouse.deleteMany();
    await this.prisma.task.deleteMany();
  }
}
