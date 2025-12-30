/**
 * Task House entity
 * Represents a Task House in a location
 */
export interface TaskHouse {
  id: string;
  locationId: number;
  index: number; // 0-3 within location
  name: string;
  description: string;
  taskId: string | null;
  resourceRequirements: ResourceRequirement[];
  enabled: boolean;
}

/**
 * Resource requirement for Task House
 */
export interface ResourceRequirement {
  resourceType: string;
  amount: number;
}

/**
 * Task definition (configured by admin)
 */
export interface Task {
  id: string;
  type: TaskType;
  validationType: TaskValidationType;
  title: string;
  description: string;
  requirements: TaskRequirements;
  enabled: boolean;
}

/**
 * Task types
 */
export enum TaskType {
  TWITTER_POST = 'TWITTER_POST',
  TWITTER_LIKE = 'TWITTER_LIKE',
  TWITTER_FOLLOW = 'TWITTER_FOLLOW',
  DISCORD_JOIN = 'DISCORD_JOIN',
  DISCORD_ROLE = 'DISCORD_ROLE',
  INVITE_USER = 'INVITE_USER',
  CUSTOM = 'CUSTOM',
}

/**
 * Validation types
 */
export enum TaskValidationType {
  AUTO = 'AUTO',
  SEMI_AUTO = 'SEMI_AUTO',
  MANUAL = 'MANUAL',
}

/**
 * Task requirements (varies by type)
 */
export interface TaskRequirements {
  // Twitter
  tweetId?: string;
  tweetText?: string;
  targetAccount?: string;

  // Discord
  serverId?: string;
  roleId?: string;

  // Invite
  inviteCount?: number;

  // Custom
  customData?: Record<string, unknown>;
}

/**
 * Player's Task House state
 */
export interface PlayerTaskHouseState {
  playerId: string;
  taskHouseId: string;
  resourcesSubmitted: boolean;
  taskActivated: boolean;
  proofSubmitted: boolean;
  proofHash: string | null;
  taskConfirmed: boolean;
  completedAt: Date | null;
}

/**
 * Create initial Task House state for player
 */
export function createPlayerTaskHouseState(
  playerId: string,
  taskHouseId: string
): PlayerTaskHouseState {
  return {
    playerId,
    taskHouseId,
    resourcesSubmitted: false,
    taskActivated: false,
    proofSubmitted: false,
    proofHash: null,
    taskConfirmed: false,
    completedAt: null,
  };
}

/**
 * Create Task House for a location
 */
export function createTaskHouse(
  locationId: number,
  index: number,
  resourceRequirements: ResourceRequirement[]
): TaskHouse {
  return {
    id: `L${locationId}_TH${index}`,
    locationId,
    index,
    name: `Task House ${index + 1}`,
    description: `Complete tasks at Location ${locationId}, House ${index + 1}`,
    taskId: null,
    resourceRequirements,
    enabled: true,
  };
}

/**
 * Create all Task Houses for a location (4 per location)
 */
export function createTaskHousesForLocation(
  locationId: number,
  baseResourceType: string,
  baseAmount: number
): TaskHouse[] {
  const taskHouses: TaskHouse[] = [];

  for (let i = 0; i < 4; i++) {
    // Each Task House has slightly different requirements
    const multiplier = 1 + i * 0.5; // 1x, 1.5x, 2x, 2.5x
    const requirements: ResourceRequirement[] = [
      {
        resourceType: baseResourceType,
        amount: Math.ceil(baseAmount * multiplier),
      },
    ];

    taskHouses.push(createTaskHouse(locationId, i, requirements));
  }

  return taskHouses;
}
